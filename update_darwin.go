package main

// Wails 原生对话框在 macOS SDK 中引用 UTType。

// #cgo LDFLAGS: -framework UniformTypeIdentifiers
import "C"

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"wallpaper/config"
)

const updateAsset = config.MacAsset

func updateTarget(exe string) (string, error) {
	target := filepath.Clean(filepath.Join(filepath.Dir(exe), "../.."))
	if filepath.Ext(target) != ".app" {
		return "", errors.New("expected app bundle")
	}
	return target, nil
}
func installUpdate(target, file string) error {
	dir := filepath.Dir(file)
	if err := exec.Command("/usr/bin/ditto", "-x", "-k", file, dir).Run(); err != nil {
		return err
	}
	app := filepath.Join(dir, "WallEcho.app")
	if err := exec.Command("/usr/bin/codesign", "--verify", "--deep", "--strict", app).Run(); err != nil {
		return err
	}
	// 等待旧进程结束，启动失败时恢复原包。
	return exec.Command("/bin/sh", "-c", `
while kill -0 "$1" 2>/dev/null; do sleep 1; done
mv "$2" "$3/old.app" || exit 1
if mv "$3/WallEcho.app" "$2"; then
 if open "$2"; then rm -rf "$3"; exit 0; fi
 mv "$2" "$3/failed.app" || exit 1
fi
mv "$3/old.app" "$2"
`, "update", strconv.Itoa(os.Getpid()), target, dir).Start()
}
