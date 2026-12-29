package main

import (
	"bytes"
	"context"
	"fmt"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
	"wallpaper/config"
	"wallpaper/internal/gallery"
)

type job struct {
	mu         sync.Mutex
	r          gallery.Result
	path, tag  string
	cancel     context.CancelFunc
	expected   int64
	written    int64
	modified   string
	generation int
	index      int
	finishing  bool
}

func (a *App) changed() {
	if a.ctx != nil {
		runtime.EventsEmit(a.ctx, "wallpaper:changed")
	}
}
func (a *App) ChooseDownloadDir() (*string, error) {
	p, e := a.ChooseFolder()
	if p == nil || e != nil {
		return nil, e
	}
	return p, a.SetFolder("download", *p)
}
func (a *App) Reveal(id string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	for _, x := range a.state.Assets {
		if x.Picture.ID == id {
			return openPath(x.Path,true)
		}
	}
	return fmt.Errorf("FILE_UNAVAILABLE")
}
func (a *App) StartDownload(id string) (Download, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	r, ok := a.remote[id]
	if !ok {
		return Download{}, fmt.Errorf("INVALID_INPUT")
	}
	for _, d := range a.downloads {
		if d.WallpaperId == id && (d.Status == "downloading" || d.Status == "paused") {
			return d, nil
		}
	}
	if os.MkdirAll(a.state.DownloadDir, 0700) != nil {
		return Download{}, fmt.Errorf("IO_ERROR")
	}
	d := Download{ID: uid(), WallpaperId: id, Status: "downloading"}
	j := &job{index: len(a.downloads), r: r, path: filepath.Join(a.state.DownloadDir, "Wallpaper-"+d.ID+".jpg")}
	d.Path = j.path
	d.CreatedAt = time.Now().UTC().Format(time.RFC3339Nano)
	if a.jobs == nil {
		a.jobs = map[string]*job{}
	}
	a.jobs[d.ID] = j
	a.downloads = append(a.downloads, d)
	a.launch(j)
	return d, nil
}
func (a *App) ControlDownload(id, action string) (Download, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	j := a.jobs[id]
	if j == nil || j.finishing {
		return Download{}, fmt.Errorf("INVALID_INPUT")
	}
	d := &a.downloads[j.index]
	switch {
	case action == "pause" && d.Status == "downloading":
		j.cancel()
		j.generation++
		d.Status = "paused"
	case action == "cancel" && (d.Status == "downloading" || d.Status == "paused" || d.Status == "failed"):
		j.cancel()
		j.generation++
		d.Status = "canceled"
		go func() { j.mu.Lock(); defer j.mu.Unlock(); os.Remove(j.path + ".part") }()
	case action == "resume" && d.Status == "paused" || action == "retry" && d.Status == "failed":
		d.Status = "downloading"
		d.Error = ""
		a.launch(j)
	default:
		return Download{}, fmt.Errorf("INVALID_INPUT")
	}
	return *d, nil
}
func (a *App) launch(j *job) {
	ctx, cancel := context.WithCancel(context.Background())
	j.cancel = cancel
	j.generation++
	g := j.generation
	go func() {
		j.mu.Lock()
		defer j.mu.Unlock()
		defer cancel()
		if ctx.Err() != nil {
			return
		}
		e := a.transfer(ctx, j)
		a.mu.Lock()
		if j.generation == g {
			j.finishing = false
			d := &a.downloads[j.index]
			d.Status = "done"
			if e == nil {
				d.TotalBytes = d.ReceivedBytes
			}
			if e != nil {
				d.Status = "failed"
				d.Error = e.Error()
			}
		}
		a.mu.Unlock()
		a.changed()
	}()
}

// 强 ETag 可直接定位断点。其余来源回读一小段，核对分片末尾后再追加。
func (j *job) resumeRange(part string) (offset, start int64, validator string) {
	if j.written <= 1 || j.expected > 0 && j.written >= j.expected {
		return 0, 0, ""
	}
	if s, err := os.Stat(part); err != nil || s.Size() != j.written {
		return 0, 0, ""
	}
	if len(j.tag) >= 2 && j.tag[0] == '"' && j.tag[len(j.tag)-1] == '"' {
		return j.written, j.written, j.tag
	}
	return j.written, j.written - min(j.written/2, config.ResumeOverlapBytes), ""
}

