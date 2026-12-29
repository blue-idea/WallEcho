package desktop

import "testing"

// v1.REQ-001-AC-001/002
func TestScreens(t *testing.T) {
	s, e := Screens()
	if e != nil || len(s) == 0 {
		t.Fatal(e)
	}
	for _, d := range s {
		t.Log(d.Left, d.Top, d.Width, d.Height, d.IsPrimary)
		if d.ID == "" || d.Width <= 0 {
			t.Fatal(d.Name)
		}
	}
	if Same(nil, nil) || Same(s, nil) || !Same(s, s) {
		t.Fatal("layout")
	}
	if e = withWall(func(w *wall) error {
		_, old, e := w.previous(s)
		if e == nil && len(old) != len(s) {
			t.Error("incomplete backup")
		}
		return e
	}); e != nil {
		t.Fatal(e)
	}
	r := append([]Display{}, s...)
	r[0].Width++
	if Same(s, r) {
		t.Fatal("change")
	}
}
