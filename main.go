package main

import (
	"context"
	"embed"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"log"
	"os"
	"path/filepath"
	"wallpaper/config"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	dir, e := os.UserConfigDir()
	if e != nil {
		log.Fatal(e)
	}
	app := newApp(filepath.Join(dir, config.DataDirectory))
	err := wails.Run(&options.App{Title: config.WindowTitle, Width: config.WindowDefaultWidth, Height: config.WindowDefaultHeight, MinWidth: config.WindowMinWidth, MinHeight: config.WindowMinHeight, AssetServer: &assetserver.Options{Assets: assets, Middleware: app.thumbMiddleware}, OnStartup: func(ctx context.Context) { app.ctx = ctx; go app.scanBound(); go app.schedule(); go app.startDesktop() }, OnDomReady: func(ctx context.Context) { go app.checkUpdate(ctx) }, OnBeforeClose: app.closeWindow, OnShutdown: app.shutdown, Bind: []interface{}{app}})
	if err != nil {
		log.Fatal(err)
	}
}
