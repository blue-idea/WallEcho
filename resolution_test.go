package main

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"io"
	"net/http"
	"net/url"
	"strings"
	"testing"
)

// 同图不同版本分别入库，来源返回占位图时不得把错误尺寸标为完成。
func TestResolutionDownloads(t *testing.T) {
	old := http.DefaultTransport
	defer func() { http.DefaultTransport = old }()
	http.DefaultTransport = roundTripFunc(func(r *http.Request) (*http.Response, error) {
		var b bytes.Buffer
		if strings.Contains(r.URL.Path, "HPImageArchive") {
			b.WriteString(`{"images":[{"urlbase":"/th?id=OHR.Test"}]}`)
		} else {
			w, h := 1280, 720
			if strings.HasSuffix(r.URL.Query().Get("id"), "_1920x1080.jpg") {
				w, h = 1920, 1080
			}
			m := image.NewRGBA(image.Rect(0, 0, w, h))
			draw.Draw(m, m.Bounds(), image.NewUniform(color.RGBA{R: 255, A: 255}), image.Point{}, draw.Src)
			if err := png.Encode(&b, m); err != nil {
				return nil, err
			}
		}
		return &http.Response{Request: r, StatusCode: 200, ContentLength: int64(b.Len()), Body: io.NopCloser(&b)}, nil
	})
	a := secretFixture(t)
	a.state.DownloadDir = t.TempDir()
	rows, err := a.Search("bing", "", 1)
	if err != nil || len(rows) != 1 {
		t.Fatal(err)
	}
	if err := a.ToggleFavorite(rows[0].ID); err != nil {
		t.Fatal(err)
	}
	a = newApp(a.dir)
	for _, index := range []int{2, 4, 0} {
		opt := rows[0].Resolutions[index]
		d, err := a.StartDownload(opt.ID)
		if err != nil {
			t.Fatal(err)
		}
		d = waitDownloadAt(t, a, a.jobs[d.ID].index, func(v Download) bool { return v.Status != "downloading" })
		if index == 0 {
			if d.Status != "failed" {
				t.Fatalf("wrong size accepted: %s", d.Status)
			}
		} else if d.Status != "done" {
			t.Fatal(d.Status, d.Error)
		}
	}
	s := newApp(a.dir).state
	if len(s.Assets) != 2 || s.Assets[0].Path == s.Assets[1].Path || s.Assets[0].Picture.Width != 1920 || s.Assets[1].Picture.Width != 1280 {
		t.Fatal("variants overwritten")
	}
}

// v1.REQ-008-AC-003 选择器只拿到可信标识和尺寸，实际下载链接由后端保管。
func TestSourceResolutions(t *testing.T) {
	old := http.DefaultTransport
	defer func() { http.DefaultTransport = old }()
	for _, tc := range []struct {
		source, body string
		widths       []int
	}{
		{"bing", `{"images":[{"urlbase":"/th?id=OHR.Test"}]}`, []int{3840, 1920, 1920, 1366, 1280}},
		{"unsplash", `{"results":[{"id":"red","width":3000,"height":2000,"urls":{"small":"https://images.unsplash.com/s","full":"https://images.unsplash.com/f?ixid=fixture&q=90"}}]}`, []int{3000, 2560, 1920, 1280}},
		{"pixabay", `{"hits":[{"id":12,"imageWidth":4000,"imageHeight":3000,"webformatWidth":640,"webformatHeight":480,"webformatURL":"https://pixabay.com/s","largeImageURL":"https://pixabay.com/l","imageURL":"https://evil.example/f"}]}`, []int{1280, 640}},
		{"pixabay", `{"hits":[{"id":12,"imageWidth":4000,"imageHeight":3000,"webformatWidth":640,"webformatHeight":480,"webformatURL":"https://pixabay.com/s","largeImageURL":"https://pixabay.com/l","fullHDURL":"https://pixabay.com/hd","imageURL":"https://pixabay.com/f"}]}`, []int{4000, 1920, 1280, 640}},
	} {
		t.Run(tc.source, func(t *testing.T) {
			http.DefaultTransport = roundTripFunc(func(r *http.Request) (*http.Response, error) {
				return &http.Response{Request: r, StatusCode: 200, Body: io.NopCloser(strings.NewReader(tc.body))}, nil
			})
			a := secretFixture(t)
			if tc.source != "bing" {
				if _, err := a.SaveSourceKey(tc.source, "test-key"); err != nil {
					t.Fatal(err)
				}
			}
			rows, err := a.Search(tc.source, "red", 1)
			if err != nil || len(rows) != 1 {
				t.Fatal(err)
			}
			b, _ := json.Marshal(rows[0])
			var row struct {
				Resolutions []struct {
					ID, Label     string
					Width, Height int
				}
			}
			if json.Unmarshal(b, &row) != nil || len(row.Resolutions) != len(tc.widths) {
				t.Fatalf("unexpected resolutions: %s", b)
			}
			seen := map[string]bool{}
			for i, opt := range row.Resolutions {
				r, ok := a.remote[opt.ID]
				if !ok || seen[opt.ID] || opt.Width != tc.widths[i] || opt.Height <= 0 || opt.Label == "" || r.Width != opt.Width || r.Height != opt.Height {
					t.Fatalf("bad option: %+v", opt)
				}
				seen[opt.ID] = true
				if i == 0 && opt.ID != rows[0].ID {
					t.Fatal("lost default id")
				}
				if tc.source == "unsplash" && i == 1 {
					u, _ := url.Parse(r.URL)
					if u.Query().Get("ixid") != "fixture" || u.Query().Get("w") != "2560" || opt.Height != 1707 {
						t.Fatal("incorrect resize")
					}
				}
			}
		})
	}
}
