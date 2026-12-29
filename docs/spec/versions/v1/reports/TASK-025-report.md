# TASK-025 Windows 验证

新增 TestWindowTitle 后两套标签均因缺少 WindowTitle 编译失败。实现后专项测试通过。并行打包期间 frontend/dist 被重建，正式版测试一度无法嵌入资源，打包结束后复测通过。go test -tags dev -cover . 与 go test -tags production -cover . 主包语句覆盖率均为 80.3%。go vet ./... 通过。

运行 wails dev 与 wails build 生成的正式程序，通过 Get-Process 核对 MainWindowTitle，见 build/bin/TASK025-titles.txt。Playwright MCP 对比开发首页与 TASK-024 基线，文件完全相同，见 build/bin/TASK025-diff.json。截图不含原生标题栏。未实测 macOS。
