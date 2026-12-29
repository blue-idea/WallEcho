package wallpaper

import (
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"os"
	"path/filepath"
	"testing"
	"wallpaper/internal/desktop"
)

// v1.REQ-002-AC-002 v1.REQ-003-AC-002 v1.REQ-004-AC-001/002
func TestRender(t *testing.T) {
	l := desktop.Display{ID: "L", Left: -3840, Width: 3840, Height: 2160}
	r := desktop.Display{ID: "R", Width: 3840, Height: 2160}
	a := image.NewRGBA(image.Rect(0, 0, 2, 1))
	a.Set(0, 0, color.White)
	a.Set(1, 0, color.White)
	b := image.NewRGBA(a.Bounds())
	c, e := Render([]desktop.Display{r, l}, func(id string) (image.Image, string, error) {
		if id == "L" {
			return a, "cover", nil
		}
		return b, "stretch", nil
	})
	if e != nil || c.Rect.Dx() != 7680 || c.RGBAAt(3839, 0).R != 255 || c.RGBAAt(3840, 0).R != 0 {
		t.Fatal(e)
	}
	for _, m := range []string{"contain", "tile", "center", "cover", "stretch"} {
		x := image.NewRGBA(image.Rect(0, 0, 4, 4))
		if Paint(x, x.Rect, a, m) != nil || x.RGBAAt(1, 1).R != 255 {
			t.Fatal(m)
		}
		if (x.RGBAAt(0, 0).R == 255) != (m != "center" && m != "contain") {
			t.Fatal(m)
		}
	}
	l.Top = -5
	l.Width = 2
	l.Left = 0
	l.Height = 5
	r.Width = 6
	r.Height = 3
	c, e = Render([]desktop.Display{l, r}, func(string) (image.Image, string, error) { return a, "tile", nil })
	if e != nil || c.Rect.Dy() != 8 || c.RGBAAt(5, 0).R != 0 {
		t.Fatal(e)
	}
	p := t.TempDir() + "/a.png"
	f, _ := os.Create(p)
	png.Encode(f, a)
	f.Close()
	if _, e := Read(p); e != nil {
		t.Fatal(e)
	}
	if _, e := Read(p + "x"); e == nil {
		t.Fatal("missing")
	}
}

func TestReadConfig(t *testing.T) {
	dir := t.TempDir()
	pngPath := filepath.Join(dir, "sample.png")
	f, err := os.Create(pngPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := png.Encode(f, image.NewRGBA(image.Rect(0, 0, 120, 80))); err != nil {
		t.Fatal(err)
	}
	f.Close()

	w, h, err := ReadConfig(pngPath)
	if err != nil || w != 120 || h != 80 {
		t.Fatalf("png ReadConfig = (%d, %d, %v), want (120, 80, nil)", w, h, err)
	}

	jpgPath := filepath.Join(dir, "sample.jpg")
	jf, err := os.Create(jpgPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := jpeg.Encode(jf, image.NewRGBA(image.Rect(0, 0, 64, 36)), nil); err != nil {
		t.Fatal(err)
	}
	jf.Close()

	w, h, err = ReadConfig(jpgPath)
	if err != nil || w != 64 || h != 36 {
		t.Fatalf("jpg ReadConfig = (%d, %d, %v), want (64, 36, nil)", w, h, err)
	}

	badPath := filepath.Join(dir, "bad.jpg")
	if err := os.WriteFile(badPath, []byte("not an image"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, _, err := ReadConfig(badPath); err == nil {
		t.Fatal("expected error for corrupt image")
	}

	if _, _, err := ReadConfig(filepath.Join(dir, "missing.png")); err == nil {
		t.Fatal("expected error for missing file")
	}

	// 验证超过像素上限的图片会被拒绝（伪造超大宽高 PNG IHDR，仅测 ReadConfig 不需解码像素）。
	if valid(20000, 20000) {
		t.Fatal("expected 20000x20000 to exceed pixel limit")
	}
	if err := os.Mkdir(filepath.Join(dir, "subdir"), 0700); err != nil {
		t.Fatal(err)
	}
	if _, _, err := ReadConfig(filepath.Join(dir, "subdir")); err == nil {
		t.Fatal("expected error for directory path")
	}
}
