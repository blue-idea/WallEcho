package main

import (
	_ "embed"
	"github.com/energye/systray"
	w "github.com/wailsapp/wails/v2/pkg/runtime"
	"runtime"
)

//go:embed build/windows/icon.ico
var icon []byte

func (a *App) startDesktop() {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	systray.Run(func() {
		show := func() { w.WindowShow(a.ctx); w.WindowUnminimise(a.ctx) }
		systray.SetIcon(icon)
		systray.SetTooltip("Wallpaper")
		systray.SetOnClick(func(systray.IMenu) { show() })
		systray.SetOnRClick(func(m systray.IMenu) { m.ShowMenu() })
		systray.AddMenuItem("Open Wallpaper", "").Click(show)
		systray.AddMenuItem("Exit", "").Click(func() { a.quit.Store(true); go w.Quit(a.ctx) })
		a.trayReady.Store(true)
	}, func() { a.trayReady.Store(false) })
}
func stopTray() { systray.Quit() }
