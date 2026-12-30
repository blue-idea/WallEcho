# Windows 多屏桌面设计

v1 · 2026-12-27 · 已定稿

## 项目结构

```text
main.go、app.go       Wails 启动和绑定
config/               资源上限、来源配置
internal/
  desktop/            Windows 显示器、壁纸与托盘
  wallpaper/          图片校验、缩放、合成
  gallery/            在线来源、下载队列
  state/              配置与本地文件
  scheduler/          定时计划
frontend/src/         React 页面、组件、桌面状态
```

## 架构概览

```mermaid
flowchart LR
  UI[React] <-->|Wails| App[Go 应用服务]
  Tray[托盘] --> App
  App --> Gallery[图库与下载]
  Gallery --> Providers[Bing / Unsplash / Pixabay]
  App --> Store[本地状态与图片]
  Timer[计划调度] --> Apply[应用服务]
  App --> Apply
  Apply --> Store
  Apply --> Render[合成器]
  Apply --> Win[Windows 桌面]
```

## 核心数据流

```mermaid
flowchart TD
  A[启动或刷新] --> B[物理屏幕布局与已成功分配]
  B --> C[选图及逐屏预览]
  C -->|手动应用| D[获取互斥锁并复核屏幕与图片]
  T[计划到期] -->|仅提交目标屏新图| D
  D --> E[平移坐标并逐屏绘制]
  E --> F[写入目标文件]
  F --> G[按设备更新或合成跨屏整图]
  G -->|成功| H[保存配置并通知界面]
  G -->|失败| I[恢复原设置并报告]
```

## 技术选型

| 层 | 选择 | 理由 |
|---|---|---|
| 窗口 | Go 1.26、Wails 2.13、原生托盘 | 沿用 React 并管理进程生命周期 |
| 前端 | React 19、TypeScript、现有 Context 和 reducer | 保留页面路由、主题与国际化，区分草稿和已应用快照 |
| 桌面 | Windows 显示配置与 IDesktopWallpaper | 按物理布局绘制，按目标范围选择逐屏更新或整图合成 |
| 图像 | Go image、x/image/draw | 共用裁剪及缩放规则 |
| 数据与网络 | 本地 JSON、Go HTTP 客户端 | 配置量小，集中管理请求和密钥 |

## 显示与应用

在固定系统线程的每显示器 DPI 上下文中获取活动屏幕完整矩形，匹配设备路径，按路径关联草稿，按坐标绘制。关闭重复模拟窗口按钮或接入原生窗口操作。对每次应用复核标识、尺寸和位置。以最小 left、top 为原点，画布延伸到最大 right、bottom。使用黑色填充空隙，逐屏裁剪。填充取居中等比裁剪，适应保留黑边，拉伸覆盖目标，居中按原尺寸裁边，平铺以各屏左上角为起点。预览缩小实际渲染结果。

全部选中时按 JBS 思路合成单张 JPEG，保留旧文件。参考文档未确认 tile 与 stretch 的生效路径，Windows 10/11 拟采用 [跨屏模式](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/ne-shobjidl_core-desktop_wallpaper_position) 和 [空显示器标识的全局设置](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-idesktopwallpaper-setwallpaper)。提交前记录原位置模式和壁纸，先准备新配置，桌面更新后替换配置。失败时回滚并报告恢复是否成功。无法保存可恢复状态时停止；外部程序并发改动和系统拒绝回滚需实机验证。

## 运行与调度

关窗隐藏，托盘提供显示和退出。托盘创建失败时保留可见退出入口。退出取消网络请求、停止调度并释放图标。计划按已导入图片来源循环选图，仅修改绑定屏幕。到期与手动提交互斥，忙时跳过本轮。重新启动从当前时间计算下一次执行。

下载到同目录独占分片，暂停取消请求，恢复校验内容标识及响应范围，无法安全接续则重新下载。成功校验后改名，避免覆盖用户文件。下载完成后可离线使用，直接分配远程图片时先下载再预览。

