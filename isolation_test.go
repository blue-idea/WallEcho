//go:build !production

package main

import (
	"os"
	"path/filepath"
	"testing"

	"wallpaper/config"
)

func TestDevelopmentDefaults(t *testing.T) {
	home, err := os.UserHomeDir()
	if err != nil {
		t.Fatal(err)
	}
	if config.DataDirectory != "Wallpaper" || newApp(t.TempDir()).state.DownloadDir != filepath.Join(home, "Pictures", "Wallpaper") {
		t.Fatal("unexpected development directory")
	}
	if config.SourceVariable("unsplash") != "UNSPLASH_ACCESS_KEY" || config.SourceVariable("pixabay") != "PIXABAY_API_KEY" {
		t.Fatal("unexpected development variable")
	}
}

func TestWindowTitle(t *testing.T) {
	if config.WindowTitle != "[DEV] Wallpaper" {
		t.Fatalf("unexpected window title: %q", config.WindowTitle)
	}
}
