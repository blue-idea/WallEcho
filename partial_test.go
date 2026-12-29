package main

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"os"
	"path/filepath"
	"testing"
	"wallpaper/internal/desktop"
	"wallpaper/internal/wallpaper"
)

// v1.REQ-005-AC-001/002、v1.REQ-006-AC-001 首次应用仅选择一台设备。
func dualFixture(t *testing.T) (*App, []desktop.Display) {
	t.Helper()
	a := newApp(t.TempDir())
	s := []desktop.Display{{ID: "R", Width: 16, Height: 16, IsPrimary: true}, {ID: "L", Left: -16, Width: 16, Height: 16}}
	a.screens = func() ([]desktop.Display, error) { return s, nil }
	for i, id := range []string{"red", "blue"} {
		f, e := os.CreateTemp(a.dir, "*.png")
		if e != nil {
			t.Fatal(e)
		}
		im := image.NewRGBA(image.Rect(0, 0, 32, 16))
		for y := 0; y < 16; y++ {
			for x := 0; x < 32; x++ {
				im.SetRGBA(x, y, []color.RGBA{{255, 0, 0, 255}, {0, 0, 255, 255}}[i])
			}
		}
		if e = png.Encode(f, im); e != nil {
			t.Fatal(e)
		}
		f.Close()
		if _, e = a.importFile(f.Name(), Picture{ID: id, Source: "local"}); e != nil {
			t.Fatal(e)
		}
	}
	return a, s
}
func TestSingleDisplay(t *testing.T) {
	for _, target := range []string{"L", "R"} {
		t.Run(target, func(t *testing.T) {
			a, s := dualFixture(t)
			calls := 0
			a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
				files, e := prepare(false, nil)
				if e != nil {
					return e
				}
				path := files[target]
				if len(files) != 1 || path == "" {
					t.Fatal("wrong display")
				}
				calls++
				if _, e := wallpaper.Read(path); e != nil {
					t.Fatal(e)
				}
				return save()
			}
			v, e := a.Apply(s, []Assignment{{target, "red", "cover"}})
			if e != nil || calls != 1 || len(v.Applied) != 1 || v.Applied[0].ScreenId != target {
				t.Fatalf("single display %s: %v", target, e)
			}
		})
	}
}

// v1.REQ-005-AC-001、v1.REQ-006-AC-001 另一屏文件已经失效也能提交当前屏。
func TestPartialKeepsOtherRecord(t *testing.T) {
	a, s := dualFixture(t)
	a.state.Applied = []Assignment{{"R", "missing", "tile"}}
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		files, e := prepare(false, nil)
		if e != nil {
			return e
		}
		if len(files) != 1 || files["L"] == "" {
			t.Fatal("unexpected update")
		}
		return save()
	}
	change := Assignment{"L", "red", "cover"}
	for _, u := range [][]Assignment{{change, change}, {{"offline", "red", "cover"}}, {{"L", "", "cover"}}} {
		if _, e := a.Apply(s, u); e == nil {
			t.Fatal("invalid target")
		}
	}
	if _, e := a.Apply(s, []Assignment{change}); e != nil {
		t.Fatal(e)
	}
	disk := newApp(a.dir).state
	if len(disk.Applied) != 2 || disk.Applied[0].WallpaperId != "missing" || disk.Applied[1] != change || disk.ScreenFiles["L"] == "" {
		t.Fatal("merge")
	}
}

