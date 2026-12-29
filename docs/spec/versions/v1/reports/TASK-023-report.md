# TASK-023 验收记录

2026-12-29 在 Windows 验证。保留官方每日图优先级，补充 [中国区历史索引](https://bing.npanuhin.me/CN/zh.json)，仅使用校验后的标识构造 Bing 图片地址。最多 180 张，历史缓存 24 小时，刷新失败沿用旧缓存。沿用前端每页 15 张的本地分页。

- 红灯阶段 TestBingArchive 缺少历史条目，官方请求失败时无法回退。实现后通过。
- go test -cover ./... 通过，图库包语句覆盖率 81.3%。go vet ./... 通过。
- go test ./internal/gallery -run '^TestBing$' -v -count=1 返回 180 张。抽查第 180 张 FirefliesJapan，400x240 和 UHD 请求分别返回 HTTP 200、JPEG 21931 和 3779339 字节。
- frontend 下 pnpm exec vitest run src/components/source-browser.test.tsx 通过 3 项。未改动 UI。
- go test -race ./internal/gallery -run TestBingArchive 为 BLOCKED，启用 CGO 后缺少 gcc。
