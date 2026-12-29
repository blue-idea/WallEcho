package gallery

import (
	"fmt"
	"math"
	"net/url"
	"strconv"
	"wallpaper/config"
)

// 下载链接只在后端保存，前端只能选择已登记的尺寸标识。
type Size struct {
	URL           string
	Width, Height int
}

type Resolution struct {
	ID     string `json:"id"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
	Label  string `json:"label"`
}

func fitLongEdge(w, h, limit int) (int, int) {
	if max(w, h) <= limit {
		return w, h
	}
	factor := float64(limit) / float64(max(w, h))
	return int(math.Round(float64(w) * factor)), int(math.Round(float64(h) * factor))
}

// 来源按从大到小的顺序提供版本。原图不足某一档时不重复列出。
func (r *Result) addSize(link string, w, h int) {
	if !Allowed(link) || w < 1 || h < 1 || w > config.MaxPixels/h {
		return
	}
	for _, s := range r.Sizes {
		if s.Width == w && s.Height == h {
			return
		}
	}
	if len(r.Sizes) == 0 {
		r.URL, r.Width, r.Height = link, w, h
	}
	r.Sizes = append(r.Sizes, Size{link, w, h})
}

func (r *Result) unsplashSizes() {
	u, err := url.Parse(r.URL)
	if err != nil || !Allowed(r.URL) {
		return
	}
	width, height := r.Width, r.Height
	r.addSize(r.URL, width, height)
	for _, limit := range config.UnsplashWidths {
		if limit >= max(width, height) {
			continue
		}
		w, h := fitLongEdge(width, height, limit)
		// 保留 ixid 和来源跟踪参数，限制长边并禁止裁剪。
		q := u.Query()
		q.Set("fit", "max")
		q.Set("w", strconv.Itoa(w))
		q.Set("fm", "jpg")
		q.Del("h")
		q.Del("dpr")
		u.RawQuery = q.Encode()
		r.addSize(u.String(), w, h)
	}
}

func (r Result) Resolutions() []Resolution {
	var options []Resolution
	for i, s := range r.Sizes {
		id := r.ID
		if i > 0 {
			id += fmt.Sprintf("@%dx%d", s.Width, s.Height)
		}
		long := float64(max(s.Width, s.Height))
		best := config.ResolutionTiers[0]
		for _, tier := range config.ResolutionTiers[1:] {
			if math.Abs(long-float64(tier.Pixels)) < math.Abs(long-float64(best.Pixels)) {
				best = tier
			}
		}
		options = append(options, Resolution{id, s.Width, s.Height, best.Label})
	}
	return options
}
