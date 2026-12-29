# 图片源分配与控制台预览回归

2026-12-28 · TASK-007 · v1.REQ-002-AC-001、v1.REQ-003-AC-003

选择本地图后再分配尚未入库的在线图。修复前 Unsplash 与 Pixabay 两条组件测试均在检查应用按钮时失败，控制台仍可提交原草稿。现在通过屏幕 ID 关联待下载图片，先显示缩略图和下载状态，入库后使用原图预览。等待期间禁用应用，失败后保留目标供重试，重置、取消或改选会解除关联。

| 验证 | 结果 |
|---|---|
| React Testing Library 与 Vitest | PASS · 三个来源正常完成、失败后重试、重置、改选共 6 个场景。全量 26 项通过，V8 语句覆盖率 76.54%。 |
| Playwright MCP | PASS · 使用隔离的桌面接口和红蓝 PNG，1140 × 790。[修复前](assignment-baseline.png)、[下载中](assignment-pending.png)、[差异图](assignment-diff.png)、[已就绪](assignment-ready.png)。 |
| TypeScript、变更文件 ESLint、前端构建 | PASS · Vite 提示主包超过 500 kB。 |
| 真实图库及 Windows 桌面 | BLOCKED · 本机未配置 Pixabay 密钥，未执行双来源实机对照。自动化未修改系统壁纸。 |
