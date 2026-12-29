package main

import (
	"fmt"
	"slices"
	"time"
	"wallpaper/internal/desktop"
)

func (a *App) SavePlan(p Plan) (Plan, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	invalid := fmt.Errorf("INVALID_INPUT")
	if len(p.ScreenIds) == 0 || len(p.Sources) == 0 || p.IntervalMinutes < 5 || p.IntervalMinutes > 720 {
		return Plan{}, invalid
	}
	for _, v := range p.Sources {
		if !slices.Contains([]string{"local", "bing", "pixabay", "unsplash"}, v) {
			return Plan{}, invalid
		}
	}
	s, e := a.screens()
	if e != nil {
		return Plan{}, e
	}
	for _, id := range p.ScreenIds {
		if !slices.ContainsFunc(s, func(d desktop.Display) bool { return d.ID == id }) {
			return Plan{}, invalid
		}
	}
	v := a.state
	v.Plans = slices.Clone(v.Plans)
	p.LastRunAt = ""
	p.LastError = ""
	if p.ID == "" {
		p.ID = uid()
		v.Plans = append(v.Plans, p)
	} else {
		i := slices.IndexFunc(v.Plans, func(x Plan) bool { return x.ID == p.ID })
		if i < 0 {
			return Plan{}, invalid
		}
		p.LastRunAt = v.Plans[i].LastRunAt
		v.Plans[i] = p
	}
	if e = a.save(v); e != nil {
		return Plan{}, e
	}
	a.arm(p, s, time.Now())
	return p, nil
}
func (a *App) DeletePlan(id string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	v := a.state
	v.Plans = slices.DeleteFunc(slices.Clone(v.Plans), func(p Plan) bool { return p.ID == id })
	if len(v.Plans) == len(a.state.Plans) {
		return fmt.Errorf("INVALID_INPUT")
	}
	return a.save(v)
}

type alarm struct {
	next time.Time
	s    []desktop.Display
}

func (a *App) arm(p Plan, s []desktop.Display, t time.Time) {
	if a.alarms == nil {
		a.alarms = map[string]alarm{}
	}
	a.alarms[p.ID] = alarm{t.Add(time.Duration(p.IntervalMinutes) * time.Minute), s}
}
func (a *App) tick(now time.Time) {
	if !a.busy.CompareAndSwap(false, true) {
		return
	}
	defer a.busy.Store(false)
	a.mu.Lock()
	defer a.mu.Unlock()
	for i, p := range a.state.Plans {
		if !p.Enabled {
			continue
		}
		alarm, ok := a.alarms[p.ID]
		if !ok {
			s, _ := a.screens()
			a.arm(p, s, now)
			a.changed()
			continue
		}
		if now.Before(alarm.next) {
			continue
		}
		a.arm(p, alarm.s, now)
		p.LastError = ""
		if e := a.rotate(p, alarm.s); e != nil {
			p.LastError = e.Error()
		} else {
			p.LastRunAt = now.UTC().Format(time.RFC3339)
		}
		v := a.state
		v.Plans = slices.Clone(v.Plans)
		v.Plans[i] = p
		if a.save(v) != nil {
			a.initErr = fmt.Errorf("IO_ERROR")
		}
		a.changed()
	}
}
func (a *App) rotate(p Plan, screens []desktop.Display) error {
	ids := []string{}
	for _, x := range a.state.Assets {
		if slices.Contains(p.Sources, x.Picture.Source) {
			ids = append(ids, x.Picture.ID)
		}
	}
	if len(ids) == 0 {
		return fmt.Errorf("FILE_UNAVAILABLE")
	}
	u := make([]Assignment, 0, len(p.ScreenIds))
	for _, id := range p.ScreenIds {
		if !slices.ContainsFunc(screens, func(d desktop.Display) bool { return d.ID == id }) {
			return fmt.Errorf("LAYOUT_CHANGED")
		}
		i := slices.IndexFunc(a.state.Applied, func(x Assignment) bool { return x.ScreenId == id })
		if i < 0 {
			u = append(u, Assignment{id, ids[0], "cover"})
		} else {
			change := a.state.Applied[i]
			change.WallpaperId = ids[(slices.Index(ids, change.WallpaperId)+1)%len(ids)]
			u = append(u, change)
		}
	}
	_, e := a.commit(screens, u)
	return e
}
func (a *App) schedule() {
	timer := time.NewTicker(time.Second)
	defer timer.Stop()
	for {
		select {
		case t := <-timer.C:
			a.tick(t)
		case <-a.ctx.Done():
			return
		}
	}
}
