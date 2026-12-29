package main

import (
	"image"
	"os"
	"slices"
	"time"

	"wallpaper/config"
	"wallpaper/internal/desktop"
)

// 仅保留最近一次预览的原尺寸结果。读取、替换和过期均由 App.mu 保护。
type previewCache struct {
	display    desktop.Display
	assignment Assignment
	file       os.FileInfo
	path       string
	canvas     *image.RGBA
	timer      *time.Timer
}

func (a *App) assetPath(id string) string {
	for _, asset := range a.state.Assets {
		if asset.Picture.ID == id {
			return asset.Path
		}
	}
	return ""
}

func (a *App) cachedPreview(displays []desktop.Display, u Assignment) *image.RGBA {
	c := a.preview
	if c == nil || c.assignment != u || !slices.Contains(displays, c.display) || a.assetPath(u.WallpaperId) != c.path {
		return nil
	}
	info, err := os.Stat(c.path)
	if err != nil || info.Size() != c.file.Size() || !info.ModTime().Equal(c.file.ModTime()) || !os.SameFile(c.file, info) {
		return nil
	}
	return c.canvas
}

func (a *App) rememberPreview(d desktop.Display, u Assignment, path string, file os.FileInfo, img *image.RGBA) {
	if a.preview != nil {
		a.preview.timer.Stop()
		a.preview = nil
	}
	if file == nil || len(img.Pix) > config.PreviewCacheBytes {
		return
	}
	c := &previewCache{display: d, assignment: u, file: file, path: path, canvas: img}
	a.preview = c
	c.timer = time.AfterFunc(config.PreviewCacheSeconds*time.Second, func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.preview == c {
			a.preview = nil
		}
	})
}