func verifyOverlap(f *os.File, body io.Reader, start, offset int64) error {
	local := make([]byte, offset-start)
	if _, err := f.ReadAt(local, start); err != nil {
		return fmt.Errorf("IO_ERROR")
	}
	remote := make([]byte, len(local))
	if _, err := io.ReadFull(body, remote); err != nil || !bytes.Equal(local, remote) {
		return fmt.Errorf("NETWORK_ERROR: invalid partial response")
	}
	return nil
}

// 解码器可能接受截断或尾部多余的数据，必须独立验证响应范围和最终字节数。
func (j *job) rangeSize(r *http.Response, offset int64) (int64, error) {
	invalid := fmt.Errorf("NETWORK_ERROR: invalid partial response")
	if offset <= 0 || r.Header.Get("ETag") != j.tag || j.modified != "" && r.Header.Get("Last-Modified") != j.modified {
		return 0, invalid
	}
	span, size, ok := strings.Cut(r.Header.Get("Content-Range"), "/")
	total, err := strconv.ParseInt(size, 10, 64)
	if !ok || err != nil || total <= j.written || span != fmt.Sprintf("bytes %d-%d", offset, total-1) {
		return 0, invalid
	}
	if j.expected > 0 && j.expected != total || r.ContentLength >= 0 && r.ContentLength != total-offset {
		return 0, invalid
	}
	return total, nil
}
func (a *App) transfer(ctx context.Context, j *job) error {
	part := j.path + ".part"
	offset, start, validator := j.resumeRange(part)
	r, e := gallery.Request(ctx, j.r.URL, start, validator, "")
	if e != nil {
		if offset > 0 && ctx.Err() == nil {
			j.written = 0
		}
		return e
	}
	defer r.Body.Close()
	flags := os.O_CREATE | os.O_WRONLY
	total := max(0, r.ContentLength)
	if r.StatusCode == http.StatusPartialContent {
		total, e = j.rangeSize(r, start)
		if e != nil {
			j.written = 0
			return e
		}
		flags = os.O_RDWR | os.O_APPEND
	} else {
		flags |= os.O_TRUNC
		offset = 0
	}
	if total > config.MaxBytes {
		return fmt.Errorf("IMAGE_LIMIT")
	}
	f, e := os.OpenFile(part, flags, 0600)
	if e != nil {
		return fmt.Errorf("IO_ERROR")
	}
	defer f.Close()
	if start < offset {
		if e := verifyOverlap(f, r.Body, start, offset); e != nil {
			if ctx.Err() == nil {
				j.written = 0
			}
			return e
		}
	}
	j.written = offset
	j.expected = total
	j.tag = r.Header.Get("ETag")
	j.modified = r.Header.Get("Last-Modified")
	buf := make([]byte, 64*1024)
	var last time.Time
	for {
		n, err := r.Body.Read(buf)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if offset+int64(n) > config.MaxBytes {
			return fmt.Errorf("IMAGE_LIMIT")
		}
		if n > 0 {
			if _, e = f.Write(buf[:n]); e != nil {
				return fmt.Errorf("IO_ERROR")
			}
			offset += int64(n)
			j.written = offset
		}
		if time.Since(last) > 250*time.Millisecond || err != nil {
			last = time.Now()
			a.mu.Lock()
			d := &a.downloads[j.index]
			d.ReceivedBytes = offset
			d.TotalBytes = total
			a.mu.Unlock()
			a.changed()
		}
		if err == io.EOF {
			if total > 0 && offset != total {
				j.written = 0
				return fmt.Errorf("NETWORK_ERROR: incomplete image")
			}
			break
		}
		if err != nil {
			return fmt.Errorf("NETWORK_ERROR")
		}
	}
	a.mu.Lock()
	if ctx.Err() != nil {
		a.mu.Unlock()
		return ctx.Err()
	}
	j.finishing = true
	done := a.downloads[j.index]
	done.Status = "done"
	done.TotalBytes = done.ReceivedBytes
	a.mu.Unlock()
	if f.Close() != nil || os.Rename(part, j.path) != nil {
		return fmt.Errorf("IO_ERROR")
	}
	if _, e = a.importFile(j.path, remotePicture(j.r), done); e != nil {
		os.Remove(j.path)
		return e
	}
	if j.r.Source == "unsplash" && j.r.Track != "" {
		key, err := a.sourceKey("unsplash")
		if err != nil {
			return nil
		}
		if t, e := gallery.Request(ctx, j.r.Track, 0, "", key); e == nil {
			t.Body.Close()
		}
	}
	return nil
}
