package main

import (
	"os"
	"testing"
	"time"
)

// v1.REQ-008-AC-001/002
func TestDownload(t *testing.T) {
	a := newApp(t.TempDir())
	a.state.DownloadDir = t.TempDir()
	if _, e := a.StartDownload("invalid"); e == nil {
		t.Fatal("unknown")
	}
	v, e := a.Search("bing", "", 1)
	if e != nil {
		t.Skip(e)
	}
	if len(v) == 0 {
		t.Fatal("no results")
	}
	d, e := a.StartDownload(v[0].ID)
	if e != nil {
		t.Fatal(e)
	}
	if _, e = a.ControlDownload(d.ID, "pause"); e != nil {
		t.Fatal(e)
	}
	if _, e = a.ControlDownload(d.ID, "resume"); e != nil {
		t.Fatal(e)
	}
	for i := 0; i < 150; i++ {
		time.Sleep(100 * time.Millisecond)
		a.mu.Lock()
		d = a.downloads[0]
		a.mu.Unlock()
		if d.Status == "failed" {
			t.Fatal(d.Error)
		}
		if d.Status == "done" {
			st, e := os.Stat(a.state.Assets[0].Path)
			if e != nil || st.Size() != d.ReceivedBytes {
				t.Fatal(e)
			}
			t.Log(st.Size())
			return
		}
	}
	t.Fatal("timeout")
}
