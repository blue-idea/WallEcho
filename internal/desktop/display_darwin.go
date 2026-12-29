package desktop

/*
#cgo LDFLAGS: -framework AppKit -framework ColorSync
#include <stdlib.h>
char *wpScreens(int);
void wpObserve(void);
void *wpBackup(void);
void wpRelease(void *);
int wpWrite(void *, const char *, const char *);
int wpReferenced(const char *);
void wpPump(void);
*/
import "C"
import (
	"encoding/json"
	"errors"
	"log"
	"slices"
	"unsafe"
)

const CombineAll = false

func pumpEvents() { C.wpPump() }

func Screens() ([]Display, error) {
	s, _, err := readScreens(0)
	return s, err
}

var changes = make(chan struct{}, 1)

//export wpScreensChanged
func wpScreensChanged() {
	select {
	case changes <- struct{}{}:
	default:
	}
}

func Observe() <-chan struct{} {
	C.wpObserve()
	return changes
}

func Current() ([]Display, map[string]string, error) { return readScreens(1) }

func readScreens(readPaths C.int) ([]Display, map[string]string, error) {
	raw := C.wpScreens(readPaths)
	defer C.free(unsafe.Pointer(raw))
	var rows []struct {
		Display
		Path string
	}
	if raw == nil || json.Unmarshal([]byte(C.GoString(raw)), &rows) != nil {
		return nil, nil, errors.New("NO_DISPLAY")
	}
	screens := make([]Display, len(rows))
	paths := make(map[string]string, len(rows))
	for i, row := range rows {
		screens[i] = row.Display
		paths[row.ID] = row.Path
	}
	if len(rows) == 0 || len(paths) != len(rows) {
		return nil, nil, errors.New("NO_DISPLAY")
	}
	for _, d := range screens {
		if d.ID == "" || d.Width <= 0 || d.Height <= 0 {
			return nil, nil, errors.New("NO_DISPLAY")
		}
	}
	return screens, paths, nil
}

func Referenced(path string) bool {
	p := C.CString(path)
	defer C.free(unsafe.Pointer(p))
	return C.wpReferenced(p) != 0
}

func Set(s []Display, prepare Prepare, save func() error) error {
	check := func() error {
		now, e := Screens()
		if e != nil || !Same(s, now) {
			return errors.New("LAYOUT_CHANGED")
		}
		return nil
	}
	if e := check(); e != nil {
		return e
	}
	files, e := prepare(false, nil)
	if e != nil {
		return e
	}
	if len(files) == 0 {
		return errors.New("INVALID_INPUT")
	}
	for id, path := range files {
		if path == "" || !slices.ContainsFunc(s, func(d Display) bool { return d.ID == id }) {
			return errors.New("INVALID_INPUT")
		}
	}
	if e = check(); e != nil {
		return e
	}
	backup := C.wpBackup()
	defer C.wpRelease(backup)
	// 空路径只用于回滚，原 URL 与显示选项保存在本次事务的原生对象中。
	write := func(id, path string) error {
		key, p := C.CString(id), C.CString(path)
		defer C.free(unsafe.Pointer(key))
		defer C.free(unsafe.Pointer(p))
		switch C.wpWrite(backup, key, p) {
		case 2:
			log.Print("Wallpaper readback differs from the submitted file")
		case 0:
			return errors.New("APPLY_FAILED")
		}
		return nil
	}
	return submitTargets(s, files, nil, write, func() error {
		if e := check(); e != nil {
			return e
		}
		return save()
	})
}
