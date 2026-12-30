# v1 实施计划

开发步骤已实现，验证步骤须完成全部 AC 和合并后勾选，受阻项见 [v1 报告](reports/v1-report.md)。按编号依次执行，前端命令位于 frontend，其他命令在根目录。首版无需历史迁移，状态与绑定需核对项目契约。进度见 [追溯矩阵](traceability.md)。

## TASK-001 工程与检查工具

依赖 无，预计 2–4 小时。

- [x] 建立 Wails 入口和前端资源嵌入，补齐 ESLint 与 Vitest，验证桌面启动及无桥接提示。
- [ ] 验证命令 `pnpm lint`、`pnpm test`、`wails build`，附构建日志和窗口截图。
- _需求: v1.REQ-001-AC-001、v1.REQ-001-AC-002
- _测试类型: Manual §10、Unit §2

## TASK-002 屏幕识别

依赖 TASK-001，预计 2–4 小时。

- [x] 读取完整物理矩形和设备标识，检查空列表、过期布局和枚举顺序。
- [ ] 验证命令 `go test ./internal/desktop/...`，附实机只读枚举与异常断言。
- _需求: v1.REQ-001-AC-001、v1.REQ-001-AC-002
- _测试类型: Manual §10、Unit §2

## TASK-003 图片与合成

依赖 TASK-002，预计 2–4 小时。

- [x] 校验格式和尺寸，实现五种缩放、裁剪和负坐标合成。
- [ ] 验证命令 `go test ./internal/wallpaper/...`，附双 4K 边界像素与混合布局测试。
- _需求: v1.REQ-002-AC-002、v1.REQ-003-AC-002、v1.REQ-004-AC-001、v1.REQ-004-AC-002
- _测试类型: Unit §2

## TASK-004 应用与恢复

依赖 TASK-003，预计 2–4 小时。

- [x] 验证快照契约、读写配置，互斥提交目标屏或整图，失败回滚，恢复已应用状态。
- [ ] 验证命令 `go test ./...`，附临时配置往返、错误路径与人工应用记录。
- _需求: v1.REQ-005-AC-001、v1.REQ-005-AC-002、v1.REQ-006-AC-001
- _测试类型: Manual §10、Unit §2

## TASK-005 React 控制台

依赖 TASK-004，预计 2–4 小时。

- [x] 接入真实快照与文件选择，维护独立预览和手动提交，校验桥接参数。
- [ ] 验证命令 `pnpm test`、`pnpm exec tsc --noEmit`，附左右屏单选、取消和空提交回归截图。
- _需求: v1.REQ-001-AC-001、v1.REQ-001-AC-002、v1.REQ-002-AC-001、v1.REQ-002-AC-002、v1.REQ-003-AC-001、v1.REQ-005-AC-001、v1.REQ-005-AC-002、v1.REQ-006-AC-001
- _测试类型: Manual §10、Unit §2、E2E §4

## TASK-006 在线图库

依赖 TASK-005，预计 2–4 小时。

- [x] 接入三种图片来源，处理缓存、来源署名、授权、超时与限流。
- [ ] 验证命令 `go test ./internal/gallery/...`，附真实查询及缺密钥、异常响应记录。
- _需求: v1.REQ-007-AC-001、v1.REQ-007-AC-002
- _测试类型: Manual §10、Unit §2

## TASK-007 下载管理

依赖 TASK-006，预计 2–4 小时。

- [x] 实现分片、进度、续传和取消，接通目录选择及在线选图。
- [ ] 验证命令 `go test ./...`、`pnpm test`，附字节校验、队列截图和文件定位记录。
- _需求: v1.REQ-008-AC-001、v1.REQ-008-AC-002、v1.REQ-002-AC-001
- _测试类型: Manual §10、Unit §2、E2E §4

## TASK-008 计划调度

依赖 TASK-007，预计 2–4 小时。

- [x] 保存与编辑计划，校验目标和来源，模拟到期并验证草稿隔离。
- [ ] 验证命令 `go test ./...`、`pnpm test`，附计划回归截图及定时测试。
- _需求: v1.REQ-009-AC-001、v1.REQ-009-AC-002
- _测试类型: E2E §4、Unit §2

## TASK-009 托盘与退出

依赖 TASK-008，预计 2–4 小时。

- [x] 接管关闭事件，托盘打开和退出，验证后台调度与资源释放。
- [ ] 验证命令 `go test ./...`、`wails build`，附托盘菜单、关窗调度与退出记录。
- _需求: v1.REQ-009-AC-002、v1.REQ-009-AC-003
- _测试类型: Unit §2、Manual §10

## TASK-010 打包与回归

依赖 TASK-009，预计 2–4 小时。

- [x] 执行全套静态检查、构建及用户旅程，核对真实接口和 AC 证据。
- [ ] 验证命令 `go vet ./...`、`go test ./...`、`pnpm lint`、`pnpm test`、`pnpm build`、`wails build`，附可执行文件、截图、实机清单与未决风险。
- _需求: v1.REQ-001-AC-001、v1.REQ-002-AC-001、v1.REQ-003-AC-001、v1.REQ-004-AC-001、v1.REQ-005-AC-001、v1.REQ-006-AC-001、v1.REQ-007-AC-001、v1.REQ-008-AC-001、v1.REQ-009-AC-003
- _测试类型: Manual §10、E2E §4、Unit §2

