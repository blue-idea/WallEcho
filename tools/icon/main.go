// 生成应用图标与托盘图标。
package main

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/color"
	"image/png"
	"math"
	"os"
)

func main() {
	im := image.NewRGBA(image.Rect(0, 0, 256, 256))
	for y := 0; y < 256; y++ {
		for x := 0; x < 256; x++ {
			if math.Hypot(math.Max(0, math.Abs(float64(x)-128)-76), math.Max(0, math.Abs(float64(y)-128)-76)) > 51 {
				continue
			}
			c := color.RGBA{16, 29, 47, 255}
			if x > 24 && x < 232 && y > 52 && y < 201 && (x < 121 || x > 134) {
				c = color.RGBA{103, 234, 215, 255}
				if y > 80+int(math.Abs(float64(x-95))*.86) {
					c = color.RGBA{24, 141, 146, 255}
				}
				if y > 112+int(math.Abs(float64(x-185))*.73) {
					c = color.RGBA{41, 91, 114, 255}
				}
				if math.Hypot(float64(x-173), float64(y-90)) < 19 {
					c = color.RGBA{255, 228, 161, 255}
				}
			}
			im.SetRGBA(x, y, c)
		}
	}
	var b bytes.Buffer
	png.Encode(&b, im)
	os.MkdirAll("build/windows", 0755)
	os.WriteFile("build/appicon.png", b.Bytes(), 0644)
	head := []byte{0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 22, 0, 0, 0}
	binary.LittleEndian.PutUint32(head[14:], uint32(b.Len()))
	os.WriteFile("build/windows/icon.ico", append(head, b.Bytes()...), 0644)
}