## 安全性

仅当前 Windows 用户本地运行，无外部登录或监听端口。后端只接受原生选取的文件和可信图片标识。限制 HTTPS 目标和重定向，设置请求超时。建议单图上限 64 MiB、解码及画布各 6400 万像素，分配内存前校验尺寸和乘积，逐张处理。密钥不进入前端、配置及日志。

## 数据库设计与接口设计

无需数据库，参见[数据契约](../../contracts/data.md)和[接口契约](../../contracts/api.md)。

## 单屏应用修订 · TASK-011

v1.REQ-005 和 009 经用户确认允许只提交目标屏。UI 传完整屏幕布局和已选图的修改项，调度仅传计划绑定项。普通桌面按目标设备调用 SetWallpaper，不改全局显示模式。已有跨屏图时读取原图并在物理画布上覆盖目标矩形，用无损 PNG 保存内部底图，统一向 Windows 提交 JPEG，读取失败则停止。仅在提交成功后合并 applied，失败回滚。旧版完整提交仍有效，screenFiles 仅供后端管理临时渲染文件，无需迁移。

## 契约变更

首版 baseline 为空，无旧数据迁移。前端原演示记录不导入。下表编号均指 v1 对应需求的全部 AC。

| REQ | 从演示状态到真实数据 | 请求和响应核对 |
|---|---|---|
| 001–004 | 静态屏幕变为 Display，逐屏草稿转 Assignment | GetState、PickImage、Preview 校验设备键、物理尺寸及五种模式 |
| 005–006 | 内存分配变为已提交 State | Apply 与重启快照核对分配和失败回滚，文件路径不对外暴露 |
| 007–008 | 样例图片与进度变为 Picture、Download | Search 与下载操作核对来源、标识、字节和状态转换 |
| 009 | 示例计划变为持久 Plan | 保存、删除和事件刷新核对间隔、屏幕、来源与执行结果 |

## 测试工具选型

Go testing、Vitest、Testing Library、Playwright。

## 在线来源

