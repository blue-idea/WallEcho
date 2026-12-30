package config

import "time"

var ReleaseVersion = "dev"

const (
	LatestRelease   = "https://api.github.com/repos/blue-idea/WallEcho/releases/latest"
	ReleaseBase     = "https://github.com/blue-idea/WallEcho/releases/download/"
	WindowsAsset    = "WallEcho.exe"
	MacAsset        = "WallEcho-macOS.zip"
	CheckTimeout    = 15 * time.Second
	DownloadTimeout = 10 * time.Minute
	UpdateLimit     = 256 << 20
)
