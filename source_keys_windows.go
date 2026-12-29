package main

import (
	"fmt"
	"golang.org/x/sys/windows"
	"os"
	"path/filepath"
	"unsafe"
)

// 每个来源使用独立的额外熵。默认保护范围为当前 Windows 用户。
func protectKey(source string, data []byte, encrypt bool) ([]byte, error) {
	if len(data) == 0 {
		return nil, fmt.Errorf("KEY_STORAGE")
	}
	salt := []byte("Wallpaper/gallery/" + source)
	entropy := windows.DataBlob{Size: uint32(len(salt)), Data: &salt[0]}
	input := windows.DataBlob{Size: uint32(len(data)), Data: &data[0]}
	var out windows.DataBlob
	var err error
	if encrypt {
		err = windows.CryptProtectData(&input, nil, &entropy, 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out)
	} else {
		err = windows.CryptUnprotectData(&input, nil, &entropy, 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out)
	}
	if err != nil {
		return nil, fmt.Errorf("KEY_STORAGE")
	}
	defer windows.LocalFree(windows.Handle(unsafe.Pointer(out.Data)))
	buf := unsafe.Slice(out.Data, out.Size)
	defer clear(buf)
	return append([]byte(nil), buf...), nil
}

func (a *App) loadSecret(source string) ([]byte, error) {
	raw, e := os.ReadFile(filepath.Join(a.dir, source+".dpapi"))
	if os.IsNotExist(e) {
		return nil, e
	}
	if e != nil || len(raw) > 16384 {
		return nil, fmt.Errorf("KEY_STORAGE")
	}
	plain, e := protectKey(source, raw, false)
	return plain, e
}
func (a *App) storeSecret(source, key string) error {
	plain := []byte(key)
	defer clear(plain)
	data, e := protectKey(source, plain, true)
	if e != nil {
		return e
	}
	// 密文完整写入后才替换原文件。
	f, e := os.CreateTemp(a.dir, ".source-*.tmp")
	if e != nil {
		return fmt.Errorf("KEY_STORAGE")
	}
	defer os.Remove(f.Name())
	_, e = f.Write(data)
	if closeErr := f.Close(); e != nil || closeErr != nil || os.Rename(f.Name(), filepath.Join(a.dir, source+".dpapi")) != nil {
		return fmt.Errorf("KEY_STORAGE")
	}
	return nil
}
func (a *App) removeSecret(source string) error {
	return os.Remove(filepath.Join(a.dir, source+".dpapi"))
}
