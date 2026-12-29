package gallery

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
	"wallpaper/config"
)

type bingImage struct{ Urlbase, Title, Copyright, Copyrightlink string }

var bingBase = regexp.MustCompile(`^/th\?id=OHR\.[A-Za-z0-9_-]+$`)

func queryBing(dir string) (PageResult, error) {
	ctx, cancel := context.WithTimeout(context.Background(), config.GalleryQueryTimeoutSeconds*time.Second)
	defer cancel()
	// 空目录为来源连通性测试，只检查官方接口。
	history := make(chan []bingImage, 1)
	if dir != "" {
		go func() { history <- bingHistory(ctx, dir) }()
	}
	var daily struct{ Images []bingImage }
	resp, err := Request(ctx, config.BingDailyURL, 0, "", "")
	if err == nil {
		defer resp.Body.Close()
		if json.NewDecoder(io.LimitReader(resp.Body, config.GalleryResponseLimit)).Decode(&daily) != nil || daily.Images == nil {
			err = fmt.Errorf("NETWORK_ERROR: invalid response")
			daily.Images = nil
		}
	}
	images := daily.Images
	if dir != "" {
		images = append(images, (<-history)...)
	}
	out := []Result{}
	seen := map[string]bool{}
	for _, v := range images {
		if !bingBase.MatchString(v.Urlbase) || seen[v.Urlbase] {
			continue
		}
		seen[v.Urlbase] = true
		base := "https://www.bing.com" + v.Urlbase
		r := Result{ID: fmt.Sprintf("bing-%x", sha256.Sum256([]byte(base))), Source: "bing", Title: v.Title, Author: v.Copyright, Thumb: base + "_400x240.jpg", Page: v.Copyrightlink}
		for i, size := range config.BingSizes {
			suffix := fmt.Sprintf("%dx%d", size[0], size[1])
			if i == 0 {
				suffix = "UHD"
			}
			r.addSize(base+"_"+suffix+".jpg", size[0], size[1])
		}
		out = append(out, r)
		if len(out) == config.BingFeedLimit {
			break
		}
	}

	if len(out) == 0 && err != nil {
		return PageResult{}, err
	}
	return PageResult{Items: out, Page: 1, PageSize: config.SourceSearchPageSize, Total: len(out), TotalPages: 1}, nil
}

// 只允许固定索引请求访问第三方，不扩大图片下载白名单，也不跟随重定向。
func bingHistory(ctx context.Context, dir string) []bingImage {
	path := filepath.Join(dir, config.BingHistoryCache)
	var cached []bingImage
	if b, err := os.ReadFile(path); err == nil && json.Unmarshal(b, &cached) == nil && len(cached) > 0 {
		if st, err := os.Stat(path); err == nil && time.Since(st.ModTime()) < config.BingHistoryCacheHours*time.Hour {
			return cached
		}
	}
	client := http.Client{
		Timeout:       config.BingHistoryTimeoutSeconds * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, config.BingHistoryURL, nil)
	if err != nil {
		return cached
	}
	resp, err := client.Do(req)
	if err != nil {
		return cached
	}
	defer resp.Body.Close()
	var archive []struct {
		BingURL                   string `json:"bing_url"`
		Title, Caption, Copyright string
	}
	if resp.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(resp.Body, config.GalleryResponseLimit)).Decode(&archive) != nil {
		return cached
	}
	// 归档按日期升序，逆序提取 Bing 图片标识，不直接使用第三方链接。
	rows := make([]bingImage, 0, config.BingFeedLimit)
	for i := len(archive) - 1; i >= 0 && len(rows) < config.BingFeedLimit; i-- {
		v := archive[i]
		raw, ok := strings.CutPrefix(v.BingURL, "https://bing.com")
		base, uhd := strings.CutSuffix(raw, "_UHD.jpg")
		if !ok || !uhd || !bingBase.MatchString(base) {
			continue
		}
		title, author := v.Caption, v.Copyright
		if title == "" {
			title = v.Title
		} else if v.Title != "" {
			author = v.Title + " (" + author + ")"
		}
		rows = append(rows, bingImage{Urlbase: base, Title: title, Copyright: author})
	}
	if len(rows) == 0 {
		return cached
	}
	if b, err := json.Marshal(rows); err == nil {
		_ = os.WriteFile(path, b, 0600)
	}
	return rows
}
