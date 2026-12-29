# TASK-021 · 在线壁纸分辨率

| v1.REQ-008-AC-003 验收项 | 状态 | 证据 |
|---|---|---|
| 尺寸、链接、长宽比与去重 | PASS | TestSourceResolutions，Bing、Unsplash 及 Pixabay 两类权限 |
| 按尺寸入库、恢复收藏、拒绝错误尺寸 | PASS | TestResolutionDownloads、TestDownloadLifecycle |
| 下载和分配共用选项、取消及目标预览 | PASS | workspace.test.tsx、[视觉回归与报告](../reports/resolution-report.md) |
| Pixabay 实际图片 | BLOCKED | 本机未配置密钥 |
