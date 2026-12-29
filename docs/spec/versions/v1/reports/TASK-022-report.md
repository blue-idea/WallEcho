# TASK-022 · 2026-12-29

按用户确认在当前目录工作，未初始化 Git。基于 macOS 参考文档、v1 宪法和需求、设计、任务、steering、两份契约及测试策略。Sequential Thinking 与 Context7 MCP 不可用，接口依据本机 Xcode SDK 头文件和项目锁定的 Wails 源码核对。

## 红绿记录

初始 desktop 在 Darwin 无可编译文件。新增全选测试与枚举测试后，依次修正平台缺失、主屏布尔序列化、Retina 预览重叠。重连测试先因缺少实现失败，空文件列表测试先错误提交，已补上校验。前端初次关闭返回 hide，修复后 Mac 退出、Windows 隐藏。两项定时提示回归改为手动推进虚拟时钟，保持 5 秒断言。

## 自动验证

- 本机 macOS arm64 只读枚举两台 6016×3384，主副屏预览原点分别为 (0,0)、(6016,0)。混合倍率按最大倍率投影坐标，可能出现额外间隔。
- go vet ./... 和 go test -coverprofile=/tmp/wp-verified.out ./... 通过。总语句覆盖率 78.0%，主包 80.6%，desktop 62.9%，gallery 75.8%，wallpaper 渲染 91.9%。Windows amd64 使用 go build -tags production 交叉编译，go test -c 分别编译主包和 internal 下的测试，未执行 Windows 测试。
- frontend 执行 pnpm exec vitest run --coverage，6 个文件 33 项通过，语句 78.32%，分支 70.90%，行 81.48%。pnpm exec tsc --noEmit、pnpm lint、pnpm build 成功。
- Playwright MCP 在 localhost:8080 以 1280×800 检查浏览器无桌面桥接提示。热更新时一次截图为空，重新导航后用 [基线](TASK-022-baseline-2026-12-29T05-11-39-230Z.png) 和 [当前截图](TASK-022-reload-2026-12-29T05-12-56-974Z.png) 比较，[差异图](TASK-022-diff.png) 有 1047 个变化像素，提示文字改为跨平台描述。
- wails build -s 复用已构建前端，生成 Apple Silicon 应用，codesign --verify --deep --strict 成功。链接器提示重复的 -lobjc，已忽略重复项。Windows 产物为 x86-64 GUI EXE。

## 人工验收 BLOCKED

项目禁止自动更改真实壁纸。浏览器截图不覆盖原生桌面效果。Windows 实机、Mac 原生写入与回滚、硬件拔插、多空间均待验证。关闭镜像与“在所有空间显示”，分别选红蓝图，全选应用，再单改副屏，交换排列并拔插检查 UUID 绑定。切换空间观察范围，确认关闭应用后计划停止。未达到高风险模块覆盖率目标，保持待验收。