## TASK-011 单屏独立应用

依赖 TASK-004、005、008、010，按已确认的单屏规则修订。
- [x] 前端仅提交选图草稿，后端校验目标子集，合并持久化与计划，已有跨屏图保留其余区域。
- [ ] 执行 go test ./...、pnpm test、wails build，保存矩阵、测试结果及 UI 截图。
- _需求: v1.REQ-005-AC-001、v1.REQ-005-AC-002、v1.REQ-006-AC-001、v1.REQ-009-AC-002
- _测试类型: Unit §2、E2E §4、Manual §10

## TASK-012 恢复原始前端页面

按用户要求恢复原版，选用 c518570 为布局与样式基线，保留 Displays，恢复其他页面原组件及原导航。沿用现有 Wails 接口，不更改契约。
- [x] 接回原页面、共享真实图库和草稿，验证下载、定时计划与设置。
- [x] 执行 pnpm test、pnpm lint、pnpm exec tsc --noEmit、wails build 及 Playwright 截图。
- _需求: v1.REQ-003-AC-001、v1.REQ-007-AC-001、v1.REQ-008-AC-001、v1.REQ-009-AC-001
- _测试类型: Unit §2、E2E §4

## TASK-013 统一显示器页

- [x] v1.REQ-003-AC-001、v1.REQ-005-AC-001。复用六页外框，保留双屏操作。Unit、E2E。

## TASK-014 原版控件桌面服务
- [x] 对齐 TASK-005、006、007、008、012。v1.REQ-010-AC-001 至 003。Unit、API、E2E。验证旧配置、重启、目录、收藏、历史与下载记录。

## TASK-015 图片源密钥
- [x] v1.REQ-007-AC-002/003/004，Unit、API、E2E。验证加密恢复、清除回退、连通测试、请求认证和界面脱敏。

## TASK-016 窗口铺满
- [x] v1.REQ-010-AC-001 共用外框覆盖窗口客户区。Unit、E2E 检查窄窗、默认尺寸与宽窗，保持内容区间距。

## TASK-017 单屏修改导致跨屏黑屏
- [x] v1.REQ-005-AC-001/002、v1.REQ-009-AC-002。Unit、API。验证统一 JPEG、无损底图、空路径恢复、回读失败回滚、缓存文件保护。
- [ ] Manual。系统无法提供可靠恢复路径，未执行实机切换。

## TASK-018 跨屏局部更新性能
- [x] v1.REQ-004-AC-001、v1.REQ-005-AC-001/002、v1.REQ-009-AC-002。性能与单元测试。优化跨屏单屏更新，保留 JPEG、无损底图、回读与回滚。

## TASK-019 Display 页图库分页与 Reset 按钮
- [x] v1.REQ-002-AC-003、v1.REQ-003-AC-003。Unit、E2E。抽出 `config/gallery.ts`、`PaginationBar`、`FilterChip`，Display 图库每页 10 条分页展示，顶部新增 `Reset` 按钮复原全部屏幕未应用草稿。

## TASK-020 图片源页来源/标签筛选与每页 15 条分页
- [x] v1.REQ-007-AC-005。Unit、API、E2E。替换动物/夜景标签为壁纸/电影，前后端支持每页 15 条分页查询（`SearchPage` 兼容 `Search`），图片源页常驻来源与常用标签筛选并支持 Bing 本地过滤分页。

## TASK-021 在线壁纸分辨率

- [x] v1.REQ-008-AC-003 后端登记来源尺寸，下载和分配共用选择器，验证不同尺寸互不覆盖。
- [ ] 使用有效 Pixabay 密钥复核真实返回的尺寸。

## TASK-022 系统自动选择与 macOS 多屏
- [x] v1.REQ-011-AC-001 至 003。依次验证平台选择、逐屏事务、桌面依赖和重连。Unit、Integration、Manual。执行 go test -cover ./...、go vet ./...、wails build 与 Windows 交叉编译。
- [ ] v1.REQ-011-AC-004。双屏实际应用、拔插和切换空间人工验证。

## TASK-023 扩充 Bing 热点
- [x] v1.REQ-007-AC-001、005。Unit、API 验证中国区官方每日图与第三方历史索引合并，最多 180 张，按图去重、异常降级、保留本地分页和官方图片地址。

## TASK-024 开发与正式数据隔离
- [x] v1.REQ-012-AC-001、002。Unit、Integration 检查构建标签、状态重启、默认下载目录、密钥和浏览器偏好，再验证 Wails 启动与打包。

## TASK-025 开发版窗口标识
- [x] v1.REQ-012-AC-003。Unit 检查两套构建配置，实测 Windows 窗口标题并用 Playwright 对比开发页面。

## TASK-026 双平台发布
- [x] v1.REQ-013-AC-001、002。Unit 测试版本与摘要，Integration 验证双平台制品、发布及 Cask。见[验收矩阵](ac/TASK-026-AC.md)。
