# TASK-014 回归记录

新测试先因没有 SetFolder、ToggleFavorite、SetPreference 与 scanBound 失败。前端测试初次无法读取已收藏的图片。补齐后通过 11 个前端测试及全部 Go 测试。pnpm lint、pnpm exec tsc --noEmit、go vet ./...、wails build 通过。

本机 Wails 已通过 GetState 只读确认新增字段和方法。Playwright 读取双 4K 布局并隔离个人图库，[第一次](shell-verified-2026-12-27T10-20-28-672Z.png)与[第二次](shell-final-2026-12-27T10-20-44-975Z.png)显示器页[像素差](shell-diff.png)为零。写操作采用临时目录和测试适配器，未改实际桌面。自动审批拒绝额外隐藏实例，未执行独立实例的原生对话框、资源管理器、托盘及真实桌面写入联测。Unsplash 和 Pixabay 真实密钥查询待验。

前端行覆盖率 75.64%，分支 59.49%，未达目标。Go 主包语句覆盖率 80.1%，desktop 72.6%，gallery 90.8%，wallpaper 90.2%。未合并主分支。
