package main

import (
	"image"
	"image/png"
	"os"
	"testing"
	"time"
	"wallpaper/internal/desktop"
)

// v1.REQ-009-AC-001/002
func TestSchedule(t *testing.T) {
	a := newApp(t.TempDir())
	s := []desktop.Display{{ID: "a", Width: 4, Height: 4}, {ID: "b", Width: 4, Height: 4, Left: 4}}
	a.screens = func() ([]desktop.Display, error) { return s, nil }
	calls := 0
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		files, e := prepare(false, nil)
		if e != nil {
			return e
		}
		if len(files) != 1 || files["a"] == "" {
			t.Fatal("unexpected target")
		}
		calls++
		return save()
	}
	if _, e := a.SavePlan(Plan{}); e == nil {
		t.Fatal("empty plan")
	}
	for _, v := range s {
		f, _ := os.CreateTemp(a.dir, "*.png")
		png.Encode(f, image.NewRGBA(image.Rect(0, 0, 4, 4)))
		f.Close()
		a.importFile(f.Name(), Picture{ID: v.ID, Source: "local"})
	}
	a.state.Applied = []Assignment{{"a", "a", "cover"}, {"b", "a", "cover"}}
	p, e := a.SavePlan(Plan{Enabled: true, Sources: []string{"local"}, IntervalMinutes: 5, ScreenIds: []string{"a"}})
	if e != nil {
		t.Fatal(e)
	}
	a.tick(time.Now().Add(6 * time.Minute))
	if calls != 1 || a.state.Applied[0].WallpaperId != "b" || a.state.Applied[1].WallpaperId != "a" {
		t.Fatal(a.state)
	}
	if e = a.DeletePlan(p.ID); e != nil {
		t.Fatal(e)
	}
	a.tick(time.Now().Add(time.Hour))
	if calls != 1 {
		t.Fatal("deleted")
	}
}
