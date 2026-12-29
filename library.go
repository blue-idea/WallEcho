package main

import (
	"encoding/hex"
	"fmt"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	"maps"
	"os"
	"path/filepath"
	goruntime "runtime"
	"slices"
	"strconv"
	"strings"
	"time"
	"wallpaper/config"
	"wallpaper/internal/gallery"
	"wallpaper/internal/wallpaper"
)

var buildDate = func() string {
	if path, e := os.Executable(); e == nil {
		if info, e := os.Stat(path); e == nil {
			return info.ModTime().Format("2006-01-02")
		}
	}
	return ""
}()

type Usage struct {
	ScreenId    string `json:"screenId"`
	WallpaperId string `json:"wallpaperId"`
	UsedAt      string `json:"usedAt"`
}
type Library struct {
	Favorites   []string `json:"favorites"`
	Recent      []Usage  `json:"recent"`
	LocalDir    string   `json:"localDir"`
	WindowStyle string   `json:"windowStyle"`
	Interval    int      `json:"interval"`
}
type LibraryView struct {
	Version string `json:"version"`
	Build   string `json:"build"`
	Library
	Catalog     []Picture         `json:"catalog"`
	Sizes       map[string]int64  `json:"sizes"`
	NextRuns    map[string]string `json:"nextRuns"`
	LocalDirIds []string          `json:"localDirIds"`
}

func (a *App) libraryView() LibraryView {
	l := a.state.Library
	if l.WindowStyle != "win" {
		l.WindowStyle = "mac"
	}
	if l.Interval < 5 || l.Interval > 720 {
		l.Interval = 60
	}
	if l.Favorites == nil {
		l.Favorites = []string{}
	}
	if l.Recent == nil {
		l.Recent = []Usage{}
	}
	v := LibraryView{config.Version, buildDate, l, []Picture{}, map[string]int64{}, map[string]string{}, []string{}}
	for id, alarm := range a.alarms {
		v.NextRuns[id] = alarm.next.UTC().Format(time.RFC3339)
	}
	for id, r := range a.remote {
		if slices.Contains(l.Favorites, id) || slices.ContainsFunc(a.downloads, func(d Download) bool { return d.WallpaperId == id && d.Status != "canceled" && d.Status != "done" }) {
			v.Catalog = append(v.Catalog, remotePicture(r))
		}
	}
	return v
}

// 与成功应用的记录一起提交，失败时不污染历史。
func (l *Library) record(changes []Assignment) {
	now := time.Now().UTC().Format(time.RFC3339Nano)
	recent := slices.Clone(l.Recent)
	for _, u := range changes {
		recent = slices.DeleteFunc(recent, func(x Usage) bool { return x.ScreenId == u.ScreenId && x.WallpaperId == u.WallpaperId })
		recent = append([]Usage{{u.ScreenId, u.WallpaperId, now}}, recent...)
	}
	l.Recent = recent[:min(len(recent), 40)]
}
func (a *App) ToggleFavorite(id string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	s := a.state
	s.SavedRemote = maps.Clone(s.SavedRemote)
	if s.SavedRemote == nil {
		s.SavedRemote = map[string]gallery.Result{}
	}
	ids := s.Library.Favorites
	if i := slices.Index(ids, id); i >= 0 {
		s.Library.Favorites = slices.Delete(slices.Clone(ids), i, i+1)
		delete(s.SavedRemote, id)
	} else {
		if r, ok := a.remote[id]; ok {
			s.SavedRemote[id] = r
		} else if !slices.ContainsFunc(s.Assets, func(x Asset) bool { return x.Picture.ID == id }) {
			return fmt.Errorf("INVALID_INPUT")
		}
		s.Library.Favorites = append([]string{id}, ids...)
	}
	return a.save(s)
}
func (a *App) SetPreference(key, value string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	s := a.state
	switch key {
	case "interval":
		n, e := strconv.Atoi(value)
		if e != nil || n < 5 || n > 720 {
			return fmt.Errorf("INVALID_INPUT")
		}
		s.Library.Interval = n
	case "windowStyle":
		if value != "mac" && value != "win" {
			return fmt.Errorf("INVALID_INPUT")
		}
		s.Library.WindowStyle = value
	default:
		return fmt.Errorf("INVALID_INPUT")
	}
	return a.save(s)
}
func (a *App) ChooseFolder() (*string, error) {
	p, e := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{Title: "Choose folder"})
	if e != nil || p == "" {
		return nil, e
	}
	return &p, nil
}
func (a *App) scanBound() {
	a.mu.Lock()
	dir := a.state.Library.LocalDir
	a.mu.Unlock()
	if dir != "" && a.setFolder("local", dir, true) == nil {
		a.changed()
	}
}

