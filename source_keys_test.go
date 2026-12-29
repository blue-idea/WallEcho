package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"wallpaper/config"
)

type sourceTransport func(*http.Request) (*http.Response, error)

func (f sourceTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

// v1.REQ-007-AC-002/003
func TestSourceSecrets(t *testing.T) {
	t.Setenv(config.SourceVariable("unsplash"), "env-fixture")
	t.Setenv(config.SourceVariable("pixabay"), "")
	a := secretFixture(t)
	dir := a.dir
	if st := a.SourceStatus(); st["bing"] != "public" || st["unsplash"] != "environment" || st["pixabay"] != "missing" {
		t.Fatal(st)
	}
	for _, name := range []string{"bing", "../bad", ""} {
		if _, e := a.SaveSourceKey(name, "abc"); e == nil {
			t.Fatal("provider")
		}
	}
	for _, key := range []string{"", "  ", "a\nb"} {
		if _, e := a.SaveSourceKey("unsplash", key); e == nil {
			t.Fatal("invalid key")
		}
	}
	for _, key := range []string{"initial-test-secret", "updated-test-secret"} {
		if st, e := a.SaveSourceKey("unsplash", key); e != nil || st != "saved" {
			t.Fatal(st, e)
		}
		a = newApp(dir)
		if k, e := a.sourceKey("unsplash"); k != key || e != nil {
			t.Fatal("restart")
		}
		info, _ := json.Marshal(a.SourceStatus())
		if strings.Contains(string(info), key) {
			t.Fatal("exposed")
		}
		files, _ := os.ReadDir(dir)
		if runtime.GOOS == "darwin" {
			if len(files) != 0 {
				t.Fatal("unexpected secret file")
			}
			continue
		}
		if len(files) != 1 {
			t.Fatal("unexpected files")
		}
		b, _ := os.ReadFile(filepath.Join(dir, files[0].Name()))
		if len(b) == 0 || strings.Contains(string(b), key) {
			t.Fatal("plaintext")
		}
	}
	if runtime.GOOS == "darwin" {
		if e := a.storeSecret("unsplash", "invalid key"); e != nil {
			t.Fatal(e)
		}
	} else {
		os.WriteFile(filepath.Join(dir, "unsplash.dpapi"), []byte("invalid"), 0600)
	}
	if a.SourceStatus()["unsplash"] != "unreadable" {
		t.Fatal("corruption")
	}
	if st, e := a.ClearSourceKey("unsplash"); st != "environment" || e != nil {
		t.Fatal(st, e)
	}
	if key, e := a.sourceKey("unsplash"); e != nil || key != "env-fixture" {
		t.Fatal("missing environment fallback")
	}
	if e := a.TestSource("pixabay", ""); e == nil || e.Error() != "MISSING_KEY" {
		t.Fatal(e)
	}
}

// v1.REQ-007-AC-004
func TestSourceProbe(t *testing.T) {
	a := secretFixture(t)
	old := http.DefaultTransport
	defer func() { http.DefaultTransport = old }()
	count, status := 0, 200
	expected := "saved-fixture"
	http.DefaultTransport = sourceTransport(func(r *http.Request) (*http.Response, error) {
		count++
		body := "{\"hits\":[]}"
		switch r.URL.Hostname() {
		case "api.unsplash.com":
			if r.Header.Get("Authorization") != "Client-ID "+expected {
				t.Fatal("auth")
			}
			body = "{\"results\":[]}"
		case "pixabay.com":
			if r.URL.Query().Get("key") != expected {
				t.Fatal("wrong key")
			}
		case "www.bing.com":
			body = "{\"images\":[]}"
		default:
			t.Fatal("wrong provider")
		}
		if status == 0 {
			return nil, context.DeadlineExceeded
		}
		if status < 0 {
			return nil, errors.New(expected)
		}
		return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
	})
	if e := a.TestSource("bing", ""); e != nil {
		t.Fatal(e)
	}
	for _, src := range []string{"pixabay", "unsplash"} {
		expected = "saved-fixture"
		if _, e := a.SaveSourceKey(src, expected); e != nil {
			t.Fatal(e)
		}
		if _, e := a.Search(src, "landscape", 1); e != nil {
			t.Fatal(e)
		}
		before := count
		if e := a.TestSource(src, ""); e != nil || count != before+1 {
			t.Fatal("cached probe", e)
		}
		expected = "draft-fixture"
		if e := a.TestSource(src, expected); e != nil {
			t.Fatal(e)
		}
		if k, _ := a.sourceKey(src); k != "saved-fixture" {
			t.Fatal("probe persisted draft")
		}
	}
	for code, want := range map[int]string{401: "INVALID_KEY", 403: "INVALID_KEY", 429: "RATE_LIMITED", 0: "TIMEOUT", -1: "NETWORK_ERROR"} {
		status = code
		if e := a.TestSource("unsplash", expected); e == nil || e.Error() != want {
			t.Fatal(code, e)
		}
	}
}

func secretFixture(t *testing.T) *App {
	t.Helper()
	a := newApp(t.TempDir())
	t.Cleanup(func() {
		for _, source := range []string{"unsplash", "pixabay"} {
			if e := a.removeSecret(source); e != nil && !os.IsNotExist(e) {
				t.Error(e)
			}
		}
	})
	return a
}
