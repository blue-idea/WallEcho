package main

import (
	"image"
	"image/png"
	"os"
	"path/filepath"
	"testing"
	"time"
	"wallpaper/internal/desktop"
)

// v1.REQ-001-AC-002 v1.REQ-005-AC-002 v1.REQ-006-AC-001
func TestInvalidState(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "state.json"), []byte(`{"version":1}`), 0600)
	a := newApp(dir)
	if _, e := a.GetState(); e == nil {
		t.Fatal("incomplete config")
	}
	if _, e := a.Apply(nil, nil); e == nil {
		t.Fatal("invalid state")
	}
}
func TestPreview(t *testing.T) {
	a := newApp(t.TempDir())
	d := desktop.Display{ID: "left", Width: 24, Height: 48}
	a.screens = func() ([]desktop.Display, error) { return []desktop.Display{d}, nil }
	if _, e := a.importFile("", Picture{}); e == nil {
		t.Fatal("missing")
	}
	f, _ := os.CreateTemp(a.dir, "*.png")
	png.Encode(f, image.NewRGBA(image.Rect(0, 0, 4, 4)))
	f.Close()
	p, e := a.importFile(f.Name(), Picture{})
	if e != nil {
		t.Fatal(e)
	}
	a.importFile(f.Name(), *p)
	v, e := a.GetState()
	if e != nil || len(v.Pictures) != 1 {
		t.Fatal(e)
	}
	u := Assignment{d.ID, p.ID, "contain"}
	if _, e := a.Preview(u, d); e != nil {
		t.Fatal(e)
	}
	changed := d
	changed.Top = 2
	if _, e := a.Preview(u, changed); e == nil {
		t.Fatal("layout")
	}
	if _, e := a.Apply([]desktop.Display{changed}, []Assignment{u}); e == nil {
		t.Fatal("stale")
	}
	a.busy.Store(true)
	if _, e := a.Apply(nil, nil); e == nil {
		t.Fatal("busy")
	}
}

// v1.REQ-009-AC-001/002
func TestPlanValidation(t *testing.T) {
	a := newApp(t.TempDir())
	d := desktop.Display{ID: "d", Width: 4, Height: 4}
	a.screens = func() ([]desktop.Display, error) { return []desktop.Display{d}, nil }
	p := Plan{IntervalMinutes: 5, ScreenIds: []string{"bad"}, Sources: []string{"bad"}}
	if _, e := a.SavePlan(p); e == nil {
		t.Fatal("source")
	}
	p.Sources = []string{"local"}
	if _, e := a.SavePlan(p); e == nil {
		t.Fatal("screen")
	}
	p.ScreenIds = []string{"d"}
	p.ID = "missing"
	if _, e := a.SavePlan(p); e == nil {
		t.Fatal("id")
	}
	p.ID = ""
	p, e := a.SavePlan(p)
	if e != nil {
		t.Fatal(e)
	}
	a.tick(time.Now().Add(time.Hour))
	p.Enabled = true
	a.SavePlan(p)
	a.tick(time.Now().Add(time.Hour))
	if a.state.Plans[0].LastError != "FILE_UNAVAILABLE" {
		t.Fatal("error")
	}
	if a.DeletePlan("missing") == nil {
		t.Fatal("delete")
	}
}
