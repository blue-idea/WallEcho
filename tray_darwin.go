package main

import (
	"log"
	"slices"
	"time"
	"wallpaper/config"
	"wallpaper/internal/desktop"
)

// macOS 关闭窗口时退出，运行期间由主线程通知驱动拓扑刷新。
func stopTray() {}
func (a *App) startDesktop() {
	events := desktop.Observe()
	previous, _ := a.screens()
	var timer *time.Timer
	var ready <-chan time.Time
	for {
		select {
		case <-a.ctx.Done():
			if timer != nil {
				timer.Stop()
			}
			return
		case <-events:
			delay := time.Duration(config.ScreenChangeDelayMillis) * time.Millisecond
			if timer == nil {
				timer = time.NewTimer(delay)
				ready = timer.C
			} else {
				timer.Reset(delay)
			}
		case <-ready:
			now, paths, e := desktop.Current()
			if e != nil {
				continue
			}
			if e = a.reconnect(previous, now, paths); e != nil {
				log.Print("Failed to restore display wallpaper")
			}
			previous = now
			a.changed()
		}
	}
}

func (a *App) reconnect(previous, now []desktop.Display, paths map[string]string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	for id, alarm := range a.alarms {
		alarm.s = now
		a.alarms[id] = alarm
	}
	var updates []Assignment
	for _, d := range now {
		if slices.ContainsFunc(previous, func(old desktop.Display) bool { return old.ID == d.ID }) {
			continue
		}
		if current := paths[d.ID]; current != "" && current == a.state.ScreenFiles[d.ID] {
			continue
		}
		for _, u := range a.state.Applied {
			if u.ScreenId == d.ID {
				updates = append(updates, u)
				break
			}
		}
	}
	if len(updates) == 0 {
		return nil
	}
	_, e := a.commit(now, updates)
	return e
}