Bing 展示每日列表。Pixabay 使用设置页密钥或 PIXABAY_API_KEY，按[官方要求](https://pixabay.com/api/docs/)缓存相同请求 24 小时。遵循 [Unsplash 指南](https://help.unsplash.com/en/articles/2511257-guideline-replicating-unsplash)，用户已确认拥有适用授权，在设置页配置或提供 UNSPLASH_ACCESS_KEY 时启用对应搜索，展示作者与来源，按要求记录下载。未启用时提供官网入口和本地导入。

## TASK-013、014 设计复审
用户确认复用 AppShell，保留多屏编辑区。Go 原子保存收藏、最近 40 条成功分配、完成记录、窗口样式、目录与新计划间隔。语言、主题沿用 WebView 本地偏好。扫描只读取当前层常规图片，过滤链接、损坏文件及重复路径。解绑停止导入，保留已导入资产。旧配置按缺省值加载。计划、手动应用共用历史提交。

## TASK-015 图片源配置与复审
密钥按来源单独用 Windows 当前用户 DPAPI 保护，临时文件只写密文，再替换正式文件。绑定来源作为额外熵。读取失败提示重存或清除，不以旧环境值掩盖损坏。测试走真实查询且绕开缓存。复审 TASK-006 查询、TASK-007 下载跟踪、TASK-014 设置，重新读取有效配置，保留第三方地址限制。

## TASK-017 单屏黑屏复审

影响 TASK-004/008/011。多个屏幕共用一张跨屏图。Windows 已处于跨屏时不重复切换模式。若全部设备路径为空，只在系统 Wallpaper 路径与应用最后提交的文件一致时将该文件用于局部更新。成功后回读设备与模式，异常回滚。保留上一代系统文件，清理更旧文件时避开 Windows 缓存引用。手动与计划共用逻辑，独立壁纸模式仍只修改目标设备。

## TASK-019 Display 页图库分页与 Reset

集中管理前端分页常量（`DISPLAY_LIBRARY_PAGE_SIZE = 10`、`SOURCE_SEARCH_PAGE_SIZE = 15`、`SOURCE_SEARCH_MAX_PAGE = 100`）于 `frontend/src/config/gallery.ts`，抽出公共 `<PaginationBar>`（统一使用 `<button type="button">` 规避 HashRouter 冲突，单页时隐藏避免影响 `navigation` 语义）和 `<FilterChip>` 供 Display、Sources 与 Library 复用。`desktop-store.tsx` 暴露 `hasPending` 与 `resetDrafts()`，并通过纯函数 `hasUnappliedChanges` 逐屏对比草稿与 `applied` 基准（含 `wallpaperId`、`fillMode` 与待下载自动分配）控制 Reset 按钮状态。

## TASK-020 图片源页筛选与分页查询

后端 `config/config.go` 集中定义 `SourceSearchPageSize = 15` 与 `SourceSearchMaxPage = 100`。`internal/gallery` 新增 `QueryPage` 解析 Unsplash `total`/`total_pages` 与 Pixabay `totalHits` 并封顶至 100 页，原 `Query` 复用 `QueryPage`。`gallery.go` 新增绑定 `SearchPage` 返回 `SearchResult`，原 `Search` 保持向后兼容并复用 `SearchPage`。前端常用标签定义在 `wallpapers.ts` 与 `config/gallery.ts`，将 `tag.animal`/`tag.night` 替换为 `tag.wallpaper`/`tag.movie`；图片源页常驻来源与标签筛选，Bing 走本地过滤分页，Unsplash/Pixabay 走 `SearchPage`（若宿主未提供则优雅回退 `Search`）。

## TASK-021 在线壁纸分辨率

来源适配层登记可信尺寸，默认尺寸沿用原 ID，其他版本使用独立标识。Bing 使用已验证的文件后缀，Unsplash 使用服务端等比缩放并保留跟踪参数，Pixabay 只使用返回的受信任链接。下载和分配共用选择框，只有一个尺寸时直接使用。入库前核对长边，短边允许一像素取整差异。每个版本独立续传和入库。

## TASK-022 · 2026-12-29 macOS 扩展

```mermaid
flowchart LR
  Apply[手动与计划] --> Prepare[校验布局和渲染]
  Prepare -->|windows| COM[原有 Windows 事务]
  Prepare -->|darwin| UUID[逐屏文件与 UUID]
  UUID --> AppKit[主线程 NSWorkspace]
  AppKit --> Save[保存或尝试回滚]
```

| 选择 | 原因 |
|---|---|
| Go 平台文件和 cgo | 按构建目标隔离系统依赖，直接调用 AppKit |
| 单屏预渲染 | 五种填充复用预览，混合 Retina 无需拼图 |
| macOS 钥匙串和 Finder | 替代 DPAPI 与 Explorer，关窗退出，运行中保留计划 |

契约变更对应 REQ-011。沿用 v1 的 screenFiles 和 applied，无迁移。Windows 语义不变。Mac 使用 UUID、按最大倍率换算的预览坐标及独立像素尺寸，刷新重新枚举。回读仅供诊断，动态桌面不保证可恢复，不扩展全景和所有空间。

## TASK-024 · 数据目录

Wails production 构建使用同级 Wallpaper-Production 目录和独立的图库变量前缀。其余构建保留 Wallpaper。状态、缓存、渲染图与凭据沿用同一配置根目录。Vite 正式构建为主题和语言存储键添加前缀。用户主动选择的外部文件夹和系统桌面仍由系统共享。

TASK-025 沿用数据目录的构建标签，在 config 中提供原生窗口标题，保持网页路由标题不变。

## TASK-026
使用 GitHub 最新发布接口、固定资产路径及 SHA-256，原生弹窗确认，退出后替换。
