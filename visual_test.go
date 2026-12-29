package main

import (
	"fmt"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"testing"
)

// v1.REQ-001-AC-001 仅在指定截图目录时执行像素回归。
func TestVisual(t *testing.T) {
	dir := os.Getenv("WALLPAPER_SCREENSHOTS")
	if dir == "" {
		t.Skip("no screenshot directory")
	}
	compareScreenshots(t, dir, "keys-empty", "keys-recheck", "keys-diff.png")
	compareScreenshots(t, dir, "shell-verified", "shell-final", "shell-diff.png")
	compareScreenshots(t, dir, "original-ui-settings", "original-ui-repeat", "original-ui-diff.png")
	compareScreenshots(t, dir, "baseline", "repeat", "diff.png")
	compareScreenshots(t, dir, "single-left-2*", "single-left-repeat", "single-diff.png")
	compareScreenshots(t, dir, "task019-display-page1-baseline", "task019-display-page1-repeat", "task019-diff.png")
	compareScreenshots(t, dir, "task020-sources-page1-baseline", "task020-sources-page1-repeat", "task020-diff.png")
}

func compareScreenshots(t *testing.T, dir, baseline, repeat, diff string) {
	t.Helper()
	read := func(name string) image.Image {
		m, _ := filepath.Glob(filepath.Join(dir, name+"-*.png"))
		if len(m) != 1 {
			t.Fatal(name)
		}
		f, e := os.Open(m[0])
		if e != nil {
			t.Fatal(e)
		}
		defer f.Close()
		im, e := png.Decode(f)
		if e != nil {
			t.Fatal(e)
		}
		return im
	}
	a, b := read(baseline), read(repeat)
	if a.Bounds() != b.Bounds() {
		t.Fatal("size")
	}
	out := image.NewRGBA(a.Bounds())
	n := 0
	for y := 0; y < a.Bounds().Dy(); y++ {
		for x := 0; x < a.Bounds().Dx(); x++ {
			if a.At(x, y) != b.At(x, y) {
				n++
				out.Set(x, y, color.RGBA{255, 0, 0, 255})
			}
		}
	}
	f, e := os.Create(filepath.Join(dir, diff))
	if e != nil {
		t.Fatal(e)
	}
	defer f.Close()
	if e = png.Encode(f, out); e != nil {
		t.Fatal(e)
	}
	t.Log(fmt.Sprintf("%d different pixels", n))
	if n != 0 {
		t.Fail()
	}
}
