package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"syscall"
	"wallpaper/config"
)

const updateAsset = config.WindowsAsset

func updateTarget(exe string) (string, error) { return exe, nil }
func installUpdate(target, file string) error {
	// 路径通过环境传入，避免插入 PowerShell 代码。
	cmd := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe"), "-NoProfile", "-NonInteractive", "-Command", `
$ErrorActionPreference='Stop'
Wait-Process -Id $env:WE_PID -ErrorAction SilentlyContinue
$backup=$env:WE_FILE+'.bak'
[IO.File]::Replace($env:WE_FILE,$env:WE_TARGET,$backup)
try {Start-Process -FilePath $env:WE_TARGET}
catch {[IO.File]::Replace($backup,$env:WE_TARGET,$null);throw}
Remove-Item -LiteralPath $backup
[IO.Directory]::Delete([IO.Path]::GetDirectoryName($env:WE_FILE))
`)
	cmd.Env = append(os.Environ(), "WE_PID="+strconv.Itoa(os.Getpid()), "WE_TARGET="+target, "WE_FILE="+file)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	return cmd.Start()
}
