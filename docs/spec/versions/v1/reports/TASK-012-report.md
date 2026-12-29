# TASK-012 原始布局验证

从 c518570 独立导出 frontend。在 1140 × 790 下使用相同下载路径，比较[原版设置](original-ui-settings-2026-12-27T09-55-27-208Z.png)与[修复版设置](original-ui-repeat-2026-12-27T09-56-21-732Z.png)。两份 PNG 的 SHA-256 一致，TestVisual 检查[像素差异](original-ui-diff.png)。其余页面检查原组件样式类和路由，未做逐像素断言。

Playwright 使用隔离的空图库和真实双屏信息。进入 [Sources](ui-sources-2026-12-27T09-56-13-019Z.png)，Bing 实际返回 8 张可渲染图片。依次访问 Library、Auto Switch、Downloads 和 Settings。没有修改桌面。

原测试起初因缺少原导航失败。接回原组件后 pnpm test 通过 10 项，ESLint、TypeScript、go vet、Go 测试及 wails build 通过。前端覆盖率抽测行 72.75%，分支 55.59%，低于项目目标。真实密钥查询和系统目录选择未复验。设置中的本地目录绑定仍为会话状态，不会自动扫描文件夹。
