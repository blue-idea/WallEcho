package main

import "testing"

// v1.REQ-009-AC-003
func TestClose(t *testing.T) {
	a := newApp(t.TempDir())
	if a.hideOnClose() {
		t.Fatal("missing tray")
	}
	a.trayReady.Store(true)
	if !a.hideOnClose() {
		t.Fatal("tray")
	}
	a.quit.Store(true)
	if a.hideOnClose() {
		t.Fatal("exit")
	}
}
