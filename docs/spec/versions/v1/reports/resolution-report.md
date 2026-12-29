# TASK-021 在线图片分辨率回归

2026-12-28 · v1.REQ-008-AC-003

首次运行发现搜索结果缺少尺寸，下载时会接受尺寸错误的占位图，前端没有分辨率对话框。加入来源适配、版本登记与尺寸校验后复测通过。全量回归发现旧尺寸可能残留，已改为从当前登记的后端数据刷新。

- PASS · Go 全量测试及 go vet。语句覆盖率为主包 81.2%、图库 75.8%、桌面 61.8%、壁纸 90.5%。
- PASS · Vitest 6 个文件共 27 项，V8 语句覆盖率 77.41%。TypeScript、变更文件 ESLint 和前端构建通过。Vite 提示主包超过 500 kB。
- PASS · Bing 真实搜索后下载至临时目录，确认 3840×2160、1920×1200、1920×1080、1366×768、1280×720。该样图 2560×1440 地址返回 404，未加入选项。
- PASS · Unsplash 样图实际响应头部解码得到 7360×4912、3840×2563、2560×1709、1920×1281、1280×854，全部与选项一致。使用[官方尺寸参数](https://unsplash.com/documentation#dynamically-resizable-images)。
- BLOCKED · 未配置 Pixabay 密钥。按[官方接口](https://pixabay.com/api/docs/)构造受控响应，验证基础链接、高分辨率链接和非法域名，不向外部服务发送测试密钥。

Playwright MCP 在隔离桌面接口上使用临时蓝色 PNG，验证手动下载 1920×1080 后，分配选择框仅标记该版本正在下载。未改动真实系统壁纸。

[基线](resolution-baseline.png) · [下载选项](resolution-download.png) · [分配选项](resolution-assign.png) · [基线与下载弹窗差异](resolution-diff.png)
