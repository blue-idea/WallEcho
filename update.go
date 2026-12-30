package main

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	w "github.com/wailsapp/wails/v2/pkg/runtime"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"wallpaper/config"
)

func versionParts(tag string) (out [3]int, ok bool) {
	parts := strings.Split(strings.TrimPrefix(tag, "v"), ".")
	if !strings.HasPrefix(tag, "v") || len(parts) != 3 {
		return
	}
	for i, p := range parts {
		n, err := strconv.Atoi(p)
		if err != nil || n < 0 || strconv.Itoa(n) != p {
			return
		}
		out[i] = n
	}
	return out, true
}
func newer(tag, current string) bool {
	a, ok := versionParts(tag)
	b, valid := versionParts(current)
	if !ok || !valid {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return a[i] > b[i]
		}
	}
	return false
}
func verifiedCopy(dst io.Writer, src io.Reader, digest string) error {
	h := sha256.New()
	n, err := io.Copy(io.MultiWriter(dst, h), io.LimitReader(src, config.UpdateLimit+1))
	if err != nil {
		return err
	}
	if n == 0 || n > config.UpdateLimit || fmt.Sprintf("sha256:%x", h.Sum(nil)) != digest {
		return errors.New("update integrity check failed")
	}
	return nil
}
func fetchUpdate(ctx context.Context, url string, read func(io.Reader) error) error {
	req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
	if err != nil {
		return err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return errors.New(res.Status)
	}
	return read(res.Body)
}
func (a *App) checkUpdate(ctx context.Context) {
	if _, ok := versionParts(config.ReleaseVersion); !ok {
		return
	}
	var release struct {
		Tag               string `json:"tag_name"`
		Draft, Prerelease bool
		Assets            []struct{ Name, Digest string }
	}
	check, cancel := context.WithTimeout(ctx, config.CheckTimeout)
	defer cancel()
	err := fetchUpdate(check, config.LatestRelease, func(r io.Reader) error { return json.NewDecoder(io.LimitReader(r, 1<<20)).Decode(&release) })
	if err != nil {
		log.Print(err)
		return
	}
	if release.Draft || release.Prerelease || !newer(release.Tag, config.ReleaseVersion) {
		return
	}
	for _, asset := range release.Assets {
		if asset.Name != updateAsset || asset.Digest == "" {
			continue
		}
		answer, err := w.MessageDialog(ctx, w.MessageDialogOptions{Type: w.QuestionDialog, Title: "WallEcho Update", Message: "Install " + release.Tag + " and restart WallEcho?", Buttons: []string{"Yes", "No"}, DefaultButton: "No", CancelButton: "No"})
		if err != nil || answer != "Yes" {
			return
		}
		if err := stageUpdate(ctx, release.Tag, asset.Digest); err != nil {
			log.Print(err)
			w.MessageDialog(ctx, w.MessageDialogOptions{Type: w.ErrorDialog, Title: "WallEcho", Message: "Update failed. Please download the latest release from GitHub."})
			return
		}
		a.quit.Store(true)
		w.Quit(ctx)
		return
	}
}
func stageUpdate(ctx context.Context, tag, digest string) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	target, err := updateTarget(exe)
	if err != nil {
		return err
	}
	// 同卷临时目录保证替换时可以重命名，辅助进程接管后负责清理。
	dir, err := os.MkdirTemp(filepath.Dir(target), ".wallecho-*")
	if err != nil {
		return err
	}
	defer func() {
		if err != nil {
			os.RemoveAll(dir)
		}
	}()
	file, err := os.Create(filepath.Join(dir, updateAsset))
	if err != nil {
		return err
	}
	download, cancel := context.WithTimeout(ctx, config.DownloadTimeout)
	defer cancel()
	err = fetchUpdate(download, config.ReleaseBase+tag+"/"+updateAsset, func(r io.Reader) error { return verifiedCopy(file, r, digest) })
	if closeErr := file.Close(); err == nil {
		err = closeErr
	}
	if err == nil {
		err = installUpdate(target, file.Name())
	}
	return err
}
