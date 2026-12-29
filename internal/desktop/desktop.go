package desktop

import "errors"

type Display struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Left      int    `json:"left"`
	Top       int    `json:"top"`
	Width     int    `json:"width"`
	Height    int    `json:"height"`
	IsPrimary bool   `json:"isPrimary"`
}

// Prepare 在读取当前模式后生成文件。空键代表一张整图，非空键为设备路径。
type Prepare func(span bool, previous map[string]string) (map[string]string, error)

func Same(a, b []Display) bool {
	if len(a) == 0 || len(a) != len(b) {
		return false
	}
	m := map[string]Display{}
	for _, d := range a {
		d.Name = ""
		m[d.ID] = d
	}
	for _, d := range b {
		d.Name = ""
		if m[d.ID] != d {
			return false
		}
		delete(m, d.ID)
	}
	return len(m) == 0
}

// 独立壁纸模式只写入目标设备，失败时也仅还原已改动的设备。
func submitTargets(s []Display, paths, old map[string]string, set func(string, string) error, save func() error) error {
	var changed []string
	var err error
	for _, d := range s {
		path, ok := paths[d.ID]
		if !ok {
			continue
		}
		if err = set(d.ID, path); err != nil {
			break
		}
		changed = append(changed, d.ID)
	}
	if err == nil {
		err = save()
	}
	if err != nil {
		failed := false
		for _, id := range changed {
			if set(id, old[id]) != nil {
				failed = true
			}
		}
		if failed {
			return ErrRestore
		}
	}
	return err
}

var ErrRestore = errors.New("APPLY_FAILED: restore failed")
