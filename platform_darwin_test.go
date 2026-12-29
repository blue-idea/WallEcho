package main

import (
	"testing"
	"wallpaper/internal/desktop"
	"wallpaper/internal/wallpaper"
)

// 全选时依然按 UUID 输出，交换枚举顺序不能交换图片。
func TestMacIndependent(t *testing.T) {
	a, s := dualFixture(t)
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		files, e := prepare(false, nil)
		if e != nil {
			return e
		}
		if len(files) != 2 || files[""] != "" {
			t.Fatal(files)
		}
		for _, d := range s {
			im, e := wallpaper.Read(files[d.ID])
			if e != nil {
				t.Fatal(e)
			}
			r, _, b, _ := im.At(0, 0).RGBA()
			if (r > b) != (d.ID == "L") {
				t.Fatal(d.ID)
			}
		}
		return save()
	}
	_, e := a.Apply([]desktop.Display{s[1], s[0]}, []Assignment{{"L", "red", "cover"}, {"R", "blue", "tile"}})
	if e != nil || len(a.state.ScreenFiles) != 2 || a.state.ActiveFile != "" {
		t.Fatal(e)
	}
}

func TestReconnect(t *testing.T) {
	a, s := dualFixture(t)
	a.state.Applied = []Assignment{{"L", "blue", "cover"}, {"R", "red", "cover"}}
	a.alarms = map[string]alarm{"p": {s: s[:1]}}
	calls := 0
	a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
		paths, e := prepare(false, nil)
		if e != nil {
			return e
		}
		if len(paths) != 1 || paths["L"] == "" {
			t.Fatal("wrong reconnect targets")
		}
		calls++
		return save()
	}
	if e := a.reconnect(s[:1], s, map[string]string{}); e != nil || calls != 1 || len(a.alarms["p"].s) != 2 {
		t.Fatal(e, calls)
	}
	if e := a.reconnect(s[:1], s, a.state.ScreenFiles); e != nil || calls != 1 {
		t.Fatal("already applied")
	}
	a.state.Applied = a.state.Applied[1:]
	if e := a.reconnect(s[:1], s, nil); e != nil || calls != 1 {
		t.Fatal("unknown screen")
	}
}
