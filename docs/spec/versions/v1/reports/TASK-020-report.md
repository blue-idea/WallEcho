# TASK-020 验证报告

按 TDD 先编写失败测试（`internal/gallery/contracts_test.go`、`gallery_test.go` 编译红灯，`source-browser.test.tsx` 与 `workspace.test.tsx` 断言红灯），随后完成实现：

- 后端 `config/config.go` 集中定义 `SourceSearchPageSize = 15`、`SourceSearchMaxPage = 100`。
- `internal/gallery/gallery.go` 新增 `PageResult` 与 `QueryPage`（解析 Unsplash `total`/`total_pages`、Pixabay `totalHits`，总页数封顶 100），原 `Query` 复用 `QueryPage`。
- `gallery.go` 新增 `SearchResult` 与 `SearchPage`，原 `Search` 保持向后兼容并复用 `SearchPage`。
- 前端 `wallpapers.ts`、`config/gallery.ts`、`i18n/messages.json` 将 `tag.animal`/`tag.night` 替换为 `tag.wallpaper`/`tag.movie`，新增 `SOURCE_TAG_KEYWORDS` 与 `buildSourceQuery`。
- `contracts.ts` 新增 `searchResult` Zod 校验与 `hasMethod` 检测。
- `source-browser.tsx` 重构为常驻来源（Bing / Unsplash / Pixabay）与 10 个常用标签筛选，Bing 走本地过滤分页，Unsplash / Pixabay 走 `SearchPage`（降级 `Search`）并按每页 15 条分页展示。

验证结果：
- `go vet ./...`：通过。
- `go test -count=1 -cover ./...`：通过（`wallpaper` 80.7%，`internal/desktop` 62.3%，`internal/gallery` 88.5%，`internal/wallpaper` 90.5%）。
- 前端 `pnpm lint`、`pnpm exec tsc --noEmit`、`pnpm test`（6 个测试文件 / 20 项用例全通过）、`pnpm build`：通过。
- `wails build`：通过，生成 `build/bin/Wallpaper.exe`（6.327s）。
- Playwright 视觉回归（模拟桥接，未修改真实桌面）：
  - [第 1 页 Baseline（15 条）](task020-sources-page1-baseline-2026-12-27T13-11-04-262Z.png) / [Repeat](task020-sources-page1-repeat-2026-12-27T13-11-04-463Z.png) / [Diff](task020-diff.png)：`go test -v -run TestVisual .` 校验 **0 different pixels**。
  - [第 2 页（5 条）](task020-sources-page2-2026-12-27T13-11-16-122Z.png) 截图留证。
- 受阻项：因环境未配置 Unsplash / Pixabay 线上有效密钥，真实在线翻页联调标记为 `BLOCKED`。
