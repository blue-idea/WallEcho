package wallpaper

import (
	"fmt"
	"image"
	"os"
	"testing"
	"wallpaper/config"
	"wallpaper/internal/desktop"
)

// v1.REQ-002-AC-002 v1.REQ-004-AC-002
func TestBoundaries(t *testing.T) {
	p := t.TempDir() + "/broken.png"
	os.WriteFile(p, []byte("broken"), 0600)
	if _, e := Read(p); e == nil {
		t.Fatal("invalid")
	}
	if e := os.Truncate(p, config.MaxBytes+1); e != nil {
		t.Fatal(e)
	}
	if _, e := Read(p); e == nil {
		t.Fatal("oversized")
	}
	if valid(0, 1) || valid(1, 0) || valid(config.MaxPixels, 2) {
		t.Fatal("pixels")
	}
	for _, d := range []desktop.Display{{}, {Width: 2, Height: 2}} {
		if _, e := Render([]desktop.Display{d}, func(string) (image.Image, string, error) { return nil, "", fmt.Errorf("invalid") }); e == nil {
			t.Fatal("render")
		}
	}
	a := image.NewRGBA(image.Rect(0, 0, 2, 1))
	if Paint(a, a.Rect, a, "invalid") == nil {
		t.Fatal("invalid mode")
	}
}
func BenchmarkPair(b *testing.B) {
	im := image.NewRGBA(image.Rect(0, 0, 1920, 1080))
	s := []desktop.Display{{Width: 3840, Height: 2160}, {Left: -3840, Width: 3840, Height: 2160}}
	b.ReportAllocs()
	for b.Loop() {
		if _, e := Render(s, func(string) (image.Image, string, error) { return im, "cover", nil }); e != nil {
			b.Fatal(e)
		}
	}
}
