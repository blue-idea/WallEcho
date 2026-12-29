package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"image"
	"image/jpeg"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"wallpaper/config"
	"wallpaper/internal/wallpaper"

	"golang.org/x/image/draw"
)

type thumbCall struct {
	done chan struct{}
	data []byte
	err  error
}

// 返回按需缩略图的内部路由（对 ID 转义以兼容含 @ 等特殊字符的在线壁纸 ID）。
func thumbRoute(id string) string {
	return config.ThumbRoutePrefix + url.PathEscape(id)
}

func thumbCachePath(dir, id string) string {
	sum := sha256.Sum256([]byte(id))
	return filepath.Join(dir, "thumbs", hex.EncodeToString(sum[:])+".jpg")
}

// 计算保持宽高比的缩略图字节。针对 4K/8K 原图采用两段缩放（NearestNeighbor 预降 -> ApproxBiLinear 平滑）提速。
func thumbBytes(img image.Image) ([]byte, error) {
	r := img.Bounds()
	w := min(config.ThumbMaxWidth, r.Dx())
	h := max(1, r.Dy()*w/r.Dx())
	if h > config.ThumbMaxHeight {
		w = max(1, w*config.ThumbMaxHeight/h)
		h = config.ThumbMaxHeight
	}
	src := img
	srcRect := r
	if r.Dx() > w*2 || r.Dy() > h*2 {
		midW := min(r.Dx(), w*2)
		midH := min(r.Dy(), h*2)
		mid := image.NewRGBA(image.Rect(0, 0, midW, midH))
		draw.NearestNeighbor.Scale(mid, mid.Rect, src, srcRect, draw.Src, nil)
		src = mid
		srcRect = mid.Rect
	}
	d := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.ApproxBiLinear.Scale(d, d.Rect, src, srcRect, draw.Src, nil)
	var b bytes.Buffer
	if err := jpeg.Encode(&b, d, &jpeg.Options{Quality: config.ThumbQuality}); err != nil {
		return nil, err
	}
	return b.Bytes(), nil
}

func (a *App) ensureThumbState() {
	a.thumbMu.Lock()
	defer a.thumbMu.Unlock()
	if a.thumbSem == nil {
		a.thumbSem = make(chan struct{}, config.ThumbMaxWorkers)
	}
	if a.thumbFlight == nil {
		a.thumbFlight = make(map[string]*thumbCall)
	}
}

func (a *App) loadOrBuildThumb(id, assetPath string, srcInfo os.FileInfo) ([]byte, error) {
	cachePath := thumbCachePath(a.dir, id)
	if cacheInfo, err := os.Stat(cachePath); err == nil && !cacheInfo.ModTime().Before(srcInfo.ModTime()) {
		if data, readErr := os.ReadFile(cachePath); readErr == nil && len(data) > 0 {
			return data, nil
		}
	}

	a.ensureThumbState()
	a.thumbMu.Lock()
	if call, ok := a.thumbFlight[id]; ok {
		a.thumbMu.Unlock()
		<-call.done
		return call.data, call.err
	}
	call := &thumbCall{done: make(chan struct{})}
	a.thumbFlight[id] = call
	a.thumbMu.Unlock()

	defer func() {
		a.thumbMu.Lock()
		delete(a.thumbFlight, id)
		a.thumbMu.Unlock()
		close(call.done)
	}()

	a.thumbSem <- struct{}{}
	defer func() { <-a.thumbSem }()

	// 获取并发令牌后再次检查缓存，避免并发穿透。
	if cacheInfo, err := os.Stat(cachePath); err == nil && !cacheInfo.ModTime().Before(srcInfo.ModTime()) {
		if data, readErr := os.ReadFile(cachePath); readErr == nil && len(data) > 0 {
			call.data = data
			return data, nil
		}
	}

	im, err := wallpaper.Read(assetPath)
	if err != nil {
		call.err = err
		return nil, err
	}
	data, err := thumbBytes(im)
	if err != nil {
		call.err = err
		return nil, err
	}

	// 原子写入磁盘缓存，缓存失败不影响本次正常返回。
	thumbsDir := filepath.Dir(cachePath)
	if os.MkdirAll(thumbsDir, 0700) == nil {
		if tmp, tmpErr := os.CreateTemp(thumbsDir, ".thumb-*.tmp"); tmpErr == nil {
			tmpName := tmp.Name()
			if _, writeErr := tmp.Write(data); writeErr == nil && tmp.Close() == nil {
				if os.Rename(tmpName, cachePath) != nil {
					_ = os.Remove(tmpName)
				}
			} else {
				_ = tmp.Close()
				_ = os.Remove(tmpName)
			}
		}
	}
	call.data = data
	return data, nil
}

// Wails AssetServer 中间件：在 dev 代理与生产嵌入资源之前拦截 /__thumb/{id}。
func (a *App) thumbMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || !strings.HasPrefix(r.URL.Path, config.ThumbRoutePrefix) {
			next.ServeHTTP(w, r)
			return
		}
		rawID := strings.TrimPrefix(r.URL.Path, config.ThumbRoutePrefix)
		id, err := url.PathUnescape(rawID)
		if err != nil || id == "" || id == "." || id == ".." || strings.ContainsAny(id, "/\\") {
			http.NotFound(w, r)
			return
		}
		a.mu.Lock()
		assetPath := a.assetPath(id)
		a.mu.Unlock()
		if assetPath == "" {
			http.NotFound(w, r)
			return
		}
		srcInfo, err := os.Stat(assetPath)
		if err != nil || !srcInfo.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		data, err := a.loadOrBuildThumb(id, assetPath, srcInfo)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "image/jpeg")
		w.Header().Set("Cache-Control", "private, max-age=3600")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(data)
	})
}
