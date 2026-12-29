package desktop

import (
	"os"
	"path/filepath"
	"testing"
	"unsafe"
)

// 只读检查实际 COM 状态，不在报告中输出用户路径。
func TestWallpaperStatus(t *testing.T) {
	if os.Getenv("WALLPAPER_DIAG") != "1" {
		t.Skip("read-only diagnostic")
	}
	if err := withWall(func(w *wall) error {
		var status uint32
		if e := w.call(17, uintptr(unsafe.Pointer(&status))); e != nil {
			return e
		}
		displays, e := w.screens()
		if e != nil {
			return e
		}
		pos, files, e := w.previous(displays)
		if e != nil {
			return e
		}
		t.Logf("position=%d status=%#x screens=%d", pos, status, len(displays))
		global, e := w.str(4, 0)
		t.Log("global error", e)
		files["global"] = global
		for id, file := range files {
			t.Log("global", id == "global", "empty", file == "", "managed", filepath.Dir(file) == filepath.Join(os.Getenv("APPDATA"), "Wallpaper"), "ext", filepath.Ext(file), "same", file == global)
			info, err := os.Stat(file)
			if err != nil {
				t.Log("unavailable")
				continue
			}
			t.Log(filepath.Ext(file), info.Size(), file == files[displays[0].ID])
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
}
