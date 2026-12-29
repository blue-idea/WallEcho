package gallery

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
	"wallpaper/config"
)

type Result struct {
	ID, Source, Title, Author, Thumb, Page, URL, Track string
	Width, Height                                      int
	Sizes                                              []Size
}

// PageResult 描述单页在线查询结果及分页元数据。
type PageResult struct {
	Items      []Result
	Page       int
	PageSize   int
	Total      int
	TotalPages int
}

func Allowed(s string) bool {
	u, e := url.Parse(s)
	if e != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return false
	}
	switch u.Hostname() {
	case "www.bing.com", "bing.com", "www.bing.com.cn", "cn.bing.com", "images.unsplash.com", "plus.unsplash.com", "api.unsplash.com", "pixabay.com", "cdn.pixabay.com":
		return true
	}
	return false
}
func Request(ctx context.Context, s string, offset int64, tag, unsplashKey string) (*http.Response, error) {
	if !Allowed(s) {
		return nil, fmt.Errorf("INVALID_INPUT")
	}
	r, e := http.NewRequestWithContext(ctx, "GET", s, nil)
	if e != nil {
		return nil, fmt.Errorf("INVALID_INPUT")
	}
	if r.URL.Hostname() == "api.unsplash.com" && unsplashKey != "" {
		r.Header.Set("Authorization", "Client-ID "+unsplashKey)
	}
	if offset > 0 {
		r.Header.Set("Range", fmt.Sprintf("bytes=%d-", offset))
		if tag != "" {
			r.Header.Set("If-Range", tag)
		}
	}
	c := http.Client{Timeout: 2 * time.Minute, CheckRedirect: func(r *http.Request, via []*http.Request) error {
		// 附带凭据的请求不跟随跨站跳转。
		if len(via) > 0 && via[0].URL.Hostname() != r.URL.Hostname() && (via[0].Header.Get("Authorization") != "" || via[0].URL.Query().Has("key")) {
			return http.ErrUseLastResponse
		}
		if !Allowed(r.URL.String()) || len(via) > 4 {
			return http.ErrUseLastResponse
		}
		return nil
	}}
	resp, e := c.Do(r)
	if e != nil {
		if errors.Is(e, context.DeadlineExceeded) {
			return nil, fmt.Errorf("TIMEOUT")
		}
		return nil, fmt.Errorf("NETWORK_ERROR")
	}
	if resp.StatusCode != 200 && resp.StatusCode != 206 {
		resp.Body.Close()
		if resp.StatusCode == 429 || resp.StatusCode == 403 && resp.Header.Get("X-Ratelimit-Remaining") == "0" {
			return nil, fmt.Errorf("RATE_LIMITED")
		}
		if (r.Header.Get("Authorization") != "" || r.URL.Query().Has("key")) && (resp.StatusCode == 401 || resp.StatusCode == 403 || resp.StatusCode == 400 && r.URL.Hostname() == "pixabay.com") {
			return nil, fmt.Errorf("INVALID_KEY")
		}
		return nil, fmt.Errorf("NETWORK_ERROR: HTTP %d", resp.StatusCode)
	}
	return resp, nil
}

// Query 保留原有切片返回契约，内部复用 QueryPage。
func Query(source, q string, page int, dir, key string) ([]Result, error) {
	res, e := QueryPage(source, q, page, dir, key)
	if e != nil {
		return nil, e
	}
	return res.Items, nil
}

