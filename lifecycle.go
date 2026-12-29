package main

import (
	"context"
	w "github.com/wailsapp/wails/v2/pkg/runtime"
)

func (a *App) hideOnClose() bool { return a.trayReady.Load() && !a.quit.Load() }
func (a *App) closeWindow(ctx context.Context) bool {
	if !a.hideOnClose() {
		return false
	}
	w.WindowHide(ctx)
	return true
}
func (a *App) shutdown(context.Context) {
	a.mu.Lock()
	for _, j := range a.jobs {
		j.cancel()
	}
	a.mu.Unlock()
	if a.trayReady.Load() {
		stopTray()
	}
}
