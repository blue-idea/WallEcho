package main

import "wallpaper/internal/gallery"

// SearchResult 描述返回给前端的在线图库分页结果。
type SearchResult struct {
	Items      []Picture `json:"items"`
	Page       int       `json:"page"`
	PageSize   int       `json:"pageSize"`
	Total      int       `json:"total"`
	TotalPages int       `json:"totalPages"`
}

// Search 保持向后兼容，内部复用 SearchPage。
func (a *App) Search(source, q string, page int) ([]Picture, error) {
	res, e := a.SearchPage(source, q, page)
	if e != nil {
		return nil, e
	}
	return res.Items, nil
}

// SearchPage 分页查询在线图库并登记可信远程图片。
func (a *App) SearchPage(source, q string, page int) (SearchResult, error) {
	key, e := a.sourceKey(source)
	if e != nil {
		return SearchResult{}, e
	}
	res, e := gallery.QueryPage(source, q, page, a.dir, key)
	if e != nil {
		return SearchResult{}, e
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.remote == nil {
		a.remote = make(map[string]gallery.Result)
	}
	out := []Picture{}
	for _, r := range res.Items {
		if !gallery.Allowed(r.URL) || !gallery.Allowed(r.Thumb) {
			continue
		}
		a.registerRemote(r)
		out = append(out, remotePicture(r))
	}
	return SearchResult{
		Items:      out,
		Page:       res.Page,
		PageSize:   res.PageSize,
		Total:      res.Total,
		TotalPages: res.TotalPages,
	}, nil
}

// 每个尺寸沿用独立的下载、暂停和分配流程，默认版本兼容原图片标识。
func (a *App) registerRemote(r gallery.Result) {
	a.remote[r.ID] = r
	for i, opt := range r.Resolutions() {
		if i == 0 || !gallery.Allowed(r.Sizes[i].URL) {
			continue
		}
		v := r
		v.ID, v.URL, v.Width, v.Height, v.Sizes = opt.ID, r.Sizes[i].URL, opt.Width, opt.Height, r.Sizes[i:i+1]
		a.remote[v.ID] = v
	}
}
func remotePicture(r gallery.Result) Picture {
	return Picture{r.ID, r.Source, r.Title, r.Author, r.Thumb, r.Page, r.Width, r.Height, true, r.Resolutions()}
}