func (a *App) SetFolder(kind, path string) error {
	return a.setFolder(kind, path, false)
}
func (a *App) setFolder(kind, path string, rescan bool) error {
	if kind != "local" && kind != "download" {
		return fmt.Errorf("INVALID_INPUT")
	}
	if path != "" || kind == "download" {
		if strings.HasPrefix(path, "~/") || strings.HasPrefix(path, `~\`) {
			home, err := os.UserHomeDir()
			if err != nil {
				return fmt.Errorf("IO_ERROR")
			}
			path = filepath.Join(home, path[2:])
		}
		if !filepath.IsAbs(path) || strings.HasPrefix(path, `\\`) || strings.HasPrefix(path, "//") {
			return fmt.Errorf("INVALID_INPUT")
		}
		path = filepath.Clean(path)
	}
	var additions []Asset
	if kind == "download" {
		f, e := os.CreateTemp(path, ".test-*")
		if e != nil {
			return fmt.Errorf("IO_ERROR")
		}
		f.Close()
		os.Remove(f.Name())
	} else if path != "" {
		a.mu.Lock()
		known := assetPaths(a.state.Assets)
		a.mu.Unlock()
		// 解码在锁外执行，最多扫描指定层级，跳过符号链接目录和不支持的文件。
		var err error
		additions, err = scanFolderImages(path, config.LocalDirMaxDepth, known)
		if err != nil {
			return err
		}
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	s := a.state
	if kind == "download" {
		s.DownloadDir = path
	} else {
		// 启动时的慢扫描不能覆盖用户新绑定的目录。
		if rescan && (s.Library.LocalDir != path || len(additions) == 0) {
			return nil
		}
		s.Library.LocalDir = path
		known := assetPaths(s.Assets)
		s.Assets = slices.Clone(s.Assets)
		for _, x := range additions {
			if !known[normalizePath(x.Path)] {
				s.Assets = append(s.Assets, x)
			}
		}
	}
	return a.save(s)
}

func normalizePath(p string) string {
	clean := filepath.Clean(p)
	if goruntime.GOOS == "windows" {
		return strings.ToLower(clean)
	}
	return clean
}

// 判断目标文件是否位于指定根目录内且层级不超过 maxDepth（根目录内文件为 1 级）。
func inFolderWithinDepth(root, target string, maxDepth int) bool {
	if root == "" || target == "" || maxDepth < 1 {
		return false
	}
	rel, err := filepath.Rel(normalizePath(root), normalizePath(target))
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) || filepath.IsAbs(rel) {
		return false
	}
	return len(strings.Split(rel, string(filepath.Separator))) <= maxDepth
}

// 递归扫描指定目录内最多 maxDepth 层的 JPG/PNG 图片；根目录不可读时返回 FILE_UNAVAILABLE，子目录不可读时跳过。
func scanFolderImages(root string, maxDepth int, known map[string]bool) ([]Asset, error) {
	var additions []Asset
	var walk func(dir string, depth int) error
	walk = func(dir string, depth int) error {
		entries, err := os.ReadDir(dir)
		if err != nil {
			if depth == 1 {
				return fmt.Errorf("FILE_UNAVAILABLE")
			}
			return nil
		}
		for _, entry := range entries {
			p := filepath.Join(dir, entry.Name())
			// os.ReadDir 对目录符号链接返回 IsDir() == false，天然避免循环。
			if entry.IsDir() {
				if depth < maxDepth {
					_ = walk(p, depth+1)
				}
				continue
			}
			norm := normalizePath(p)
			if !entry.Type().IsRegular() || known[norm] {
				continue
			}
			switch strings.ToLower(filepath.Ext(p)) {
			case ".png", ".jpg", ".jpeg":
			default:
				continue
			}
			w, h, readErr := wallpaper.ReadConfig(p)
			if readErr != nil {
				continue
			}
			known[norm] = true
			additions = append(additions, Asset{describeScannedImage(p, w, h), p})
		}
		return nil
	}
	if err := walk(root, 1); err != nil {
		return nil, err
	}
	return additions, nil
}

// 构造目录扫描得到的轻量图片元数据，缩略图改为通过 /__thumb/{id} 按需加载。
func describeScannedImage(path string, width, height int) Picture {
	id := uid()
	return Picture{
		ID:        id,
		Title:     filepath.Base(path),
		Source:    "local",
		ThumbUrl:  thumbRoute(id),
		Width:     width,
		Height:    height,
		Available: true,
	}
}

func assetPaths(assets []Asset) map[string]bool {
	m := map[string]bool{}
	for _, x := range assets {
		m[normalizePath(x.Path)] = true
	}
	return m
}
func (a *App) OpenDownloadDir() error {
	a.mu.Lock()
	p := a.state.DownloadDir
	a.mu.Unlock()
	if os.MkdirAll(p, 0700) != nil {
		return fmt.Errorf("IO_ERROR")
	}
	return openPath(p,false)
}
func (a *App) ForgetDownload(id string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	i := slices.IndexFunc(a.downloads, func(d Download) bool { return d.ID == id && d.Status == "done" })
	if i < 0 {
		return fmt.Errorf("INVALID_INPUT")
	}
	s := a.state
	s.Completed = slices.DeleteFunc(slices.Clone(s.Completed), func(d Download) bool { return d.ID == id })
	if e := a.save(s); e != nil {
		return e
	}
	// 不移动活动任务所持有的数组下标。
	a.downloads[i].Status = "canceled"
	return nil
}

// 早期版本只保存了资源。仅识别应用生成的下载文件，空数组表示用户已清空记录。
func previousDownloads(assets []Asset) []Download {
	out := []Download{}
	for _, x := range assets {
		if x.Picture.Source == "local" {
			continue
		}
		name := filepath.Base(x.Path)
		id := strings.TrimSuffix(strings.TrimPrefix(name, "Wallpaper-"), ".jpg")
		if _, e := hex.DecodeString(id); e != nil || len(id) != 32 || name != "Wallpaper-"+id+".jpg" {
			continue
		}
		if info, e := os.Stat(x.Path); e == nil && info.Mode().IsRegular() {
			out = append(out, Download{ID: id, WallpaperId: x.Picture.ID, Path: x.Path, Status: "done", ReceivedBytes: info.Size(), TotalBytes: info.Size(), CreatedAt: info.ModTime().UTC().Format(time.RFC3339Nano)})
		}
	}
	return out
}
