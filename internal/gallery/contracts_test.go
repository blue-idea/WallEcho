package gallery

import (
	"context"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
	"wallpaper/config"
)

type transport func(*http.Request) (*http.Response, error)

func (f transport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

// v1.REQ-007-AC-001/002/005 仅替换网络传输，保留请求构造、解析、分页与缓存。
func TestContracts(t *testing.T) {

	orig := http.DefaultTransport
	defer func() { http.DefaultTransport = orig }()
	count, status := 0, 200
	dir := t.TempDir()
	http.DefaultTransport = transport(func(r *http.Request) (*http.Response, error) {
		if r.URL.Host == "pixabay.com" {
			count++
		}
		if status == 0 {
			return nil, context.DeadlineExceeded
		}
		if status == -1 {
			return nil, errors.New("offline")
		}
		if r.URL.Host == "pixabay.com" && r.URL.Query().Get("per_page") != "15" {
			t.Fatalf("pixabay per_page=%s, want 15", r.URL.Query().Get("per_page"))
		}
		body := `{"total":5000,"totalHits":42,"hits":[{"id":12,"user":"fixture","largeImageURL":"https://pixabay.com/image.jpg"}]}`
		if r.URL.Host == "api.unsplash.com" {
			if r.Header.Get("Authorization") != "Client-ID fixture" {
				t.Fatal("auth")
			}
			if r.URL.Query().Get("per_page") != "15" {
				t.Fatalf("unsplash per_page=%s, want 15", r.URL.Query().Get("per_page"))
			}
			body = `{"total":3000,"total_pages":180,"results":[{"id":"red","user":{"name":"fixture"},"urls":{"full":"https://images.unsplash.com/a"}}]}`
		}
		if r.URL.Host == "www.bing.com" {
			body = `{"images":[{"urlbase":"/th?id=OHR.Test","title":"Test","copyright":"Author","copyrightlink":"https://www.bing.com"}]}`
		}
		if status == 201 {
			body = "invalid"
			status = 200
		}
		return &http.Response{Request: r, StatusCode: status, Body: io.NopCloser(strings.NewReader(body))}, nil
	})
	for _, s := range []string{"unsplash", "pixabay"} {
		v, e := Query(s, "red", 1, dir, "fixture")
		if e != nil || len(v) != 1 || v[0].Author != "fixture" || !Allowed(v[0].URL) {
			t.Fatal(e)
		}
	}
	// 验证分页元数据解析及总页数上限封顶（100 页）
	unsplashPage, e := QueryPage("unsplash", "movie", 1, dir, "fixture")
	if e != nil || unsplashPage.Page != 1 || unsplashPage.PageSize != 15 || unsplashPage.Total != 3000 || unsplashPage.TotalPages != 100 {
		t.Fatalf("unsplash page mismatch: %+v err=%v", unsplashPage, e)
	}
	pixabayPage, e := QueryPage("pixabay", "wallpaper", 1, dir, "fixture")
	if e != nil || pixabayPage.Page != 1 || pixabayPage.PageSize != 15 || pixabayPage.Total != 42 || pixabayPage.TotalPages != 3 {
		t.Fatalf("pixabay page mismatch: %+v err=%v", pixabayPage, e)
	}
	bingPage, e := QueryPage("bing", "", 1, dir, "")
	if e != nil || bingPage.Page != 1 || bingPage.PageSize != 15 || bingPage.Total != 1 || bingPage.TotalPages != 1 {
		t.Fatalf("bing page mismatch: %+v err=%v", bingPage, e)
	}
	files, _ := os.ReadDir(dir)
	p := dir + "/" + files[0].Name()
	stamp := time.Now().Add(-time.Hour)
	os.Chtimes(p, stamp, stamp)
	Query("pixabay", "red", 1, dir, "fixture")
	st, _ := os.Stat(p)
	if count != 2 || time.Since(st.ModTime()) < time.Minute {
		t.Errorf("cache hit mismatch count=%d", count)
	}
	for _, status = range []int{429, 403, 0, -1, 201} {
		if _, e := Query("unsplash", "x", 1, dir, "fixture"); e == nil || strings.Contains(e.Error(), "fixture") {
			t.Fatal(status)
		}
	}
	if _, e := Request(context.Background(), "http://invalid", 0, "", ""); e == nil {
		t.Fatal("host")
	}
	if _, e := Query("invalid", "", 1, dir, "fixture"); e == nil {
		t.Fatal("provider")
	}
	if _, e := Query("bing", "", 0, dir, "fixture"); e == nil {
		t.Fatal("page")
	}
}

// TASK-023 历史索引与官方结果重叠时保留官方条目。
func TestBingArchive(t *testing.T) {
	old := http.DefaultTransport
	defer func() { http.DefaultTransport = old }()
	for _, tc := range []struct {
		name            string
		recent, history int
		want            string
	}{
		{"both", 200, 200, "BoholHills,KunmingSolstice,Old"},
		{"recent", 200, 429, "BoholHills,KunmingSolstice"},
		{"history", 429, 200, "KunmingSolstice,Old"},
		{"neither", 429, 429, ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			http.DefaultTransport = transport(func(r *http.Request) (*http.Response, error) {
				q := r.URL.Query()
				if r.URL.Host == "www.bing.com" && (q.Get("n") != "8" || q.Get("mkt") != "zh-CN") {
					return nil, errors.New("unexpected query")
				}
				status := tc.recent
				body := `{"images":[{"urlbase":"/th?id=OHR.BoholHills_ZH-CN4967737103","title":"BoholHills"},{"urlbase":"/th?id=OHR.KunmingSolstice_ZH-CN2654615633","title":"KunmingSolstice"}]}`
				if r.URL.Host == "bing.npanuhin.me" {
					status = tc.history
					body = `[{"bing_url":"https://bing.com/th?id=OHR.FirefliesJapan_ZH-CN0071253415_UHD.jpg","title":"Old"},{"bing_url":"https://bing.com/th?id=OHR.KunmingSolstice_ZH-CN2654615633_UHD.jpg","title":"KunmingSolstice"},{"bing_url":"https://evil.example/th?id=OHR.Test_UHD.jpg"}]`
				}
				return &http.Response{Request: r, StatusCode: status, Body: io.NopCloser(strings.NewReader(body))}, nil
			})
			page, err := QueryPage("bing", "", 1, t.TempDir(), "")
			if tc.want == "" {
				if err == nil || err.Error() != "RATE_LIMITED" {
					t.Fatalf("unexpected error: %v", err)
				}
				return
			}
			var titles []string
			for _, v := range page.Items {
				if !Allowed(v.URL) || v.Page != "" {
					t.Fatalf("unsafe result: %+v", v)
				}
				titles = append(titles, v.Title)
			}
			if err != nil || strings.Join(titles, ",") != tc.want || page.Total != len(titles) || page.TotalPages != 1 {
				t.Fatalf("titles=%v total=%d err=%v", titles, page.Total, err)
			}
		})
	}
}