// QueryPage 按每页 config.SourceSearchPageSize 条查询在线图库并返回分页元数据。
// 空目录用于主动测试，不读取或写入搜索缓存。
func QueryPage(source, q string, page int, dir, key string) (PageResult, error) {
	if page < 1 || page > config.SourceSearchMaxPage || len(q) > 200 {
		return PageResult{}, fmt.Errorf("INVALID_INPUT")
	}
	if strings.TrimSpace(q) == "" {
		q = "landscape"
	}
	q = url.QueryEscape(q)
	pageSize := config.SourceSearchPageSize
	var addr, cache string
	switch source {
	case "bing":
		return queryBing(dir)
	case "unsplash":
		if key == "" {
			return PageResult{}, fmt.Errorf("MISSING_KEY")
		}
		addr = fmt.Sprintf("https://api.unsplash.com/search/photos?query=%s&page=%d&per_page=%d&orientation=landscape", q, page, pageSize)
	case "pixabay":
		if key == "" {
			return PageResult{}, fmt.Errorf("MISSING_KEY")
		}
		addr = fmt.Sprintf("https://pixabay.com/api/?q=%s&page=%d&per_page=%d&image_type=photo&key=%s", q, page, pageSize, url.QueryEscape(key))
		if dir != "" {
			cache = filepath.Join(dir, fmt.Sprintf("%x.json", sha256.Sum256([]byte(addr))))
		}
	default:
		return PageResult{}, fmt.Errorf("INVALID_INPUT")
	}
	var b []byte
	if st, e := os.Stat(cache); e == nil && time.Since(st.ModTime()) < 24*time.Hour {
		b, _ = os.ReadFile(cache)
	}
	cacheHit := len(b) > 0
	if !cacheHit {
		ctx, cancel := context.WithTimeout(context.Background(), config.GalleryQueryTimeoutSeconds*time.Second)
		defer cancel()
		var auth string
		if source == "unsplash" {
			auth = key
		}
		r, e := Request(ctx, addr, 0, "", auth)
		if e != nil {
			return PageResult{}, e
		}
		defer r.Body.Close()
		b, e = io.ReadAll(io.LimitReader(r.Body, config.GalleryResponseLimit))
		if e != nil {
			return PageResult{}, fmt.Errorf("NETWORK_ERROR")
		}
	}
	var data struct {
		Total      int
		TotalHits  int `json:"totalHits"`
		TotalPages int `json:"total_pages"`
		Hits       []struct {
			ID, WebformatWidth, WebformatHeight              int
			ImageWidth, ImageHeight                          int
			FullHDURL, ImageURL                              string
			User, Tags, WebformatURL, LargeImageURL, PageURL string
		}
		Results []struct {
			ID            string
			Width, Height int
			Description   string `json:"alt_description"`
			User          struct{ Name string }
			Urls          struct{ Small, Full string }
			Links         struct {
				Html  string
				Track string `json:"download_location"`
			}
		}
	}
	if json.Unmarshal(b, &data) != nil || source == "pixabay" && data.Hits == nil || source == "unsplash" && data.Results == nil {
		return PageResult{}, fmt.Errorf("NETWORK_ERROR: invalid response")
	}
	if cache != "" && !cacheHit {
		os.WriteFile(cache, b, 0600)
	}
	out := []Result{}
	for _, v := range data.Hits {
		r := Result{ID: fmt.Sprintf("pixabay-%d", v.ID), Source: source, Title: v.Tags, Author: v.User, Thumb: v.WebformatURL, Page: v.PageURL, URL: v.LargeImageURL, Width: v.WebformatWidth, Height: v.WebformatHeight}
		r.addSize(v.ImageURL, v.ImageWidth, v.ImageHeight)
		for _, item := range []struct {
			link  string
			limit int
		}{{v.FullHDURL, config.PixabayFullHD}, {v.LargeImageURL, config.PixabayLarge}} {
			w, h := fitLongEdge(v.ImageWidth, v.ImageHeight, item.limit)
			r.addSize(item.link, w, h)
		}
		if len(r.Sizes) > 0 {
			r.addSize(v.WebformatURL, v.WebformatWidth, v.WebformatHeight)
		}
		out = append(out, r)
	}
	for _, v := range data.Results {
		r := Result{ID: "unsplash-" + v.ID, Source: source, Title: v.Description, Author: v.User.Name, Thumb: v.Urls.Small, Page: v.Links.Html + "?utm_source=wallpaper&utm_medium=referral", URL: v.Urls.Full, Track: v.Links.Track, Width: v.Width, Height: v.Height}
		r.unsplashSizes()
		out = append(out, r)
	}
	res := PageResult{Items: out, Page: page, PageSize: pageSize}
	switch source {
	case "unsplash":
		res.Total = data.Total
		res.TotalPages = data.TotalPages
		if res.TotalPages == 0 && res.Total > 0 {
			res.TotalPages = (res.Total + pageSize - 1) / pageSize
		}
	case "pixabay":
		res.Total = data.TotalHits
		if res.Total == 0 {
			res.Total = len(out)
		}
		if res.Total > 0 {
			res.TotalPages = (res.Total + pageSize - 1) / pageSize
		}
	}
	if res.TotalPages > config.SourceSearchMaxPage {
		res.TotalPages = config.SourceSearchMaxPage
	}
	return res, nil
}
