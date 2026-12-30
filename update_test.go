package main

import (
	"crypto/sha256"
	"fmt"
	"io"
	"strings"
	"testing"
)

func TestUpdate(t *testing.T) {
	for tag, want := range map[string]bool{"v0.1.10": true, "v0.1.2": false, "v0.1.1": false, "v0.1.1-beta": false, "": false} {
		if newer(tag, "v0.1.2") != want {
			t.Error(tag)
		}
	}
	data := "v0.1.0"
	digest := fmt.Sprintf("sha256:%x", sha256.Sum256([]byte(data)))
	for _, s := range []string{data, "v0.1.1"} {
		if (verifiedCopy(io.Discard, strings.NewReader(s), digest) == nil) != (s == data) {
			t.Error(s)
		}
	}
}
