# TASK-024 · Windows 验证

- 红灯阶段，正式构建仍返回开发下载目录和两个开发变量，前端缺少隔离模块。
- `go test -tags dev -cover ./...` 和 `go test -tags production -cover ./...` 均通过。主包语句覆盖率均为 80.3%。补强重启断言后分别重新运行对应标签下的专项测试通过。go vet 通过。
- Vitest 7 个文件 36 项通过。V8 行覆盖率 81.52%，分支 71.09%。tsc 与 ESLint 通过。
- `wails dev` 拉起 Wallpaper-dev 窗口，`wails build` 生成 Wallpaper.exe。go version -m 分别确认 dev 和 production 标签。
- Playwright MCP 对 localhost:8080 开发首页连续截图，build/bin/TASK024-diff.json 记录两张 PNG 文件名及零像素差异。仅验证同版稳定性。
- 使用临时目录验证保存和重新加载。本机原目录未发现 state.json。未修改系统壁纸，未实测 macOS。
