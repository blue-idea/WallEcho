package main

import (
	"io"
	"net/http"
	"strings"
	"testing"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

// v1.REQ-007-AC-005 验证 App.SearchPage 登记远程图片、过滤非法域名并返回分页元数据。
func TestAppSearchPage(t *testing.T) {
	orig := http.DefaultTransport
	defer func() { http.DefaultTransport = orig }()
	http.DefaultTransport = roundTripFunc(func(r *http.Request) (*http.Response, error) {
		body := `{"total":30,"total_pages":2,"results":[` +
			`{"id":"ok","width":1920,"height":1080,"alt_description":"Movie poster","user":{"name":"Alice"},"urls":{"small":"https://images.unsplash.com/s","full":"https://images.unsplash.com/f"},"links":{"html":"https://unsplash.com/p"}},` +
			`{"id":"bad","width":1920,"height":1080,"alt_description":"Bad host","user":{"name":"Eve"},"urls":{"small":"https://evil.example/s","full":"https://evil.example/f"},"links":{"html":"https://evil.example"}}` +
			`]}`
		return &http.Response{
			Request:    r,
			StatusCode: 200,
			Body:       io.NopCloser(strings.NewReader(body)),
		}, nil
	})
	a := secretFixture(t)
	if _, e := a.SaveSourceKey("unsplash", "test-key"); e != nil {
		t.Fatal(e)
	}
	res, e := a.SearchPage("unsplash", "movie", 1)
	if e != nil {
		t.Fatal(e)
	}
	if res.Page != 1 || res.PageSize != 15 || res.Total != 30 || res.TotalPages != 2 {
		t.Fatalf("unexpected page meta: %+v", res)
	}
	if len(res.Items) != 1 || res.Items[0].ID != "unsplash-ok" {
		t.Fatalf("unexpected items: %+v", res.Items)
	}
	if _, ok := a.remote["unsplash-ok"]; !ok {
		t.Fatal("remote item not registered")
	}
	// 确认原 Search 保持向后兼容
	legacy, e := a.Search("unsplash", "movie", 1)
	if e != nil || len(legacy) != 1 || legacy[0].ID != "unsplash-ok" {
		t.Fatalf("legacy search mismatch: %+v err=%v", legacy, e)
	}
}
