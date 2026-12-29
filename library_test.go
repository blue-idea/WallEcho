package main

import (
	"image"
	"image/png"
	"os"
	"path/filepath"
	goruntime "runtime"
	"slices"
	"strings"
	"testing"
	"wallpaper/config"
	"wallpaper/internal/gallery"
)

// v1.REQ-010-AC-001、002、003
func TestLibrary(t *testing.T) {
	a := newApp(t.TempDir())
	dir := t.TempDir()
	path := filepath.Join(dir, "mountain.png")
	f, _ := os.Create(path)
	png.Encode(f, image.NewRGBA(image.Rect(0, 0, 3, 3)))
	f.Close()
	os.WriteFile(filepath.Join(dir, "bad.jpg"), []byte("bad"), 0600)
	childDir := filepath.Join(dir, "child")
	grandchildDir := filepath.Join(childDir, "grandchild")
	os.MkdirAll(grandchildDir, 0700)
	b, _ := os.ReadFile(path)
	// 2 级目录应被收录，3 级目录应被忽略。
	subPath := filepath.Join(childDir, "sub.png")
	os.WriteFile(subPath, b, 0600)
	os.WriteFile(filepath.Join(grandchildDir, "deep.png"), b, 0600)

	for range 2 {
		if e := a.SetFolder("local", dir); e != nil || len(a.state.Assets) != 2 {
			t.Fatalf("expected 2 assets within 2 levels, got %d, err=%v", len(a.state.Assets), e)
		}
	}
	v0 := a.snapshot(nil).Library
	if len(v0.LocalDirIds) != 2 {
		t.Fatalf("expected 2 localDirIds, got %v", v0.LocalDirIds)
	}
	id := ""
	for _, x := range a.state.Assets {
		if filepath.Clean(x.Path) == filepath.Clean(path) {
			id = x.Picture.ID
		}
		if !slices.Contains(v0.LocalDirIds, x.Picture.ID) {
			t.Fatalf("missing localDirId for %s", x.Path)
		}
		if !strings.HasPrefix(x.Picture.ThumbUrl, config.ThumbRoutePrefix) {
			t.Fatalf("expected lightweight thumb route for %s, got %q", x.Path, x.Picture.ThumbUrl)
		}
	}
	if id == "" {
		t.Fatal("root image not found")
	}

	if a.ToggleFavorite(id) != nil || a.ToggleFavorite("missing") == nil || a.SetPreference("interval", "2") == nil || a.SetPreference("interval", "25") != nil || a.SetPreference("windowStyle", "win") != nil || a.SetFolder("download", dir) != nil || a.SetFolder("download", "relative") == nil {
		t.Fatal("preferences")
	}
	a.remote = map[string]gallery.Result{"online": {ID: "online", Source: "bing", URL: "https://www.bing.com/image.jpg", Thumb: "https://www.bing.com/thumb.jpg"}}
	if a.ToggleFavorite("online") != nil {
		t.Fatal("remote")
	}
	a = newApp(a.dir)
	v := a.snapshot(nil).Library
	if len(v.Favorites) != 2 || len(v.Catalog) != 1 || v.Interval != 25 || v.WindowStyle != "win" || v.LocalDir != dir || a.state.DownloadDir != dir || len(v.LocalDirIds) != 2 {
		t.Fatal(v)
	}
	os.WriteFile(filepath.Join(dir, "new.png"), b, 0600)
	a.scanBound()
	if len(a.state.Assets) != 3 {
		t.Fatalf("scan new files: expected 3, got %d", len(a.state.Assets))
	}

	// 切换到另一目录后，LocalDirIds 仅包含新目录图片，原目录资产仍保留在 Pictures 中。
	dir2 := t.TempDir()
	otherPath := filepath.Join(dir2, "other.png")
	os.WriteFile(otherPath, b, 0600)
	if e := a.SetFolder("local", dir2); e != nil {
		t.Fatal(e)
	}
	snap2 := a.snapshot(nil)
	if len(snap2.Pictures) != 4 || len(snap2.Library.LocalDirIds) != 1 {
		t.Fatalf("switch dir: pictures=%d localDirIds=%v", len(snap2.Pictures), snap2.Library.LocalDirIds)
	}
	if snap2.Library.LocalDirIds[0] == id {
		t.Fatal("expected only dir2 image in localDirIds")
	}

	// 解绑后 LocalDir 为空、LocalDirIds 为空，全部已导入图片仍保留。
	if a.SetFolder("local", "") != nil || a.ToggleFavorite(id) != nil || len(a.state.Library.Favorites) != 1 {
		t.Fatal("unbind")
	}
	os.WriteFile(filepath.Join(dir2, "third.png"), b, 0600)
	a.scanBound()
	if len(a.state.Assets) != 4 {
		t.Fatalf("unbind scan: expected 4, got %d", len(a.state.Assets))
	}
	snapUnbound := a.snapshot(nil)
	if snapUnbound.Library.LocalDir != "" || len(snapUnbound.Library.LocalDirIds) != 0 || len(snapUnbound.Pictures) != 4 {
		t.Fatalf("unbound snapshot: dir=%q ids=%v pics=%d", snapUnbound.Library.LocalDir, snapUnbound.Library.LocalDirIds, len(snapUnbound.Pictures))
	}
	if _, e := os.Stat(path); e != nil {
		t.Fatal(e)
	}
}

func TestInFolderWithinDepth(t *testing.T) {
	base := t.TempDir()
	rootWithSlash := base + string(filepath.Separator)
	sibling := base + "2"

	cases := []struct {
		name     string
		root     string
		target   string
		maxDepth int
		want     bool
	}{
		{"level 1", base, filepath.Join(base, "a.jpg"), 2, true},
		{"level 2", base, filepath.Join(base, "sub", "b.png"), 2, true},
		{"level 3 excluded", base, filepath.Join(base, "sub", "deep", "c.jpg"), 2, false},
		{"root with trailing slash", rootWithSlash, filepath.Join(base, "sub", "b.png"), 2, true},
		{"sibling with shared prefix", base, filepath.Join(sibling, "x.jpg"), 2, false},
		{"same directory", base, base, 2, false},
		{"empty root", "", filepath.Join(base, "a.jpg"), 2, false},
		{"empty target", base, "", 2, false},
		{"zero maxDepth", base, filepath.Join(base, "a.jpg"), 0, false},
	}
	if goruntime.GOOS == "windows" {
		cases = append(cases, struct {
			name     string
			root     string
			target   string
			maxDepth int
			want     bool
		}{"windows case insensitive", `C:\Wallpapers\Set`, `c:\wallpapers\set\Sub\img.jpg`, 2, true})
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := inFolderWithinDepth(tc.root, tc.target, tc.maxDepth); got != tc.want {
				t.Fatalf("inFolderWithinDepth(%q, %q, %d) = %v, want %v", tc.root, tc.target, tc.maxDepth, got, tc.want)
			}
		})
	}
}

func TestOldDownload(t *testing.T) {
	a := newApp(t.TempDir())
	path := filepath.Join(a.dir, "Wallpaper-0123456789abcdef0123456789abcdef.jpg")
	os.WriteFile(path, []byte("abc"), 0600)
	s := a.state
	s.Assets = []Asset{{Picture{ID: "online", Source: "bing"}, path}}
	if a.save(s) != nil {
		t.Fatal("save")
	}
	b := newApp(a.dir)
	if len(b.downloads) != 1 || b.ForgetDownload(b.downloads[0].ID) != nil || len(newApp(a.dir).downloads) != 0 {
		t.Fatal("migration")
	}
}
