package desktop

import (
	"os"
	"runtime"
	"testing"
)

// 为没有 Wails 事件循环的测试进程提供主线程。
func init() { runtime.LockOSThread() }
func TestMain(m *testing.M) {
	done := make(chan int, 1)
	go func() { done <- m.Run() }()
	for {
		select {
		case code := <-done:
			os.Exit(code)
		default:
			pumpEvents()
		}
	}
}
func TestMacScreens(t *testing.T) {
	s, e := Screens()
	if e != nil || len(s) == 0 || !s[0].IsPrimary || !Same(s, s) {
		t.Fatal(e, len(s))
	}
	for _, d := range s {
		if len(d.ID) != 36 || d.Width <= 0 || d.Height <= 0 {
			t.Fatal("invalid screen")
		}
		t.Log(d.Left, d.Top, d.Width, d.Height, d.IsPrimary)
	}
	s[0].Width++
	if Set(s, func(bool, map[string]string) (map[string]string, error) { t.Fatal("stale layout"); return nil, nil }, nil) == nil {
		t.Fatal("layout")
	}
}

// 位于主屏右侧的 Retina 屏不能与主屏预览重叠。
func TestMacLayout(t *testing.T) {
	screens, err := Screens()
	if err != nil {
		t.Fatal(err)
	}
	for _, d := range screens[1:] {
		if d.Left > 0 && d.Top == 0 && d.Left < screens[0].Width {
			t.Fatal("overlapping layout")
		}
	}
}

func TestMacRejectEmpty(t *testing.T) {
	screens, paths, e := Current()
	if e != nil || len(paths) != len(screens) {
		t.Fatal("missing snapshot", e)
	}
	saved := false
	e = Set(screens, func(span bool, _ map[string]string) (map[string]string, error) {
		if span {
			t.Fatal("unexpected span")
		}
		return map[string]string{}, nil
	}, func() error { saved = true; return nil })
	if saved || e == nil {
		t.Fatal("empty wallpaper transaction")
	}
}
