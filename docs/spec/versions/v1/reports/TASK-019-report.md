# TASK-019 验证报告

先编写失败测试（`pagination-bar.test.tsx` 导入缺失、`Console.test.tsx` 第 11 张图片仍可见且无 `Reset` 按钮），再实现：

- 新增 `frontend/src/config/gallery.ts` 集中管理分页常量与纯函数（`paginateItems`、`buildPageNumbers`）。
- 新增 `frontend/src/components/pagination-bar.tsx` 公共分页导航组件（基于 `button`，单页隐藏）。
- 抽出 `frontend/src/components/filter-chip.tsx` 并在 `LibraryPage.tsx` 复用。
- 在 `frontend/src/store/desktop-store.tsx` 暴露 `hasPending`、`resetDrafts()` 与纯函数 `hasUnappliedChanges`。
- 在 `frontend/src/Console.tsx` 接入每页 10 条图库分页与顶部 `Reset` 按钮。
- 同步 `frontend/src/i18n/messages.json` 中英文文案。

验证结果：`pnpm lint`、`pnpm exec tsc --noEmit`、`pnpm test`（5 个测试文件 / 17 项用例全通过）、`pnpm build` 均已通过。

Playwright 视觉回归（使用模拟 Wails 桥接数据与 25 张本地壁纸，未修改真实桌面）：
- [第 1 页 Baseline](task019-display-page1-baseline-2026-12-27T13-10-33-933Z.png) / [Repeat](task019-display-page1-repeat-2026-12-27T13-10-34-079Z.png) / [Diff](task019-diff.png)：`go test -v -run TestVisual .` 校验 **0 different pixels**。
- [未应用草稿 Reset 启用态](task019-display-dirty-reset-enabled-2026-12-27T13-10-43-655Z.png) 与 [点击 Reset 后第 2 页](task019-display-reset-page2-2026-12-27T13-10-50-569Z.png) 均已截图留证，确认显示 `Selection reset` 且第 2 页展示 `Wall 11`–`Wall 20`。
