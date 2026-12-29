package main

import (
	"fmt"
	"os"
	"strings"

	"wallpaper/config"
	"wallpaper/internal/gallery"
)

func validateKey(key string) error {
	if key == "" {
		return fmt.Errorf("MISSING_KEY")
	}
	if len(key) > config.MaxSourceKeyBytes || strings.IndexFunc(key, func(r rune) bool { return r < 33 || r > 126 }) >= 0 {
		return fmt.Errorf("INVALID_KEY")
	}
	return nil
}

func (a *App) readKey(source string) (string, string) {
	if source == "bing" {
		return "", "public"
	}
	variable := config.SourceVariable(source)
	if variable == "" {
		return "", "invalid"
	}
	plain, e := a.loadSecret(source)
	defer clear(plain)
	if os.IsNotExist(e) {
		if key := strings.TrimSpace(os.Getenv(variable)); key != "" {
			return key, "environment"
		}
		return "", "missing"
	}
	if e != nil || validateKey(string(plain)) != nil {
		return "", "unreadable"
	}
	return string(plain), "saved"
}

func (a *App) sourceKey(source string) (string, error) {
	key, status := a.readKey(source)
	switch status {
	case "invalid":
		return "", fmt.Errorf("INVALID_INPUT")
	case "public":
		return "", nil
	case "unreadable":
		return "", fmt.Errorf("KEY_STORAGE")
	}
	return key, validateKey(key)
}

func (a *App) SourceStatus() map[string]string {
	out := map[string]string{}
	for _, name := range []string{"bing", "unsplash", "pixabay"} {
		_, out[name] = a.readKey(name)
	}
	return out
}

func (a *App) SaveSourceKey(source, key string) (string, error) {
	if config.SourceVariable(source) == "" {
		return "", fmt.Errorf("INVALID_INPUT")
	}
	key = strings.TrimSpace(key)
	if e := validateKey(key); e != nil {
		return "", e
	}
	if e := a.storeSecret(source, key); e != nil {
		return "", e
	}
	return "saved", nil
}
func (a *App) ClearSourceKey(source string) (string, error) {
	if config.SourceVariable(source) == "" {
		return "", fmt.Errorf("INVALID_INPUT")
	}
	if e := a.removeSecret(source); e != nil && !os.IsNotExist(e) {
		return "", fmt.Errorf("KEY_STORAGE")
	}
	_, status := a.readKey(source)
	return status, nil
}
func (a *App) TestSource(source, draft string) error {
	key := strings.TrimSpace(draft)
	if key == "" {
		var err error
		key, err = a.sourceKey(source)
		if err != nil {
			return err
		}
	} else {
		if config.SourceVariable(source) == "" {
			return fmt.Errorf("INVALID_INPUT")
		}
		if e := validateKey(key); e != nil {
			return e
		}
	}
	_, err := gallery.Query(source, "landscape", 1, "", key)
	return err
}
