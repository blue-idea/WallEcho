package desktop

import (
	"fmt"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

func (w *wall) set(id, path string) error {
	var m *uint16
	if id != "" {
		m, _ = windows.UTF16PtrFromString(id)
	}
	p, _ := windows.UTF16PtrFromString(path)
	return w.call(3, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(p)))
}

// 确保桌面和磁盘记录一起提交。系统拒绝恢复时显式上报。
func Set(s []Display, prepare Prepare, save func() error) error {
	return withWall(func(w *wall) error {
		now, e := w.screens()
		if e != nil || !Same(s, now) {
			return fmt.Errorf("LAYOUT_CHANGED")
		}
		pos, old, e := w.previous(s)
		if e != nil {
			return e
		}
		if pos == 5 && allEmpty(old) {
			// 损坏的跨屏缓存可能使所有设备路径都为空，仅提供候选路径给上层核对。
			old[""] = systemWallpaper()
		}
		paths, e := prepare(pos == 5, old)
		if e != nil {
			return e
		}
		// 图像解码期间可能插拔显示器，写入前再次核对。
		now, e = w.screens()
		if e != nil || !Same(s, now) {
			return fmt.Errorf("LAYOUT_CHANGED")
		}
		commit := func() error {
			if err := verifyApplied(s, pos, paths, func() (uint32, map[string]string, error) { return w.previous(s) }); err != nil {
				return err
			}
			return save()
		}
		if paths[""] == "" {
			if pos == 5 {
				return fmt.Errorf("LAYOUT_CHANGED")
			}
			return submitTargets(s, paths, old, w.set, commit)
		}
		return submit(s, paths[""], pos, old, func(p uint32) error { return w.call(10, uintptr(p)) }, w.set, commit)
	})
}

func (w *wall) previous(s []Display) (uint32, map[string]string, error) {
	var pos uint32
	if e := w.call(11, uintptr(unsafe.Pointer(&pos))); e != nil {
		return 0, nil, e
	}
	old := map[string]string{}
	for _, d := range s {
		p, _ := windows.UTF16PtrFromString(d.ID)
		v, e := w.str(4, uintptr(unsafe.Pointer(p)))
		if e != nil {
			return 0, nil, e
		}
		old[d.ID] = v
	}
	// 部分系统只报告全局跨屏路径。校验仍以 COM 的读数为准。
	if pos == 5 && allEmpty(old) {
		if global, err := w.str(4, 0); err == nil && global != "" {
			for _, d := range s {
				old[d.ID] = global
			}
		}
	}
	return pos, old, nil
}

func submit(s []Display, path string, pos uint32, old map[string]string, position func(uint32) error, set func(string, string) error, save func() error) error {
	if pos != 5 {
		if err := position(5); err != nil {
			return err
		}
	}
	e := set("", path)
	if e == nil {
		e = save()
	}
	if e == nil {
		return nil
	}
	bad := pos != 5 && position(pos) != nil
	for _, d := range s {
		id := d.ID
		if pos == 5 {
			id = ""
		}
		previous := old[d.ID]
		if pos == 5 && previous == "" {
			previous = old[""]
		}
		if set(id, previous) != nil {
			bad = true
		}
		if pos == 5 {
			break
		}
	}
	if bad {
		return ErrRestore
	}
	return e
}

func allEmpty(files map[string]string) bool {
	for _, p := range files {
		if p != "" {
			return false
		}
	}
	return true
}

func matches(s []Display, pos, expectedPos uint32, files, paths map[string]string) bool {
	span := paths[""]
	if span != "" {
		expectedPos = 5
	}
	if pos != expectedPos {
		return false
	}
	for _, d := range s {
		expected := paths[d.ID]
		if span != "" {
			expected = span
		}
		if expected != "" && !strings.EqualFold(files[d.ID], expected) {
			return false
		}
	}
	return true
}

// SetWallpaper 返回时系统可能仍在更新缓存。回读失败由提交事务恢复旧图。
func verifyApplied(s []Display, pos uint32, paths map[string]string, read func() (uint32, map[string]string, error)) error {
	deadline := time.Now().Add(2500 * time.Millisecond)
	for {
		mode, files, e := read()
		if e == nil && matches(s, mode, pos, files, paths) {
			return nil
		}
		if time.Now().After(deadline) {
			return fmt.Errorf("APPLY_FAILED: Windows did not confirm the wallpaper")
		}
		time.Sleep(100 * time.Millisecond)
	}
}
