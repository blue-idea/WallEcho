# TASK-007 图片断点续传回归

2026-12-28 · v1.REQ-008-AC-002

原实现只对强 ETag 发起范围请求。使用 info.md 规定的临时 PNG 和本机 HTTP 服务，新增无标签连续两次暂停、弱标签和重叠内容变化三个用例，修复前均因恢复请求缺少 Range 失败。

强 ETag 仍使用 If-Range。其余来源按实际写入量回读最多 4096 字节，核对响应范围、已知总长、版本信息和重叠内容。重叠字节不计入进度。校验不一致时拒绝拼接，重试完整下载。无强标识时局部比对无法排除远端文件在其他位置发生等长变化。

- PASS · `go test -count=3 -run TestDownloadLifecycle .`，13 个场景各执行三次。
- PASS · 临时 Go 测试调用 StartDownload 和 ControlDownload 下载 Bing UHD。写入 32768 字节后暂停，恢复请求 `Range: bytes=28672-`，响应 `206 Content-Range: bytes 28672-3671662/3671663`，最终与独立完整请求逐字节一致。
- PASS · `go test -count=1 -coverprofile="$env:TEMP\wallpaper-resume.cover" ./...`，主包 80.9%，图库包 87.6%。`go vet ./...` 无诊断。
- BLOCKED · `go test -race -run TestDownloadLifecycle .`，启用 cgo 后仍缺少 gcc。
