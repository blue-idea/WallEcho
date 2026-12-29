//go:build !production

package config

// 保留已有开发数据，普通 Go 测试也不访问正式目录。
const DataDirectory = "Wallpaper"
const WindowTitle = "[DEV] " + AppName
const sourceVariablePrefix = ""
