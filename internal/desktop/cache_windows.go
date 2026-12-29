package desktop

import (
	"encoding/binary"
	"path/filepath"
	"strings"
	"unicode/utf16"

	"golang.org/x/sys/windows/registry"
)

const desktopKey = `Control Panel\Desktop`

func systemWallpaper() string {
	k, e := registry.OpenKey(registry.CURRENT_USER, desktopKey, registry.QUERY_VALUE)
	if e != nil {
		return ""
	}
	defer k.Close()
	p, _, _ := k.GetStringValue("Wallpaper")
	return p
}

// 只读检查。系统仍在转码时，缓存记录可能继续引用更早的文件。
// 不依赖缓存头长度；读取失败则保守地保留该文件。
func Referenced(path string) bool {
	k, e := registry.OpenKey(registry.CURRENT_USER, desktopKey, registry.QUERY_VALUE)
	if e != nil {
		return true
	}
	defer k.Close()
	if p, _, e := k.GetStringValue("Wallpaper"); e != nil || strings.EqualFold(p, path) {
		return true
	}
	names, e := k.ReadValueNames(-1)
	if e != nil {
		return true
	}
	for _, name := range names {
		if !strings.HasPrefix(name, "TranscodedImageCache") {
			continue
		}
		raw, _, e := k.GetBinaryValue(name)
		if e != nil {
			return true
		}
		words := make([]uint16, len(raw)/2)
		for i := range words {
			words[i] = binary.LittleEndian.Uint16(raw[2*i:])
		}
		if strings.Contains(strings.ToLower(string(utf16.Decode(words))), strings.ToLower(filepath.Base(path))) {
			return true
		}
	}
	return false
}
