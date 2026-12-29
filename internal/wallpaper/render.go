package wallpaper

import (
	"fmt"
	_ "golang.org/x/image/bmp"
	"golang.org/x/image/draw"
	"image"
	"image/color"
	_ "image/jpeg"
	_ "image/png"
	"math"
	"os"
	"wallpaper/config"
	"wallpaper/internal/desktop"
)

func valid(w, h int) bool { return w > 0 && h > 0 && w <= config.MaxPixels/h }

// 打开文件并校验普通文件、体积上限与图片头像素上限（不解码像素数据）。
func openAndDecodeConfig(path string) (*os.File, image.Config, error) {
	f, e := os.Open(path)
	if e != nil {
		return nil, image.Config{}, fmt.Errorf("FILE_UNAVAILABLE")
	}
	s, e := f.Stat()
	if e != nil || !s.Mode().IsRegular() || s.Size() > config.MaxBytes {
		f.Close()
		return nil, image.Config{}, fmt.Errorf("IMAGE_LIMIT")
	}
	c, _, e := image.DecodeConfig(f)
	if e != nil || !valid(c.Width, c.Height) {
		f.Close()
		return nil, image.Config{}, fmt.Errorf("IMAGE_LIMIT")
	}
	return f, c, nil
}

// 仅读取图片头宽高与校验限制，适合大目录毫秒级扫描。
func ReadConfig(path string) (int, int, error) {
	f, c, e := openAndDecodeConfig(path)
	if e != nil {
		return 0, 0, e
	}
	f.Close()
	return c.Width, c.Height, nil
}

func Read(path string) (image.Image, error) {
	f, _, e := openAndDecodeConfig(path)
	if e != nil {
		return nil, e
	}
	defer f.Close()
	f.Seek(0, 0)
	img, _, e := image.Decode(f)
	if e != nil {
		return nil, fmt.Errorf("FILE_UNAVAILABLE")
	}
	return img, nil
}
func Paint(dst *image.RGBA, rect image.Rectangle, src image.Image, mode string) error {
	d := dst.SubImage(rect).(*image.RGBA)
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	x, y := rect.Dx(), rect.Dy()
	switch mode {
	case "tile":
		draw.Draw(d, rect, &tiled{src}, image.Point{}, draw.Over)
		return nil
	case "cover", "contain":
		scale := math.Max(float64(x)/float64(w), float64(y)/float64(h))
		if mode == "contain" {
			scale = math.Min(float64(x)/float64(w), float64(y)/float64(h))
		}
		w = max(1, int(math.Round(float64(w)*scale)))
		h = max(1, int(math.Round(float64(h)*scale)))
	case "center":
	case "stretch":
		w, h = x, y
	default:
		return fmt.Errorf("INVALID_INPUT")
	}
	target := image.Rect(0, 0, w, h).Add(rect.Min.Add(image.Pt((x-w)/2, (y-h)/2)))
	if target.Size() == b.Size() {
		draw.Draw(d, target, src, b.Min, draw.Over)
	} else {
		draw.ApproxBiLinear.Scale(d, target, src, b, draw.Over, nil)
	}
	return nil
}

type tiled struct{ image.Image }

func (t *tiled) Bounds() image.Rectangle { return image.Rect(0, 0, config.MaxPixels, config.MaxPixels) }
func (t *tiled) At(x, y int) color.Color {
	b := t.Image.Bounds()
	return t.Image.At(b.Min.X+x%b.Dx(), b.Min.Y+y%b.Dy())
}
func Render(s []desktop.Display, get func(string) (image.Image, string, error)) (*image.RGBA, error) {
	return RenderOver(s, nil, get)
}

// 在跨屏原图上叠加目标区域，未选屏不加载本地图库文件。
func RenderOver(s []desktop.Display, base image.Image, get func(string) (image.Image, string, error)) (*image.RGBA, error) {
	var all image.Rectangle
	rect := func(d desktop.Display) image.Rectangle {
		return image.Rect(d.Left, d.Top, d.Left+d.Width, d.Top+d.Height)
	}
	for _, d := range s {
		all = all.Union(rect(d))
	}
	if !valid(all.Dx(), all.Dy()) {
		return nil, fmt.Errorf("IMAGE_LIMIT")
	}
	canvas := image.NewRGBA(all.Sub(all.Min))
	draw.Draw(canvas, canvas.Rect, image.Black, image.Point{}, draw.Src)
	if base != nil {
		if e := Paint(canvas, canvas.Rect, base, "cover"); e != nil {
			return nil, e
		}
	}
	for _, d := range s {
		img, m, e := get(d.ID)
		if e == nil && img == nil && base != nil {
			continue
		}
		if e != nil {
			return nil, e
		}
		target := rect(d).Sub(all.Min)
		if base != nil {
			draw.Draw(canvas, target, image.Black, image.Point{}, draw.Src)
		}
		if e = Paint(canvas, target, img, m); e != nil {
			return nil, e
		}
	}
	return canvas, nil
}
