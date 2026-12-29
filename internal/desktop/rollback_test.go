package desktop

import (
	"errors"
	"testing"
)

func TestPartialRollback(t *testing.T) {
	screens := []Display{{ID: "left"}, {ID: "right"}, {ID: "top"}}
	for _, fail := range []string{"", "top", "save"} {
		files := map[string]string{"left": "L", "top": "T"}
		e := submitTargets(screens, map[string]string{"left": "new", "top": "new"}, map[string]string{"left": "L", "top": "T"}, func(id, path string) error {
			if id == "right" || id == "" {
				t.Fatal("unselected target")
			}
			if id == fail {
				return errors.New("failed")
			}
			files[id] = path
			return nil
		}, func() error {
			if fail == "save" {
				return errors.New("save")
			}
			return nil
		})
		if fail == "" {
			if e != nil || files["left"] != "new" || files["top"] != "new" {
				t.Fatal(files)
			}
		} else if e == nil || files["left"] != "L" || files["top"] != "T" {
			t.Fatal(files)
		}
	}
}
