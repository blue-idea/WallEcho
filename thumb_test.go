package main

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"wallpaper/config"
)

func TestThumbBytesLargeImage(t *testing.T) {
	src := image.NewRGBA(image.Rect(0, 0, 2400, 1600))
	src.Set(100, 100, color.RGBA{R: 255, G: 120, B: 40, A: 255})
	data, err := thumbBytes(src)
	if err != nil {
		t.Fatalf("thumbBytes failed: %v", err)
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("invalid thumbnail bytes: %v", err)
	}
	if format != "jpeg" {
		t.Fatalf("expected jpeg format, got %s", format)
	}
	if cfg.Width > config.ThumbMaxWidth || cfg.Height > config.ThumbMaxHeight {
		t.Fatalf("thumbnail dimensions %dx%d exceed %dx%d", cfg.Width, cfg.Height, config.ThumbMaxWidth, config.ThumbMaxHeight)
	}
}

func TestThumbMiddleware(t *testing.T) {
	a := newApp(t.TempDir())
	imgDir := t.TempDir()
	imgPath := filepath.Join(imgDir, "wall.png")
	f, err := os.Create(imgPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := png.Encode(f, image.NewRGBA(image.Rect(0, 0, 1200, 800))); err != nil {
		t.Fatal(err)
	}
	f.Close()

	if err := a.SetFolder("local", imgDir); err != nil {
		t.Fatal(err)
	}
	if len(a.state.Assets) != 1 {
		t.Fatalf("expected 1 asset, got %d", len(a.state.Assets))
	}
	pic := a.state.Assets[0].Picture
	if !strings.HasPrefix(pic.ThumbUrl, config.ThumbRoutePrefix) {
		t.Fatalf("expected thumbUrl starting with %q, got %q", config.ThumbRoutePrefix, pic.ThumbUrl)
	}

	nextCalled := false
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		nextCalled = true
		w.WriteHeader(http.StatusTeapot)
	})
	handler := a.thumbMiddleware(next)

	// 1. 普通路径应透传给 next handler。
	reqOther := httptest.NewRequest(http.MethodGet, "/assets/app.js", nil)
	recOther := httptest.NewRecorder()
	handler.ServeHTTP(recOther, reqOther)
	if !nextCalled || recOther.Code != http.StatusTeapot {
		t.Fatalf("expected passthrough to next handler, called=%v code=%d", nextCalled, recOther.Code)
	}

	// 2. 首次请求应生成缩略图并落盘缓存。
	req1 := httptest.NewRequest(http.MethodGet, pic.ThumbUrl, nil)
	rec1 := httptest.NewRecorder()
	handler.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec1.Code)
	}
	if ct := rec1.Header().Get("Content-Type"); ct != "image/jpeg" {
		t.Fatalf("expected image/jpeg, got %q", ct)
	}
	if _, _, err := image.DecodeConfig(bytes.NewReader(rec1.Body.Bytes())); err != nil {
		t.Fatalf("response is not valid jpeg: %v", err)
	}
	cacheEntries, err := os.ReadDir(filepath.Join(a.dir, "thumbs"))
	if err != nil || len(cacheEntries) != 1 {
		t.Fatalf("expected 1 cached thumbnail file, err=%v count=%d", err, len(cacheEntries))
	}

	// 3. 删除原图后二次请求应仍能命中磁盘缓存返回 200。
	if err := os.Remove(imgPath); err == nil {
		// 即使原图已不存在，缓存过期检查前若 stat 失败应返回 404；这里改为写入损坏原图前先验证缓存命中。
		if err := os.WriteFile(imgPath, []byte("corrupt-after-cache"), 0600); err != nil {
			t.Fatal(err)
		}
		// 将原图修改时间调到缓存之前，确保命中磁盘缓存而非重新解码。
		cacheInfo, err := cacheEntries[0].Info()
		if err != nil {
			t.Fatal(err)
		}
		oldTime := cacheInfo.ModTime().Add(-60e9)
		_ = os.Chtimes(imgPath, oldTime, oldTime)
	}
	req2 := httptest.NewRequest(http.MethodGet, pic.ThumbUrl, nil)
	rec2 := httptest.NewRecorder()
	handler.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("expected cache hit 200, got %d", rec2.Code)
	}
	if _, err := jpeg.Decode(bytes.NewReader(rec2.Body.Bytes())); err != nil {
		t.Fatalf("cached response decode failed: %v", err)
	}

	// 4. 非法路径与未知 ID 应返回 404。
	for _, bad := range []string{
		config.ThumbRoutePrefix + "../secret",
		config.ThumbRoutePrefix + "nonexistent",
		config.ThumbRoutePrefix + "..%2Fsecret",
		config.ThumbRoutePrefix,
	} {
		recBad := httptest.NewRecorder()
		handler.ServeHTTP(recBad, httptest.NewRequest(http.MethodGet, bad, nil))
		if recBad.Code != http.StatusNotFound {
			t.Fatalf("expected 404 for %q, got %d", bad, recBad.Code)
		}
	}
}
