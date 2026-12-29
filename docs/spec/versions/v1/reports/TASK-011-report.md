# TASK-011 单屏回归 · 2026-12-27

原版本左右单选均复现前端按钮禁用及 Go 返回 INVALID_INPUT。修订后仅传入已选图片的草稿，完整屏幕列表继续用于布局校验。定时计划也只传递目标屏。

- Playwright 使用真实两屏布局与隔离图片、提交替身。[左屏](single-left-2026-12-27T08-21-25-221Z.png)仅提交 Display 1，[右屏](single-right-2026-12-27T08-21-25-397Z.png)仅提交 Display 2。连续两张左屏截图像素差为零，见 [差异图](single-diff.png)。
- 设置 WALLPAPER_SCREENSHOTS 后执行 go test -count=1 -coverprofile，20 个顶层测试通过，无跳过。总体语句覆盖率 76.6%，应用 77.3%，desktop 72.6%，gallery 90.8%，wallpaper 90.2%。未达全部覆盖目标。
- pnpm exec vitest run --coverage 共 9 个用例通过，行覆盖率 89.24%，分支覆盖率 82.22%。pnpm lint、pnpm exec tsc --noEmit、go vet ./... 和 wails build 通过。
- build/bin/Wallpaper.exe SHA256 为 E5226C6CE3799DED9F5898BF0F8E49559796A4FBC85A28052E6D6AD6A566FA7C。

未向用户桌面写入测试图。此前检查发现 Windows 幻灯片已启用，真实壁纸切换仍待验证。[验收矩阵](../ac/TASK-011-AC.md)。
