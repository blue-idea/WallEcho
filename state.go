package main

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	"image"
	"image/jpeg"
	"image/png"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"wallpaper/config"
	"wallpaper/internal/desktop"
	"wallpaper/internal/gallery"
	"wallpaper/internal/wallpaper"
)

type Assignment struct {
	ScreenId    string `json:"screenId"`
	WallpaperId string `json:"wallpaperId"`
	FillMode    string `json:"fillMode"`
}
type Picture struct {
	ID          string               `json:"id"`
	Source      string               `json:"source"`
	Title       string               `json:"title"`
	Author      string               `json:"author"`
	ThumbUrl    string               `json:"thumbUrl"`
	PageUrl     string               `json:"pageUrl"`
	Width       int                  `json:"width"`
	Height      int                  `json:"height"`
	Available   bool                 `json:"available"`
	Resolutions []gallery.Resolution `json:"resolutions,omitempty"`
}
type Asset struct {
	Picture Picture `json:"picture"`
	Path    string  `json:"path"`
}
type Plan struct {
	ID              string   `json:"id"`
	IntervalMinutes int      `json:"intervalMinutes"`
	Sources         []string `json:"sources"`
	ScreenIds       []string `json:"screenIds"`
	Enabled         bool     `json:"enabled"`
	LastRunAt       string   `json:"lastRunAt"`
	LastError       string   `json:"lastError"`
}
type Download struct {
	Path          string `json:"path"`
	CreatedAt     string `json:"createdAt"`
	ID            string `json:"id"`
	WallpaperId   string `json:"wallpaperId"`
	Status        string `json:"status"`
	ReceivedBytes int64  `json:"receivedBytes"`
	TotalBytes    int64  `json:"totalBytes"`
	Error         string `json:"error"`
}
type State struct {
	Library      Library                   `json:"library"`
	SavedRemote  map[string]gallery.Result `json:"savedRemote,omitempty"`
	Completed    []Download                `json:"completed"`
	Version      int                       `json:"version"`
	Assets       []Asset                   `json:"assets"`
	Applied      []Assignment              `json:"applied"`
	Plans        []Plan                    `json:"plans"`
	DownloadDir  string                    `json:"downloadDir"`
	ActiveFile   string                    `json:"activeFile"`
	SpanBase     string                    `json:"spanBase,omitempty"`
	PreviousFile string                    `json:"previousFile,omitempty"`
	ScreenFiles  map[string]string         `json:"screenFiles,omitempty"`
}
type Snapshot struct {
	Library     LibraryView       `json:"library"`
	Screens     []desktop.Display `json:"screens"`
	Pictures    []Picture         `json:"pictures"`
	Applied     []Assignment      `json:"applied"`
	Plans       []Plan            `json:"plans"`
	DownloadDir string            `json:"downloadDir"`
	Downloads   []Download        `json:"downloads"`
}
type App struct {
	preview         *previewCache
	trayReady, quit atomic.Bool
	alarms          map[string]alarm
	jobs            map[string]*job
	remote          map[string]gallery.Result
	ctx             context.Context
	mu              sync.Mutex
	thumbMu         sync.Mutex
	thumbSem        chan struct{}
	thumbFlight     map[string]*thumbCall
	busy            atomic.Bool
	dir             string
	state           State
	initErr         error
	screens         func() ([]desktop.Display, error)
	set             func([]desktop.Display, desktop.Prepare, func() error) error
	downloads       []Download
}

