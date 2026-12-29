package desktop

import (
	"errors"
	"testing"
)

// v1.REQ-005-AC-002 桌面边界不触及真实壁纸。
func TestRestore(t *testing.T) {
	s := []Display{{ID: "a"}, {ID: "b"}}
	for _, phase := range []string{"ok", "style", "image", "save", "restore", "span"} {
		pos := uint32(2)
		if phase == "span" {
			pos = 5
		}
		current := pos
		files := map[string]string{"a": "A", "b": "B"}
		fail := errors.New("failure")
		err := submit(s, "new", pos, map[string]string{"a": "A", "b": "B"}, func(p uint32) error {
			if phase == "style" {
				return fail
			}
			current = p
			return nil
		}, func(id, path string) error {
			if path == "new" && phase == "image" || path != "new" && phase == "restore" {
				return fail
			}
			if id == "" {
				files["a"] = path
				files["b"] = path
			} else {
				files[id] = path
			}
			return nil
		}, func() error {
			if phase != "ok" {
				return fail
			}
			return nil
		})
		if phase == "ok" {
			if err != nil || current != 5 || files["a"] != "new" {
				t.Fatal(err)
			}
		} else if err == nil || current != pos || phase != "restore" && files["a"] != "A" {
			t.Fatal(phase, err)
		}
	}
}

// v1.REQ-005-AC-002 未选设备不得收到写入，即使保存失败。
// v1.REQ-005-AC-002 Windows 已经是跨屏时不重新切换模式，回读异常还原旧图。
func TestSpanReadback(t *testing.T) {
	s := []Display{{ID: "L"}, {ID: "R"}}
	old := map[string]string{"L": "old", "R": "old"}
	current := "old"
	err := submit(s, "new", 5, old, func(uint32) error { t.Fatal("redundant position change"); return nil }, func(id, path string) error { current = path; return nil }, func() error { return errors.New("readback") })
	if err == nil || current != "old" {
		t.Fatal("rollback failed")
	}
}

func TestReadbackRules(t *testing.T) {
	s := []Display{{ID: "left"}, {ID: "right"}}
	want := map[string]string{"": "new.jpg"}
	ok := map[string]string{"left": "new.jpg", "right": "new.jpg"}
	partial := map[string]string{"left": "new.jpg", "right": ""}
	if matches(s, 5, 5, partial, want) || matches(s, 4, 5, ok, want) || !matches(s, 5, 5, ok, want) {
		t.Fatal("span verification")
	}
	if !matches(s, 4, 4, partial, map[string]string{"left": "new.jpg"}) {
		t.Fatal("independent target")
	}
	calls := 0
	if err := verifyApplied(s, 5, want, func() (uint32, map[string]string, error) {
		calls++
		if calls == 1 {
			return 5, partial, nil
		}
		return 5, ok, nil
	}); err != nil || calls != 2 {
		t.Fatal("delayed update")
	}
}
