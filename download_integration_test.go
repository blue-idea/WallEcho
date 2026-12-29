package main

import (
	"bytes"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"sync/atomic"
	"testing"
	"time"
	"wallpaper/internal/gallery"
)

// 仅把测试来源路由至本机服务器，保留真实 HTTP 传输和文件读写。
type fixtureTransport struct {
	target *url.URL
	base   http.RoundTripper
}

func (f fixtureTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	if r.URL.Host != "www.bing.com" || r.URL.Path != "/fixture.png" {
		return nil, fmt.Errorf("unexpected test URL")
	}
	copy := r.Clone(r.Context())
	copy.URL.Scheme = f.target.Scheme
	copy.URL.Host = f.target.Host
	copy.Host = f.target.Host
	return f.base.RoundTrip(copy)
}
func waitTransfer(t *testing.T, a *App, ok func(Download) bool) Download {
	t.Helper()
	return waitDownloadAt(t, a, 0, ok)
}
func waitDownloadAt(t *testing.T, a *App, index int, ok func(Download) bool) Download {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	var d Download
	for time.Now().Before(deadline) {
		a.mu.Lock()
		d = a.downloads[index]
		a.mu.Unlock()
		if ok(d) {
			return d
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("transfer timeout: %+v", d)
	return d
}

// v1.REQ-008-AC-002 续传必须得到原始字节，不允许重复拼接或把残片标为完成。
func TestDownloadLifecycle(t *testing.T) {
	im := image.NewRGBA(image.Rect(0, 0, 64, 32))
	for y := 0; y < 32; y++ {
		for x := 0; x < 64; x++ {
			im.SetRGBA(x, y, color.RGBA{uint8(x * 4), 0, uint8(y * 8), 255})
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, im); err != nil {
		t.Fatal(err)
	}
	full := buf.Bytes()
	split := len(full) / 2
	for _, scenario := range []string{"resume", "no-tag", "weak-tag", "changed-overlap", "restart", "retry", "cancel", "bad-offset", "truncated-range", "changed-etag", "short-body", "wrong-total", "bad-image"} {
		t.Run(scenario, func(t *testing.T) {
			overlap := scenario == "no-tag" || scenario == "weak-tag" || scenario == "changed-overlap"
			next := split + split/2
			var calls atomic.Int32
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				count := calls.Add(1)
				if !overlap {
					w.Header().Set("ETag", `"test"`)
				} else if scenario == "weak-tag" {
					w.Header().Set("ETag", `W/"test"`)
				}
				if scenario == "bad-image" {
					w.Write([]byte("invalid"))
					return
				}
				if count == 1 {
					if scenario != "short-body" {
						w.Header().Set("Content-Length", fmt.Sprint(len(full)))
					}
					w.Write(full[:split])
					w.(http.Flusher).Flush()
					if scenario != "retry" {
						select {
						case <-r.Context().Done():
						case <-time.After(5 * time.Second):
						}
					}
					return
				}
				if overlap && (count == 2 || scenario == "no-tag") {
					offset := split
					if count == 3 {
						offset = next
					}
					var start int
					header := r.Header.Get("Range")
					if _, err := fmt.Sscanf(header, "bytes=%d-", &start); err != nil || start <= 0 || start >= offset || r.Header.Get("If-Range") != "" {
						t.Errorf("invalid overlap request: %q", header)
						w.Write(full)
						return
					}
					w.Header().Set("Content-Range", fmt.Sprintf("bytes %d-%d/%d", start, len(full)-1, len(full)))
					w.WriteHeader(http.StatusPartialContent)
					if scenario == "no-tag" && count == 2 {
						w.Write(full[start:next])
						w.(http.Flusher).Flush()
						select {
						case <-r.Context().Done():
						case <-time.After(5 * time.Second):
						}
						return
					}
					body := bytes.Clone(full[start:])
					if scenario == "changed-overlap" {
						body[0] ^= 1
					}
					w.Write(body)
					return
				}
				if count == 3 {
					if r.Header.Get("Range") != "" {
						t.Error("unexpected range on clean retry")
					}
					w.Write(full)
					return
				}
				if r.Header.Get("Range") != fmt.Sprintf("bytes=%d-", split) || r.Header.Get("If-Range") != `"test"` {
					t.Error("incorrect resume headers")
				}
				if scenario == "restart" {
					w.Write(full)
					return
				}
				start, total := split, len(full)
				if scenario == "bad-offset" {
					start++
				}
				if scenario == "truncated-range" {
					total += 5
				}
				end := len(full) - 1
				if scenario == "changed-etag" {
					w.Header().Set("ETag", `"changed"`)
				}
				if scenario == "short-body" || scenario == "wrong-total" {
					total++
					end++
				}
				w.Header().Set("Content-Range", fmt.Sprintf("bytes %d-%d/%d", start, end, total))
				w.WriteHeader(http.StatusPartialContent)
				if scenario == "short-body" {
					w.(http.Flusher).Flush()
				}
				w.Write(full[split:])
				if scenario == "wrong-total" {
					w.Write([]byte{0})
				}
			}))
			defer server.Close()
			u, _ := url.Parse(server.URL)
			orig := http.DefaultTransport
			http.DefaultTransport = fixtureTransport{u, orig}
			defer func() { http.DefaultTransport = orig }()
			a := newApp(t.TempDir())
			a.state.DownloadDir = t.TempDir()
			a.remote = map[string]gallery.Result{"test": {ID: "test", Source: "bing", URL: "https://www.bing.com/fixture.png"}}
			d, e := a.StartDownload("test")
			if e != nil {
				t.Fatal(e)
			}
			j := a.jobs[d.ID]
			defer func() { a.mu.Lock(); j.cancel(); a.mu.Unlock(); j.mu.Lock(); j.mu.Unlock() }()
			action := func(verb string) {
				t.Helper()
				if _, e := a.ControlDownload(d.ID, verb); e != nil {
					t.Fatal(e)
				}
			}
			switch scenario {
			case "bad-image":
			case "retry":
				waitTransfer(t, a, func(v Download) bool { return v.Status == "failed" })
				action("retry")
			default:
				waitTransfer(t, a, func(v Download) bool { return v.ReceivedBytes == int64(split) })
				action("pause")
				j.mu.Lock()
				j.mu.Unlock()
				st, e := os.Stat(j.path + ".part")
				if e != nil || st.Size() != int64(split) {
					t.Fatal("partial size")
				}
				if scenario == "cancel" {
					action("cancel")
					for n := 0; n < 100; n++ {
						if _, e := os.Stat(j.path + ".part"); os.IsNotExist(e) {
							return
						}
						time.Sleep(10 * time.Millisecond)
					}
					t.Fatal("partial file retained")
				}
				action("resume")
				if scenario == "no-tag" {
					progress := waitTransfer(t, a, func(v Download) bool { return v.ReceivedBytes >= int64(next) || v.Status == "failed" })
					if progress.ReceivedBytes != int64(next) || progress.TotalBytes != int64(len(full)) {
						t.Fatalf("wrong resumed progress: %+v", progress)
					}
					action("pause")
					action("resume")
				}
			}
			final := waitTransfer(t, a, func(v Download) bool { return v.Status == "done" || v.Status == "failed" })
			if scenario != "retry" && scenario != "resume" && scenario != "restart" && scenario != "no-tag" && scenario != "weak-tag" {
				if final.Status != "failed" || len(a.state.Assets) != 0 {
					t.Fatalf("unexpected completion: %+v", final)
				}
				if _, e := os.Stat(j.path); !os.IsNotExist(e) {
					t.Fatal("invalid final file")
				}
				if scenario == "bad-image" {
					return
				}
				action("retry")
				final = waitTransfer(t, a, func(v Download) bool { return v.Status == "done" || v.Status == "failed" })
			}
			got, e := os.ReadFile(j.path)
			if e != nil || !bytes.Equal(full, got) || final.Status != "done" || final.ReceivedBytes != int64(len(full)) {
				t.Fatal("download mismatch", final, e)
			}
			restored := newApp(a.dir)
			if len(restored.downloads) != 1 || restored.downloads[0].Path != j.path || restored.ForgetDownload(final.ID) != nil {
				t.Fatal("restore download")
			}
			if _, err := os.Stat(j.path); err != nil || len(newApp(a.dir).downloads) != 0 {
				t.Fatal("forget must retain file only")
			}
		})
	}
}