// 验证缓存命中、过期后断网回退，以及空目录连通性测试不访问第三方。
func TestBingHistoryCache(t *testing.T) {
	old := http.DefaultTransport
	defer func() { http.DefaultTransport = old }()
	dir := t.TempDir()
	calls := 0
	http.DefaultTransport = transport(func(r *http.Request) (*http.Response, error) {
		if r.URL.String() != config.BingHistoryURL {
			return nil, errors.New("offline")
		}
		calls++
		if calls > 1 {
			return nil, errors.New("offline")
		}
		body := `[{"bing_url":"https://bing.com/th?id=OHR.FirefliesJapan_ZH-CN0071253415_UHD.jpg","caption":"流光之诗","title":"小溪上方的萤火虫，冈山县，日本","copyright":"© tdub303/Getty Images"}]`
		return &http.Response{Request: r, StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
	})
	for _, want := range []int{1, 1, 2} {
		if want == 2 {
			path := filepath.Join(dir, config.BingHistoryCache)
			stamp := time.Now().Add(-25 * time.Hour)
			if err := os.Chtimes(path, stamp, stamp); err != nil {
				t.Fatal(err)
			}
		}
		items, err := Query("bing", "", 1, dir, "")
		if err != nil || calls != want || len(items) != 1 || items[0].Title != "流光之诗" || !strings.Contains(items[0].Author, "tdub303") {
			t.Fatalf("calls=%d items=%v err=%v", calls, items, err)
		}
	}
	if _, err := Query("bing", "", 1, "", ""); err == nil || calls != 2 {
		t.Fatalf("calls=%d err=%v", calls, err)
	}
}

func TestBingInvalidFeeds(t *testing.T) {
	old := http.DefaultTransport
	defer func() { http.DefaultTransport = old }()
	http.DefaultTransport = transport(func(r *http.Request) (*http.Response, error) {
		body := "{}"
		if r.URL.String() == config.BingHistoryURL {
			body = `[{"bing_url":"https://evil.example/th?id=OHR.Test_UHD.jpg"}]`
		}
		return &http.Response{Request: r, StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
	})
	if _, err := Query("bing", "", 1, t.TempDir(), ""); err == nil || err.Error() != "NETWORK_ERROR: invalid response" {
		t.Fatalf("unexpected error: %v", err)
	}
}
