# 协作与验收

中文交流、注释和测试描述。界面沿用现有国际化机制，新增文案提供英文，错误与日志使用英文。
本地 main 为主分支，每个任务独立分支，提交关联任务号，验收通过后合并。2026-12-27 经用户确认，按根目录 AGENTS.md 启用 Husky 和 lint-staged，仍不配置远程 CI。允许连续使用独立任务分支并集中记录受阻验收项。
先执行失败测试，再实现并重构。使用 Go 测试、Vitest 和 Testing Library，Playwright 回归需截图。Windows 实机单独验证，自动测试禁止修改真实壁纸。
前端在 frontend 执行 pnpm lint、pnpm exec tsc --noEmit、pnpm test 和 pnpm build。后端执行 go test ./...、go vet ./... 和 wails build。记录实际输出，受阻项标明 BLOCKED 和原因。
复用已有模块，配置集中在 config 目录。环境密钥和本机测试资料不得提交。