// v1.REQ-005-AC-001/002 先设跨屏图再只修改左屏，右屏必须逐像素保持不变。
func TestPatchSpan(t *testing.T) {
	a, s := dualFixture(t)
	var path string
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		files, e := prepare(true, map[string]string{"R": path, "L": path})
		if e != nil {
			return e
		}
		if len(files) != 1 || files[""] == "" {
			t.Fatal("missing span")
		}
		path = files[""]
		return save()
	}
	if _, e := a.Apply(s, []Assignment{{"R", "blue", "cover"}, {"L", "blue", "cover"}}); e != nil {
		t.Fatal(e)
	}
	before, e := wallpaper.Read(path)
	if e != nil {
		t.Fatal(e)
	}
	if e = os.Remove(a.state.Assets[1].Path); e != nil {
		t.Fatal(e)
	}
	change := []Assignment{{"L", "red", "cover"}}
	if _, e = a.Apply(s, change); e != nil {
		t.Fatal(e)
	}
	if filepath.Ext(path) != ".jpg" {
		t.Fatalf("Windows span update must use JPEG, got %s", filepath.Ext(path))
	}
	f, e := os.Open(path)
	if e != nil {
		t.Fatal(e)
	}
	displayed, e := jpeg.Decode(f)
	f.Close()
	if e != nil {
		t.Fatal(e)
	}
	left, right := color.RGBAModel.Convert(displayed.At(7, 7)).(color.RGBA), color.RGBAModel.Convert(displayed.At(24, 7)).(color.RGBA)
	if left.R < 245 || right.B < 245 {
		t.Fatal("invalid span")
	}
	after, e := wallpaper.Read(a.state.SpanBase)
	if e != nil {
		t.Fatal(e)
	}
	for y := 0; y < 16; y++ {
		for x := 0; x < 32; x++ {
			got := color.RGBAModel.Convert(after.At(x, y)).(color.RGBA)
			if x < 16 && got.R != 255 || x >= 16 && got != color.RGBAModel.Convert(before.At(x, y)) {
				t.Fatalf("pixel changed at %d,%d", x, y)
			}
		}
	}
	if e = os.Remove(path); e != nil {
		t.Fatal(e)
	}
	if _, e = a.Apply(s, change); e == nil {
		t.Fatal("replaced missing span with blank wallpaper")
	}
}

// v1.REQ-005-AC-001 恢复旧版本写出的 PNG，重复应用时保留上一代系统文件。
func TestRecoverLegacySpan(t *testing.T) {
	a, s := dualFixture(t)
	legacy, e := a.writeImage(image.NewRGBA(image.Rect(0, 0, 32, 16)), true)
	if e != nil {
		t.Fatal(e)
	}
	a.state.ActiveFile = legacy
	current := legacy
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		paths, e := prepare(true, map[string]string{"R": "", "L": "", "": current})
		if e != nil {
			return e
		}
		current = paths[""]
		return save()
	}
	for _, id := range []string{"L", "R", "L"} {
		old := current
		if _, e := a.Apply(s, []Assignment{{id, "red", "cover"}}); e != nil {
			t.Fatal(e)
		}
		if _, e := os.Stat(old); e != nil {
			t.Fatal("removed previous wallpaper")
		}
		if filepath.Ext(current) != ".jpg" {
			t.Fatal("not jpeg")
		}
	}
	current = a.state.Assets[0].Path
	if _, e := a.Apply(s, []Assignment{{"L", "red", "cover"}}); e == nil {
		t.Fatal("unverified fallback")
	}
}

// 可选的只读实图回归，提交函数替换成临时目录验证，不写真实桌面。
func TestLocalSpanInput(t *testing.T) {
	path := os.Getenv("WALLPAPER_SPAN_INPUT")
	if path == "" {
		t.Skip("no local sample")
	}
	original, e := wallpaper.Read(path)
	if e != nil || original.Bounds().Size() != image.Pt(7680, 2160) {
		t.Fatal("expected dual 4K sample")
	}
	for _, target := range []string{"L", "R"} {
		a, s := dualFixture(t)
		for i := range s {
			s[i].Width = 3840
			s[i].Height = 2160
		}
		s[1].Left = -3840
		a.state.ActiveFile = path
		a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
			files, err := prepare(true, map[string]string{"L": "", "R": "", "": path})
			if err != nil {
				return err
			}
			if filepath.Ext(files[""]) != ".jpg" {
				t.Fatal("wrong format")
			}
			return save()
		}
		if _, e = a.Apply(s, []Assignment{{target, "red", "cover"}}); e != nil {
			t.Fatal(e)
		}
		img, e := wallpaper.Read(a.state.ActiveFile)
		if e != nil {
			t.Fatal(e)
		}
		lossless, e := wallpaper.Read(a.state.SpanBase)
		if e != nil {
			t.Fatal(e)
		}
		if img.Bounds() != original.Bounds() || lossless.Bounds() != original.Bounds() {
			t.Fatal("dimensions")
		}
		selected, other := 0, 3840
		if target == "R" {
			selected, other = other, selected
		}
		var total int64
		for y := 0; y < 2160; y += 12 {
			for x := 0; x < 3840; x += 12 {
				r, g, b, _ := img.At(selected+x, y).RGBA()
				if r < 60000 || g > 4096 || b > 4096 {
					t.Fatal("missing target")
				}
				c := color.RGBAModel.Convert(original.At(other+x, y))
				if c != color.RGBAModel.Convert(lossless.At(other+x, y)) {
					t.Fatal("changed background")
				}
				r, g, b, _ = img.At(other+x, y).RGBA()
				total += int64(r + g + b)
			}
		}
		if total == 0 {
			t.Fatal("black background")
		}
		f, _ := os.Stat(a.state.ActiveFile)
		t.Logf("target=%s width=7680 height=2160 jpegBytes=%d", target, f.Size())
	}
}

