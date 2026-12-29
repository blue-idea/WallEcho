package main

import (
	"errors"
	"image"
	"image/png"
	"os"
	"testing"
	"wallpaper/internal/desktop"
)

// v1.REQ-005-AC-002 v1.REQ-006-AC-001
func TestCommit(t *testing.T) {
	a := newApp(t.TempDir())
	s := []desktop.Display{{ID: "A", Width: 40, Height: 40}}
	a.screens = func() ([]desktop.Display, error) { return s, nil }
	calls := 0
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		if _, e := prepare(false, nil); e != nil {
			return e
		}
		calls++
		if calls == 1 {
			return errors.New("failed")
		}
		return save()
	}
	if _, e := a.Apply(s, nil); e == nil || calls != 0 {
		t.Fatal("missing")
	}
	p := a.dir + "/test.png"
	f, _ := os.Create(p)
	png.Encode(f, image.NewRGBA(image.Rect(0, 0, 12, 12)))
	f.Close()
	v, e := a.importFile(p, Picture{})
	if e != nil {
		t.Fatal(e)
	}
	u := []Assignment{{"A", v.ID, "contain"}}
	if _, e = a.Apply(s, u); e == nil || len(a.state.Applied) > 0 {
		t.Fatal("rollback")
	}
	if _, e = a.Apply(s, u); e != nil {
		t.Fatal(e)
	}
	b := newApp(a.dir)
	if len(b.state.Library.Recent) != 1 || b.state.Applied[0] != u[0] {
		t.Fatal("restore")
	}
	os.Remove(p)
	if _, e = b.load(v.ID); e == nil {
		t.Fatal("stale")
	}
}