func uid() string { var b [16]byte; rand.Read(b[:]); return fmt.Sprintf("%x", b) }
func newApp(dir string) *App {
	home, _ := os.UserHomeDir()
	a := &App{dir: dir, screens: desktop.Screens, set: desktop.Set, downloads: []Download{}, state: State{Version: 1, Assets: []Asset{}, Applied: []Assignment{}, Plans: []Plan{}, DownloadDir: filepath.Join(home, "Pictures", config.DataDirectory)}}
	if os.MkdirAll(dir, 0700) != nil {
		a.initErr = fmt.Errorf("IO_ERROR")
		return a
	}
	b, e := os.ReadFile(a.path())
	if !os.IsNotExist(e) {
		var disk State
		if e != nil || json.Unmarshal(b, &disk) != nil || disk.Version != 1 || disk.Plans == nil || disk.Assets == nil || disk.Applied == nil || !filepath.IsAbs(disk.DownloadDir) {
			a.initErr = fmt.Errorf("CONFIG_ERROR")
		} else {
			if disk.Completed == nil {
				disk.Completed = previousDownloads(disk.Assets)
			}
			a.state = disk
			a.downloads = slices.Clone(disk.Completed)
			a.remote = map[string]gallery.Result{}
			for id, r := range disk.SavedRemote {
				if gallery.Allowed(r.URL) && gallery.Allowed(r.Thumb) {
					if id == r.ID {
						a.registerRemote(r)
					}
				}
			}
		}
	}
	return a
}
func (a *App) path() string { return filepath.Join(a.dir, "state.json") }
func (a *App) save(s State) error {
	if a.initErr != nil {
		return a.initErr
	}
	b, e := json.Marshal(s)
	p := a.path() + ".tmp"
	if e != nil || os.WriteFile(p, b, 0600) != nil || os.Rename(p, a.path()) != nil {
		return fmt.Errorf("IO_ERROR")
	}
	a.state = s
	return nil
}
func (a *App) snapshot(s []desktop.Display) Snapshot {
	v := Snapshot{a.libraryView(), s, []Picture{}, a.state.Applied, a.state.Plans, a.state.DownloadDir, append([]Download{}, a.downloads...)}
	localDir := a.state.Library.LocalDir
	for _, x := range a.state.Assets {
		p := x.Picture
		// 只展示本次会话已登记的规格，避免恢复过期的下载选项。
		if r, ok := a.remote[p.ID]; ok {
			p.Resolutions = r.Resolutions()
		}
		info, e := os.Stat(x.Path)
		if e == nil {
			v.Library.Sizes[p.ID] = info.Size()
		}
		p.Available = e == nil
		if p.ThumbUrl == "" {
			p.ThumbUrl = thumbRoute(p.ID)
		}
		if localDir != "" && p.Available && inFolderWithinDepth(localDir, x.Path, config.LocalDirMaxDepth) {
			v.Library.LocalDirIds = append(v.Library.LocalDirIds, p.ID)
		}
		v.Pictures = append(v.Pictures, p)
	}
	return v
}
func (a *App) GetState() (Snapshot, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.initErr != nil {
		return Snapshot{}, a.initErr
	}
	s, e := a.screens()
	return a.snapshot(s), e
}
func (a *App) load(id string) (image.Image, error) {
	path := a.assetPath(id)
	if path == "" {
		return nil, fmt.Errorf("FILE_UNAVAILABLE")
	}
	return wallpaper.Read(path)
}
func thumb(img image.Image) string {
	b, err := thumbBytes(img)
	if err != nil {
		return ""
	}
	return "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(b)
}
func describeImage(path string, p Picture, im image.Image) Picture {
	// 本地文件只代表实际下载的版本，不持久化临时搜索选项。
	p.Resolutions = nil
	if p.ID == "" {
		p = Picture{ID: uid(), Title: filepath.Base(path), Source: "local"}
	}
	p.Width = im.Bounds().Dx()
	p.Height = im.Bounds().Dy()
	p.ThumbUrl = thumb(im)
	p.Available = true

	return p
}
func (a *App) importFile(path string, p Picture, completed ...Download) (*Picture, error) {
	im, e := wallpaper.Read(path)
	if e != nil {
		return nil, e
	}
	// 服务端等比缩放时短边可能取整，长边必须与所选规格一致。
	if len(completed) > 0 && len(p.Resolutions) > 0 {
		w, h := im.Bounds().Dx(), im.Bounds().Dy()
		if max(w, h) != max(p.Width, p.Height) || w < p.Width-1 || w > p.Width+1 || h < p.Height-1 || h > p.Height+1 {
			return nil, fmt.Errorf("NETWORK_ERROR: unexpected image dimensions")
		}
	}
	p = describeImage(path, p, im)
	a.mu.Lock()
	defer a.mu.Unlock()
	s := a.state
	if len(completed) > 0 {
		s.Completed = append(slices.Clone(s.Completed), completed...)
	}
	s.Assets = append([]Asset{}, s.Assets...)
	for i, x := range s.Assets {
		if x.Picture.ID == p.ID {
			s.Assets[i] = Asset{p, path}
			return &p, a.save(s)
		}
	}
	s.Assets = append(s.Assets, Asset{p, path})
	return &p, a.save(s)
}
func (a *App) PickImage() (*Picture, error) {
	p, e := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{Title: "Choose wallpaper", Filters: []runtime.FileFilter{{DisplayName: "Pictures", Pattern: "*.png;*.jpg;*.jpeg"}}})
	if e != nil || p == "" {
		return nil, e
	}
	return a.importFile(p, Picture{})
}
func (a *App) Preview(u Assignment, d desktop.Display) (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	s, e := a.screens()
	if e != nil {
		return "", e
	}
	for _, x := range s {
		if x == d && x.ID == u.ScreenId {
			if cached := a.cachedPreview(s, u); cached != nil {
				return thumb(cached), nil
			}
			path := a.assetPath(u.WallpaperId)
			info, _ := os.Stat(path)
			c, e := a.render([]desktop.Display{d}, []Assignment{u})
			if e != nil {
				return "", e
			}
			a.rememberPreview(d, u, path, info, c)
			return thumb(c), nil
		}
	}
	return "", fmt.Errorf("LAYOUT_CHANGED")
}
func (a *App) render(s []desktop.Display, u []Assignment) (*image.RGBA, error) {
	return wallpaper.Render(s, func(id string) (image.Image, string, error) {
		for _, v := range u {
			if v.ScreenId == id {
				im, e := a.load(v.WallpaperId)
				return im, v.FillMode, e
			}
		}
		return nil, "", fmt.Errorf("INVALID_INPUT: missing image")
	})
}
func (a *App) Apply(s []desktop.Display, u []Assignment) (Snapshot, error) {
	if !a.busy.CompareAndSwap(false, true) {
		return Snapshot{}, fmt.Errorf("BUSY")
	}
	defer a.busy.Store(false)
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.commit(s, u)
}
func (a *App) commit(s []desktop.Display, u []Assignment) (Snapshot, error) {
	var empty Snapshot
	if a.initErr != nil {
		return empty, a.initErr
	}
	now, e := a.screens()
	if e != nil || !desktop.Same(s, now) {
		return empty, fmt.Errorf("LAYOUT_CHANGED")
	}
	if len(u) == 0 || len(u) > len(now) {
		return empty, fmt.Errorf("INVALID_INPUT")
	}
	targets := map[string]Assignment{}
	v := a.state
	v.Applied = slices.Clone(v.Applied)
	for _, change := range u {
		id := change.ScreenId
		_, dup := targets[id]
		if dup || change.WallpaperId == "" || !slices.ContainsFunc(now, func(d desktop.Display) bool { return d.ID == id }) {
			return empty, fmt.Errorf("INVALID_INPUT")
		}
		targets[id] = change
		i := slices.IndexFunc(v.Applied, func(prev Assignment) bool { return prev.ScreenId == id })
		if i < 0 {
			v.Applied = append(v.Applied, change)
		} else {
			v.Applied[i] = change
		}
	}
	v.ScreenFiles = maps.Clone(v.ScreenFiles)
	if v.ScreenFiles == nil {
		v.ScreenFiles = map[string]string{}
	}
	next := map[string]string{}
	var retired []string
	var stagedBase string
	prepare := func(span bool, previous map[string]string) (map[string]string, error) {
		if span || (desktop.CombineAll && len(u) == len(now)) {
			var base image.Image
			if len(u) < len(now) {
				var err error
				base, err = spanBackground(now, previous, v)
				if err != nil {
					return nil, err
				}
			}
			canvas, err := wallpaper.RenderOver(now, base, func(id string) (image.Image, string, error) {
				change, ok := targets[id]
				if !ok {
					return nil, "", nil
				}
				// 预览缓存已经完成填充和裁切，按原尺寸复制。
				if cached := a.cachedPreview(now, change); cached != nil {
					return cached, "stretch", nil
				}
				im, err := a.load(change.WallpaperId)
				return im, change.FillMode, err
			})
			if err != nil {
				return nil, err
			}
			// 无损底图仅供下一次局部合成。交给系统的文件始终走整图 JPEG 路径。
			var path string
			path, stagedBase, err = a.writeSpan(canvas, base != nil)
			if err != nil {
				return nil, err
			}
			next[""] = path
			retired = append(retired, v.PreviousFile, v.SpanBase)
			v.PreviousFile = v.ActiveFile
			v.SpanBase = stagedBase
			v.ActiveFile = path
			for _, d := range now {
				retired = append(retired, v.ScreenFiles[d.ID])
				delete(v.ScreenFiles, d.ID)
			}
		} else {
			for _, d := range now {
				change, ok := targets[d.ID]
				if !ok {
					continue
				}
				canvas := a.cachedPreview(now, change)
				if canvas == nil {
					var err error
					canvas, err = a.render([]desktop.Display{d}, []Assignment{change})
					if err != nil {
						return nil, err
					}
				}
				path, err := a.writeImage(canvas, false)
				if err != nil {
					return nil, err
				}
				next[d.ID] = path
				retired = append(retired, v.ScreenFiles[d.ID])
				v.ScreenFiles[d.ID] = path
			}
		}
		return next, nil
	}
	v.Library.record(u)
	if e = a.set(now, prepare, func() error { return a.save(v) }); e != nil {
		if stagedBase != "" {
			os.Remove(stagedBase)
		}
		// 恢复失败时系统可能仍使用新文件，不可将它删除。
		if !errors.Is(e, desktop.ErrRestore) {
			for _, p := range next {
				if !desktop.Referenced(p) {
					os.Remove(p)
				}
			}
		}
		return empty, fmt.Errorf("APPLY_FAILED: %w", e)
	}
	for _, p := range retired {
		if p == "" || p == v.ActiveFile || p == v.PreviousFile || p == v.SpanBase {
			continue
		}
		if !a.managedWallpaper(p) || desktop.Referenced(p) {
			continue
		}
		if !slices.ContainsFunc(v.Assets, func(x Asset) bool { return strings.EqualFold(x.Path, p) }) {
			os.Remove(p)
		}
	}
	return a.snapshot(now), nil
}

