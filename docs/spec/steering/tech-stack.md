# 技术基线

目标 Windows 10/11。Go 1.26 与 Wails 2.13，前端使用 frontend 中的 React 19、TypeScript 5、Vite 8 和 Tailwind CSS。
Node 26、pnpm 11，提交 pnpm-lock.yaml、go.mod 和 go.sum，前端按冻结锁文件安装。新增依赖优先稳定版。
保持 strict，新增代码禁止 any 和不安全断言，unknown 输入校验后收窄。测试与构建见 project-rules.md。
2026-12-29 经确认扩展 macOS，平台规则见 TASK-022，Windows 约束保持。
