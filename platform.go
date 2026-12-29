package main

import (
	"os/exec"
	"runtime"
)

func openPath(path string, reveal bool) error {
	command, flag := "explorer.exe", "/select,"
	if runtime.GOOS == "darwin" {
		command, flag = "/usr/bin/open", "-R"
	}
	args := []string{path}
	if reveal {
		args = append([]string{flag}, args...)
	}
	cmd := exec.Command(command, args...)
	if e := cmd.Start(); e != nil {
		return e
	}
	go cmd.Wait()
	return nil
}
