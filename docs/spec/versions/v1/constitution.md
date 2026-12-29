# Windows 多屏壁纸项目宪法

2026-12-29 经确认新增 macOS 目标，使用 AppKit 与钥匙串，原系统专用约束限定 Windows。

v1 · 2026-12-27

## 工程约束

使用 Wails 2.13 和 Go 1.26 构建 Windows 10/11 桌面应用，复用 frontend 的 React 19 与 Vite 8。采用 Node 26、pnpm 11、严格 TypeScript 和依赖锁定，详见 [技术基线](../../steering/tech-stack.md)。

## 安全与隐私

仅允许处理经校验的图片路径。解码前检查图片尺寸，限制资源消耗，应用操作互斥。优先使用本机当前用户 DPAPI 加密的图库密钥，缺省读取环境变量，忽略 .env 文件。当前无数据库和公网服务，行级权限和公网限流不适用。

## 质量与变更

遵循[协作与验收](../../steering/project-rules.md)及[编码规范](../../steering/style-guide.md)。任务分支执行 TDD、静态检查、构建及分层测试，自动化不得更改用户壁纸。定稿后修订需事先说明原因、取得确认并在文首记录变更。

## 文档职责

项目级规则与完整契约由[索引](../../README.md)管理。版本内 requirements.md 定义需求与验收标准，design.md 说明技术方案与契约差异，analysis-report 按日期记录审查，tasks.md 拆分工作，traceability.md 关联需求和证据，ac 与 reports 分别存放验收矩阵和测试报告。
