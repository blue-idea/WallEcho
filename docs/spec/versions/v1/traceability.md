# v1 追溯矩阵

每行关联需求、验收标准和实际证据。未验证的项不得标记完成。

| TASK ID | 任务名称 | REQ / AC | 状态 | 实现文件 | 测试文件 | AC 报告 | 完成日期 |
|---|---|---|---|---|---|---|---|
| TASK-001 | 工程与检查工具 | v1.REQ-001-AC-001、v1.REQ-001-AC-002 | 已验证，待合并 | main.go、wails.json | bridge.test.ts | [矩阵](ac/TASK-001-AC.md) | — |
| TASK-002 | 屏幕识别 | v1.REQ-001-AC-001、v1.REQ-001-AC-002 | 已验证，待合并 | internal/desktop | display_test.go | [矩阵](ac/TASK-002-AC.md) | — |
| TASK-003 | 图片与合成 | v1.REQ-002-AC-002、v1.REQ-003-AC-002、v1.REQ-004-AC-001、v1.REQ-004-AC-002 | 已验证，待合并 | internal/wallpaper | render_test.go、bounds_test.go | [矩阵](ac/TASK-003-AC.md) | — |
| TASK-004 | 应用与恢复 | v1.REQ-005-AC-001、v1.REQ-005-AC-002、v1.REQ-006-AC-001 | 部分受阻 | state.go、internal/desktop | state_test.go、rollback_test.go | [矩阵](ac/TASK-004-AC.md) | — |
| TASK-005 | React 控制台 | v1.REQ-001-AC-001、v1.REQ-001-AC-002、v1.REQ-002-AC-001、v1.REQ-002-AC-002、v1.REQ-003-AC-001、v1.REQ-005-AC-001、v1.REQ-005-AC-002、v1.REQ-006-AC-001 | 部分受阻 | frontend/src/Console.tsx | Console.test.tsx、workspace.test.tsx | [矩阵](ac/TASK-005-AC.md) | — |
| TASK-006 | 在线图库 | v1.REQ-007-AC-001、v1.REQ-007-AC-002 | 部分受阻 | gallery.go、internal/gallery | gallery_test.go、contracts_test.go | [矩阵](ac/TASK-006-AC.md) | — |
| TASK-007 | 下载管理 | v1.REQ-008-AC-001、v1.REQ-008-AC-002、v1.REQ-002-AC-001 | 已验证，待合并 | download.go、DownloadsPage.tsx | download_integration_test.go、download_test.go、workspace.test.tsx | [矩阵](ac/TASK-007-AC.md) | — |
| TASK-008 | 计划调度 | v1.REQ-009-AC-001、v1.REQ-009-AC-002 | 已验证，待合并 | schedule.go、SchedulePage.tsx | schedule_test.go、workspace.test.tsx | [矩阵](ac/TASK-008-AC.md) | — |
| TASK-009 | 托盘与退出 | v1.REQ-009-AC-002、v1.REQ-009-AC-003 | 部分受阻 | tray_windows.go | tray_test.go | [矩阵](ac/TASK-009-AC.md) | — |
| TASK-010 | 打包与回归 | v1.REQ-001-AC-001、v1.REQ-002-AC-001、v1.REQ-003-AC-001、v1.REQ-004-AC-001、v1.REQ-005-AC-001、v1.REQ-006-AC-001、v1.REQ-007-AC-001、v1.REQ-008-AC-001、v1.REQ-009-AC-003 | 部分受阻 | build/bin/Wallpaper.exe | visual_test.go 与全量套件 | [矩阵](ac/TASK-010-AC.md) | — |
| TASK-011 | 单屏独立应用 | v1.REQ-005-AC-001、v1.REQ-005-AC-002、v1.REQ-006-AC-001、v1.REQ-009-AC-002 | 自动验证通过，实机写入待验 | Console.tsx、state.go、schedule.go、internal/desktop、internal/wallpaper | workspace.test.tsx、partial_test.go、rollback_test.go、schedule_test.go | [矩阵](ac/TASK-011-AC.md) | — |
| TASK-012 | 恢复原始前端页面 | v1.REQ-003-AC-001、v1.REQ-007-AC-001、v1.REQ-008-AC-001、v1.REQ-009-AC-001 | 布局回归通过 | App.tsx、AppShell、desktop-store.tsx | original-pages.test.tsx、workspace.test.tsx、visual_test.go | [矩阵](ac/TASK-012-AC.md) | — |
| TASK-013 | 统一六页外框 | v1.REQ-003-AC-001、v1.REQ-005-AC-001 | 通过 | App.tsx、Console.tsx | original-pages.test.tsx | [矩阵](ac/TASK-013-AC.md) | — |
| TASK-014 | 原版控件桌面服务 | v1.REQ-010-AC-001 至 003 | 自动验证通过，实机待验 | library.go、download.go、state.go、desktop-store.tsx | library_test.go、download_integration_test.go、workspace.test.tsx | [矩阵](ac/TASK-014-AC.md) | — |
| TASK-015 | 图片源密钥与连通测试 | v1.REQ-007-AC-002/003/004 | 自动验证通过，两家有效密钥待验 | source_keys_windows.go、internal/gallery、source-settings.tsx | source_keys_test.go、workspace.test.tsx、visual_test.go | [矩阵](ac/TASK-015-AC.md) | — |
| TASK-016 | 窗口铺满 | v1.REQ-010-AC-001 | 通过 | app-shell.tsx | original-pages.test.tsx、Playwright | [矩阵](ac/TASK-016-AC.md) | — |
| TASK-017 | 单屏修改导致跨屏黑屏 | v1.REQ-005-AC-001/002、v1.REQ-009-AC-002 | 隔离验证通过，真实写入待验 | state.go、internal/desktop | partial_test.go、rollback_test.go、diagnostic_windows_test.go | [矩阵](ac/TASK-017-AC.md) | — |
| TASK-018 | 跨屏局部更新性能 | v1.REQ-004-AC-001、v1.REQ-005-AC-001/002、v1.REQ-009-AC-002 | 隔离基准通过 | state.go、preview_cache.go、internal/wallpaper/render.go | span_bench_test.go、partial_test.go | [矩阵](ac/TASK-018-AC.md) | — |
| TASK-019 | Display 页图库分页与 Reset 按钮 | v1.REQ-002-AC-003、v1.REQ-003-AC-003 | 自动验证与视觉回归通过 | Console.tsx、desktop-store.tsx、pagination-bar.tsx、filter-chip.tsx、config/gallery.ts | pagination-bar.test.tsx、Console.test.tsx、workspace.test.tsx、visual_test.go | [矩阵](ac/TASK-019-AC.md) | 2026-12-27 |
| TASK-020 | 图片源页来源/标签筛选与每页 15 条分页 | v1.REQ-007-AC-005 | 自动验证与视觉回归通过，线上有效密钥待验 | config/config.go、internal/gallery、gallery.go、source-browser.tsx、wallpapers.ts | contracts_test.go、gallery_test.go、source-browser.test.tsx、workspace.test.tsx、visual_test.go | [矩阵](ac/TASK-020-AC.md) | 2026-12-27 |
| TASK-021 | 在线壁纸分辨率 | v1.REQ-008-AC-003 | 自动验证通过，Pixabay 线上待验 | internal/gallery、gallery.go、state.go、resolution-dialog.tsx | resolution_test.go、workspace.test.tsx | [矩阵](ac/TASK-021-AC.md) | 2026-12-28 |
TASK-022 | v1.REQ-011-AC-001 至 004 | ac/TASK-022-AC.md | reports/TASK-022-report.md
| TASK-023 | Bing 热点历史 | v1.REQ-007-AC-001、005 | 联网与分页验证通过 | config/config.go、internal/gallery/bing.go | contracts_test.go、gallery_test.go、source-browser.test.tsx | [矩阵](ac/TASK-023-AC.md) | 2026-12-29 |

| TASK-024 | 数据隔离 | v1.REQ-012-AC-001、002 | Windows 验证通过 | config、main.go、state.go、frontend/src/config/storage.ts | isolation_test.go、production_test.go、storage.test.ts | [矩阵](ac/TASK-024-AC.md) | 2026-12-29 |

| TASK-025 | 开发窗口标识 | v1.REQ-012-AC-003 | Windows 实测通过 | config、main.go | TestWindowTitle | [矩阵](ac/TASK-025-AC.md) | 2026-12-29 |
| TASK-026 | 双平台发布 | v1.REQ-013-AC-001、002 | 已发布，跨版本升级待实测 | update.go、release.yml | TestUpdate、Homebrew | [矩阵](ac/TASK-026-AC.md) | 2026-12-30 |