func (a *App) managedWallpaper(path string) bool {
	ext := filepath.Ext(path)
	return filepath.Dir(path) == a.dir && strings.HasPrefix(filepath.Base(path), "desktop-") && (ext == ".jpg" || ext == ".png")
}

// 两个编码器只读同一个完成绘制的画布。等待两者写入成功才交给 Windows。
func (a *App) writeSpan(canvas *image.RGBA, partial bool) (string, string, error) {
	if !partial {
		path, e := a.writeImage(canvas, false)
		return path, "", e
	}
	var base string
	var baseErr error
	var wg sync.WaitGroup
	wg.Go(func() {
		base, baseErr = a.writeImage(canvas, true)
	})
	path, err := a.writeImage(canvas, false)
	wg.Wait()
	if err != nil || baseErr != nil {
		if base != "" {
			os.Remove(base)
		}
		if path != "" {
			os.Remove(path)
		}
		return "", "", errors.Join(err, baseErr)
	}
	return path, base, nil
}

func (a *App) writeImage(canvas image.Image, lossless bool) (string, error) {
	suffix := ".jpg"
	if lossless {
		suffix = ".png"
	}
	f, e := os.CreateTemp(a.dir, "desktop-*"+suffix)
	if e != nil {
		return "", fmt.Errorf("IO_ERROR")
	}
	if lossless {
		level := png.BestSpeed
		// 合成底图为不透明 RGB。预留扫描线和 PNG 分块开销，避免超出下次读取限制。
		r := canvas.Bounds()
		if (3*r.Dx()+1)*r.Dy() <= config.MaxBytes-(1<<20) {
			level = png.NoCompression
		}
		encoder := png.Encoder{CompressionLevel: level}
		e = encoder.Encode(f, canvas)
	} else {
		e = jpeg.Encode(f, canvas, &jpeg.Options{Quality: config.Quality})
	}
	if f.Close() != nil || e != nil {
		os.Remove(f.Name())
		return "", fmt.Errorf("IO_ERROR")
	}
	return f.Name(), nil
}

func spanBackground(s []desktop.Display, previous map[string]string, v State) (image.Image, error) {
	unavailable := fmt.Errorf("FILE_UNAVAILABLE: cannot preserve the existing span wallpaper")
	current := previous[s[0].ID]
	for _, d := range s {
		if !strings.EqualFold(previous[d.ID], current) {
			return nil, unavailable
		}
	}
	if current == "" {
		// COM 无路径时仅恢复注册表与本机最后一次成功记录均指向的同一张图。
		if v.ActiveFile == "" || !strings.EqualFold(previous[""], v.ActiveFile) {
			return nil, unavailable
		}
		current = v.ActiveFile
	}
	if strings.EqualFold(current, v.ActiveFile) && v.SpanBase != "" {
		if info, e := os.Stat(current); e != nil || !info.Mode().IsRegular() {
			return nil, unavailable
		}
		if im, e := wallpaper.Read(v.SpanBase); e == nil {
			return im, nil
		}
	}
	im, e := wallpaper.Read(current)
	if e != nil {
		return nil, unavailable
	}
	return im, nil
}