// v1.REQ-005-AC-002 回读不匹配时不得更改配置或移除可恢复的旧图。
func TestRejectedSpanUpdate(t *testing.T) {
	a, s := dualFixture(t)
	old, e := a.writeImage(image.NewRGBA(image.Rect(0, 0, 32, 16)), false)
	if e != nil {
		t.Fatal(e)
	}
	a.state.ActiveFile = old
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		_, err := prepare(true, map[string]string{"L": old, "R": old})
		if err != nil {
			t.Fatal(err)
		}
		return os.ErrInvalid
	}
	if _, e = a.Apply(s, []Assignment{{"R", "red", "cover"}}); e == nil {
		t.Fatal("expected failure")
	}
	paths, _ := filepath.Glob(filepath.Join(a.dir, "desktop-*"))
	if len(paths) != 1 || paths[0] != old || a.state.ActiveFile != old || len(a.state.Applied) != 0 {
		t.Fatal("lost rollback image or leaked staged output")
	}
}

// v1.REQ-005-AC-001 已预览的目标按原尺寸复用，文件失效或模式变更不能命中。
func TestPreviewReuse(t *testing.T) {
	a, s := dualFixture(t)
	u := Assignment{"R", "red", "cover"}
	if _, e := a.Preview(u, s[0]); e != nil {
		t.Fatal(e)
	}
	if a.cachedPreview(s, u) == nil {
		t.Fatal("missing preview")
	}
	changed := s[0]
	changed.Width++
	if a.cachedPreview([]desktop.Display{changed}, u) != nil {
		t.Fatal("stale layout")
	}
	other := u
	other.FillMode = "tile"
	if a.cachedPreview(s, other) != nil {
		t.Fatal("stale mode")
	}
	if e := os.Remove(a.state.Assets[0].Path); e != nil {
		t.Fatal(e)
	}
	if a.cachedPreview(s, u) != nil {
		t.Fatal("missing file")
	}
	if _, e := a.render([]desktop.Display{s[0]}, []Assignment{u}); e == nil {
		t.Fatal("stale preview")
	}
}

// v1.REQ-003-AC-002 复用前后两侧像素完全一致，包含负坐标和非等比例的源图。
func TestCachedSpanParity(t *testing.T) {
	a, s := dualFixture(t)
	img := image.NewRGBA(image.Rect(0, 0, 11, 21))
	for y := 0; y < 21; y++ {
		for x := 0; x < 11; x++ {
			img.SetRGBA(x, y, color.RGBA{uint8(x * 12), uint8(y * 6), 40, 150})
		}
	}
	original := a.state.Assets[0].Path
	f, err := os.Create(original)
	if err != nil {
		t.Fatal(err)
	}
	if err = png.Encode(f, img); err != nil {
		t.Fatal(err)
	}
	f.Close()
	old, err := a.writeImage(image.NewRGBA(image.Rect(0, 0, 32, 16)), true)
	if err != nil {
		t.Fatal(err)
	}
	var result []byte
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		files, e := prepare(true, map[string]string{"L": old, "R": old})
		if e != nil {
			return e
		}
		result, e = os.ReadFile(files[""])
		if e != nil {
			return e
		}
		return save()
	}
	for _, mode := range []string{"cover", "contain", "center", "tile", "stretch"} {
		for _, d := range s {
			u := Assignment{d.ID, "red", mode}
			if _, err = a.Apply(s, []Assignment{u}); err != nil {
				t.Fatal(err)
			}
			expected := result
			if _, err = a.Preview(u, d); err != nil {
				t.Fatal(err)
			}
			if _, err = a.Apply(s, []Assignment{u}); err != nil {
				t.Fatal(err)
			}
			if !bytes.Equal(expected, result) {
				t.Fatal("preview changed output", mode, d.ID)
			}
		}
	}
}
