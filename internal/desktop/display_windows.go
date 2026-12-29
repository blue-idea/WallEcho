package desktop

import (
	"fmt"
	"golang.org/x/sys/windows"
	"runtime"
	"syscall"
	"unsafe"
)

type wall struct{ vt *[19]uintptr }

var errOffline = fmt.Errorf("disconnected display")
var ole = windows.NewLazySystemDLL("ole32.dll")

func check(hr uintptr) error {
	if int32(hr) < 0 {
		return fmt.Errorf("Windows HRESULT %08x", uint32(hr))
	}
	return nil
}

//go:uintptrescapes
func (w *wall) call(n int, args ...uintptr) error {
	r, _, _ := syscall.SyscallN(w.vt[n], append([]uintptr{uintptr(unsafe.Pointer(w))}, args...)...)
	if n == 7 && r == 1 {
		return errOffline
	}
	return check(r)
}

// 在同一线程建立和释放 COM，并还原 DPI 上下文。
func withWall(fn func(*wall) error) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	dpi := windows.NewLazySystemDLL("user32.dll").NewProc("SetThreadDpiAwarenessContext")
	if dpi.Find() == nil {
		old, _, _ := dpi.Call(^uintptr(3))
		if old != 0 {
			defer dpi.Call(old)
		}
	}
	r, _, _ := ole.NewProc("CoInitializeEx").Call(0, 2)
	if e := check(r); e != nil {
		return e
	}
	defer ole.NewProc("CoUninitialize").Call()
	cls, _ := windows.GUIDFromString("{C2CF3110-460E-4FC1-B9D0-8A1C0C9CC4BD}")
	iid, _ := windows.GUIDFromString("{B92B56A9-8B55-4E14-9A89-0199BBB6F93B}")
	var w *wall
	r, _, _ = ole.NewProc("CoCreateInstance").Call(uintptr(unsafe.Pointer(&cls)), 0, 23, uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&w)))
	if e := check(r); e != nil {
		return e
	}
	defer w.call(2)
	return fn(w)
}
func (w *wall) str(n int, arg uintptr) (string, error) {
	var p *uint16
	if e := w.call(n, arg, uintptr(unsafe.Pointer(&p))); e != nil {
		return "", e
	}
	defer ole.NewProc("CoTaskMemFree").Call(uintptr(unsafe.Pointer(p)))
	return windows.UTF16PtrToString(p), nil
}
func (w *wall) screens() ([]Display, error) {
	var count uint32
	if e := w.call(6, uintptr(unsafe.Pointer(&count))); e != nil {
		return nil, e
	}
	var out []Display
	seen := map[string]bool{}
	for i := uint32(0); i < count; i++ {
		id, e := w.str(5, uintptr(i))
		if e != nil {
			return nil, e
		}
		if seen[id] {
			continue
		}
		p, _ := windows.UTF16PtrFromString(id)
		var rect [4]int32
		if e = w.call(7, uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(&rect))); e != nil {
			if e == errOffline {
				continue
			}
			return nil, e
		}
		x, y := int(rect[0]), int(rect[1])
		if int(rect[2]) <= x || int(rect[3]) <= y {
			continue
		}
		seen[id] = true
		out = append(out, Display{id, fmt.Sprintf("Display %d", i+1), x, y, int(rect[2]) - x, int(rect[3]) - y, x == 0 && y == 0})
	}
	if len(out) == 0 {
		return nil, fmt.Errorf("NO_DISPLAY")
	}
	return out, nil
}
func Screens() (s []Display, e error) {
	e = withWall(func(w *wall) error { var err error; s, err = w.screens(); return err })
	return
}

const CombineAll = true
