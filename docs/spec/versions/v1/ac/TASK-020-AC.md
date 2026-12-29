# TASK-020 图片源页来源/标签筛选与每页 15 条分页

| 验收项 | 测试 | 结果 |
|---|---|---|
| v1.REQ-007-AC-005（标签替换与筛选 UI） | `source-browser.test.tsx` 验证常驻三个来源（Bing/Unsplash/Pixabay）和 10 个常用标签（包含 Wallpaper、Movie，不含 Animal、Night），支持单选标签与关键词组合查询、切换重置页码 | PASS |
| v1.REQ-007-AC-005（后端分页与兼容契约） | `internal/gallery/contracts_test.go`、`gallery_test.go` 验证 `per_page=15`、`total`/`totalPages` 解析与 100 页封顶、`App.SearchPage` 域名过滤与 `App.Search` 向后兼容 | PASS |
| v1.REQ-007-AC-005（Bing 本地过滤分页） | `source-browser.test.tsx` 验证选中 Bing 时按关键词/标签本地过滤并按每页 15 条分页 | PASS |
| v1.REQ-007-AC-005（线上真实密钥联调） | 缺少 Unsplash / Pixabay 线上有效密钥 | BLOCKED（使用测试传输层与 Playwright 模拟桥接完成验证） |

[报告](../reports/TASK-020-report.md)
