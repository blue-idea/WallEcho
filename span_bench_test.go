package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"
	"wallpaper/internal/desktop"
	"wallpaper/internal/wallpaper"
)

// 只读用户指定的配置，所有写入均在临时目录，禁止调用系统设置。
func BenchmarkSpanEdit(b *testing.B) {
	path := os.Getenv("WALLPAPER_BENCH_STATE")
	if path == "" {
		b.Skip("no dual 4K sample")
	}
	raw, err := os.ReadFile(path)
	var sample State
	if err != nil || json.Unmarshal(raw, &sample) != nil || len(sample.Applied) != 2 || sample.SpanBase == "" {
		b.Fatal("invalid fixture")
	}
	screens := []desktop.Display{{ID: sample.Applied[0].ScreenId, Left: -3840, Width: 3840, Height: 2160}, {ID: sample.Applied[1].ScreenId, Width: 3840, Height: 2160, IsPrimary: true}}
	for _, mode := range []string{"isolate", "previewed"} {
		b.Run(mode, func(b *testing.B) {
			a := newApp(b.TempDir())
			a.state = sample
			a.screens = func() ([]desktop.Display, error) { return screens, nil }
			var prepareTime time.Duration
			a.set = func(_ []desktop.Display, prepare desktop.Prepare, save func() error) error {
				start := time.Now()
				p := a.state.ActiveFile
				paths, e := prepare(true, map[string]string{screens[0].ID: p, screens[1].ID: p})
				prepareTime += time.Since(start)
				if e != nil {
					return e
				}
				if filepath.Dir(paths[""]) != a.dir || filepath.Ext(paths[""]) != ".jpg" {
					b.Fatal("unexpected output")
				}
				return save()
			}
			b.ResetTimer()
			for i := 0; i < b.N; i++ {
				u := Assignment{screens[0].ID, sample.Applied[(i+1)%2].WallpaperId, "cover"}
				if mode == "previewed" {
					b.StopTimer()
					if _, e := a.Preview(u, screens[0]); e != nil {
						b.Fatal(e)
					}
					b.StartTimer()
				}
				start := time.Now()
				if _, e := a.Apply(screens, []Assignment{u}); e != nil {
					b.Fatal(e)
				}
				b.Logf("apply %d: %dms", i, time.Since(start).Milliseconds())
			}
			b.ReportMetric(float64(prepareTime.Milliseconds())/float64(b.N), "prepare-ms/op")
		})
	}
	b.Run("decode-base", func(b *testing.B) {
		for i := 0; i < b.N; i++ {
			if _, e := wallpaper.Read(sample.SpanBase); e != nil {
				b.Fatal(e)
			}
		}
	})
}
