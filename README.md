# WallEcho

## 安装和升级

Windows x64 从 [GitHub Releases](https://github.com/blue-idea/WallEcho/releases/latest) 下载 `WallEcho.exe`，放到当前用户可写的目录运行。macOS 可解压 `WallEcho-macOS.zip`，将应用移到“应用程序”，或通过 Homebrew 安装。

```sh
brew install --cask blue-idea/tap/wallecho
brew update && brew upgrade --cask --greedy wallecho
```

正式发布包启动后检查 GitHub 最新稳定版。确认后下载、校验 SHA-256 并重启，请先保存工作。Homebrew 用户也可以拒绝提示并通过上面的命令升级。Windows 包未签名，macOS 通用包采用本地签名，未经 Apple 公证，系统可能阻止启动。校验值见发布页的 `SHA256SUMS`。

从源码构建前执行 `go run ./tools/icon`。发布时推送 `v主版本.次版本.修订号` 标签，由 Actions 注入版本、生成双平台产物并发布。之后用 macOS 压缩包的 SHA-256 更新 tap 中的 `Casks/wallecho.rb`。

Windows 10/11 和 macOS 多屏壁纸工具。构建时根据目标系统自动选用 Windows COM 或 macOS AppKit，标题栏样式不影响壁纸设置。使用 Go、Wails 2 和 frontend 中的 React 界面。Windows 需要 WebView2 运行时。

## 数据隔离

在项目根目录直接运行 `wails dev`。开发版窗口标题为 `[DEV] Wallpaper`，保留现有数据，正式版由 `wails build` 生成，首次使用时独立初始化。无需迁移、复制文件或设置启动参数。

| 环境 | Windows 配置目录 | macOS 配置目录 | 默认下载目录 |
|---|---|---|---|
| 开发 | `%APPDATA%\Wallpaper` | `~/Library/Application Support/Wallpaper` | `~/Pictures/Wallpaper` |
| 正式 | `%APPDATA%\Wallpaper-Production` | `~/Library/Application Support/Wallpaper-Production` | `~/Pictures/Wallpaper-Production` |

两个环境分别保存图库、计划、应用记录、缓存、主题、语言和密钥。已选的自定义路径保持不变。手动选择同一个外部目录仍会共享文件，两个环境也会操作同一系统桌面。

## macOS 多屏使用

打开 `build/bin/Wallpaper.app`。在系统设置中将显示器设为扩展桌面，并在墙纸设置中关闭“在所有空间显示”。镜像屏幕共享画面。选图与预览步骤和 Windows 相同。

Mac 按 UUID 为每块目标屏幕独立渲染，即使全部选择也不会拼图。应用运行时监听显示器变化，重连已绑定屏幕时检查壁纸并按需重新应用。更换扩展坞导致 UUID 变化时请重新绑定。仅管理当前桌面空间，动态壁纸和轮换规则无法保证恢复。关闭窗口会退出应用并停止计划。

配置和单屏文件位于上表对应的配置目录，在线图库密钥由钥匙串保护。需要 Xcode 命令行工具及启用 cgo 的 Go 环境。首次构建先运行 `go run ./tools/icon`，再运行 `wails build`。

## 使用

1. Windows 打开 build/bin/Wallpaper.exe。在侧栏 Console 的显示器区选择显示器，点击 Choose image 导入本地 JPG 或 PNG，也可以点击 Library 中的图片。
2. 选中任意一块屏幕并为它选图即可应用，无需给其他屏幕选图。Fit 提供 Cover、Contain、Stretch、Center 和 Tile。确认 Apply to 列出的目标屏幕后点击 Apply wallpaper，会修改当前用户的桌面。外接屏变化时先点 Refresh displays。
3. 点击侧栏 Sources，自动显示 Bing 每日图片。输入关键词可搜索 Unsplash 和 Pixabay。点击下载图标后，在 Downloads 暂停、恢复、取消或重试。在 Settings 输入或浏览下载目录并保存。点击侧栏 Console 返回显示器页。
4. 打开侧栏 Auto Switch。创建计划时选择来源、目标屏幕和间隔（5 至 720 分钟）。打开计划开关后自动切换，只在已导入和已下载图片中轮换。非目标屏保留原图。
5. 在 Settings 绑定本地目录，绑定时和启动时导入当前层新增的 JPG、JPEG、PNG 文件。解绑保留已导入的图片。移除已完成下载记录也不会删除文件。默认轮换间隔只影响新建计划。
6. Library 中可查看收藏和最近使用的壁纸。在线图片指定给显示器后先下载，再到 Console 点击 Apply wallpaper。主题和语言保存在本机 WebView 中。
7. Windows 关闭窗口后计划继续在托盘中运行。单击托盘图标可恢复，右键选择 Exit 完全退出。再次启动后重新计时。

Windows 配置和合成图保存在上表对应的配置目录。保留原图片以便下次恢复。仅改部分屏幕时，普通模式按设备更新，已有跨屏图时保留未选区域。无法读取跨屏原图时会停止并提示。跨屏时无论改一屏还是全部屏幕，交给 Windows 的都是一张 JPEG。局部更新另存无损底图，系统回读确认后再保存记录，并保留上一代跨屏文件。若 Windows 正在播放壁纸幻灯片，手动应用或启用定时切换可能中断轮播。应用不会备份幻灯片播放列表，请先保存原主题和轮播设置。

## 图片源与密钥

打开 Settings → Image sources（设置 → 图片源）。Bing 可直接测试，Unsplash 填 Access Key，Pixabay 填 API Key。

- 输入新密钥后点击 Test 只验证本次输入，不会保存。输入框留空时测试当前配置。测试会请求对应服务，不使用本地图库缓存。
- 点击 Save 后立即生效。Windows 上每个来源的密钥分别通过 [Windows DPAPI](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) 在当前用户范围加密，保存在当前环境配置目录中的 .dpapi 文件中。页面不回显已保存的密钥。请仅在可信设备上输入密钥。
- 点击 Clear 只移除本应用保存的密钥。开发版回退到 `UNSPLASH_ACCESS_KEY` 或 `PIXABAY_API_KEY`，正式版回退到 `WALLPAPER_PROD_UNSPLASH_ACCESS_KEY` 或 `WALLPAPER_PROD_PIXABAY_API_KEY`。修改环境变量后需从托盘完全退出并重启。
- 请遵循图片来源的授权要求。不要把密钥写进代码、截图或版本库。

## 开发与验证

根目录运行 `wails dev`。直接运行 Vite 时没有桌面桥接。根目录执行 `wails build` 生成当前系统的应用。Git 提交前检查使用 Husky 与 lint-staged。

```powershell
Set-Location frontend
pnpm install --frozen-lockfile
pnpm lint
pnpm exec tsc --noEmit
pnpm exec vitest run --coverage
pnpm build
Set-Location ..
go vet ./...
$env:WALLPAPER_SCREENSHOTS = (Resolve-Path docs/spec/versions/v1/reports).Path
go test -cover ./...
wails build
```

部分集成测试访问 Bing 并在测试临时目录下载图片。测试只读取当前显示器和壁纸信息。实机应用、托盘和在线验收边界见 [v1 报告](docs/spec/versions/v1/reports/v1-report.md)。
