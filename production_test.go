//go:build production

package main

import (
	"os"
	"path/filepath"
	"testing"
	"wallpaper/config"
)

func TestProductionDefaults(t *testing.T) {
	if config.DataDirectory != "Wallpaper-Production" {
		t.Fatal("unexpected production directory")
	}
	home, err := os.UserHomeDir()
	if err != nil {
		t.Fatal(err)
	}
	a := newApp(t.TempDir())
	if a.state.DownloadDir != filepath.Join(home, "Pictures", "Wallpaper-Production") {
		t.Errorf("unexpected download directory: %s", a.state.DownloadDir)
	}
	for source, want := range map[string]string{"unsplash": "WALLPAPER_PROD_UNSPLASH_ACCESS_KEY", "pixabay": "WALLPAPER_PROD_PIXABAY_API_KEY"} {
		if got := config.SourceVariable(source); got != want {
			t.Errorf("unexpected variable: %s", got)
		}
	}
}

func TestDataIsolation(t *testing.T) {
	root := t.TempDir()
	dev := newApp(filepath.Join(root, "Wallpaper"))
	original := dev.state
	original.DownloadDir = root
	if err := dev.save(original); err != nil {
		t.Fatal(err)
	}

	prod := newApp(filepath.Join(root, config.DataDirectory))
	if prod.initErr != nil || prod.state.DownloadDir == root {
		t.Fatal("production initialization failed")
	}
	updated := prod.state
	updated.DownloadDir = t.TempDir()
	if err := prod.save(updated); err != nil {
		t.Fatal(err)
	}
	if newApp(prod.dir).state.DownloadDir != updated.DownloadDir || newApp(dev.dir).state.DownloadDir != root {
		t.Fatal("settings lost after restart")
	}
}

func TestWindowTitle(t *testing.T) {
	if config.WindowTitle != "Wallpaper" {
		t.Fatalf("unexpected window title: %q", config.WindowTitle)
	}
}
