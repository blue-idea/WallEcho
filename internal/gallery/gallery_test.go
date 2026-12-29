package gallery

import "testing"

// v1.REQ-007-AC-001/002
func TestGallery(t *testing.T) {
	for _, p := range []string{"pixabay", "unsplash"} {
		if _, e := Query(p, "", 1, t.TempDir(), ""); e == nil || e.Error() != "MISSING_KEY" {
			t.Fatal(e)
		}
	}
	if Allowed("https://evil.example") || !Allowed("https://images.unsplash.com/a") {
		t.Fatal("host")
	}
}
func TestBing(t *testing.T) {
	v, e := Query("bing", "", 1, t.TempDir(), "")
	if e != nil {
		t.Skip(e)
	}
	if len(v) == 0 {
		t.Fatal("empty")
	}
	t.Logf("count=%d first=%s last=%s", len(v), v[0].Title, v[len(v)-1].Thumb)
}
