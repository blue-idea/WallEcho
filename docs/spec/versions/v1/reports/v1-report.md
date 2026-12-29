# Windows v1 测试报告 · 2026-12-27

单屏独立应用已在 [TASK-011](TASK-011-report.md) 更新。下文为原版基线，最新覆盖率及构建哈希见该报告。

范围为 feat/TASK-001 至 feat/TASK-010 连续任务分支。v1 保持 active，人工验收和覆盖率门槛未全部完成，尚未合并 main。

## 构建与测试

| 检查 | 记录 |
|---|---|
| go test -count=1 -coverprofile，设置 WALLPAPER_SCREENSHOTS | 16 个 Go 顶层测试通过，整体语句覆盖 75.8%，含图标生成器。应用 74.6%，desktop 76.1%，gallery 90.8%，wallpaper 96.2%。未单独量测 Go 分支与行覆盖率 |
| go vet ./... | 通过 |
| pnpm lint、pnpm exec eslint src --max-warnings=0、pnpm exec tsc --noEmit | 通过。ESLint 9 不接受技能示例中的 --max-errors，按零警告重跑 |
| pnpm exec vitest run --coverage | 3 文件 6 个测试通过，被加载模块行覆盖 87.74%，分支 81.39%，没有覆盖未使用的旧演示页面 |
| pnpm build、wails build | Windows amd64 构建成功，build/bin/Wallpaper.exe |
| Go BenchmarkPair 单次 | 328.94 ms，66,355,392 B，两个 4K 目标，未计磁盘写入和系统调用 |
| Playwright | 通过 Wails 开发服务读取真实布局、查看 Bing 图库、创建及删除禁用计划。baseline 与 repeat 同尺寸截图比较，diff.png 为零差异。截图记录开发阶段状态，非跨版本基线 |
| 原生启动 | Windows 打包进程响应，发送关闭窗口请求后仍存活，测试实例已清理。未执行系统写入 |

## AC 汇总

15 项通过，3 项仍有受阻步骤。单元测试通过不替代最终系统验收。

| AC | 预期 | 状态 | 实测与限制 |
|---|---|---|---|
| v1.REQ-001-AC-001 |  每屏显示标识、像素尺寸、相对位置和主屏标记，无示例屏幕。  | PASS | TestScreens 与 baseline 截图，实际双 4K、左侧负坐标、右主屏。 |
| v1.REQ-001-AC-002 |  不提交旧布局，刷新后以最新列表为准。  | PASS | TestScreens、TestPreview 和断桥组件测试，空列表或改变坐标时拒绝提交。 |
| v1.REQ-002-AC-001 |  有效图片可分配，取消选择时保留原分配。  | PASS | 通过 Wails 与 Windows 原生对话框选取红 PNG、蓝 JPG，取消重选后两屏预览像素仍为 RGB(254,0,0) 与 RGB(0,0,254)，可应用。 |
| v1.REQ-002-AC-002 |  返回可识别原因，不修改桌面，不泄露敏感路径。  | PASS | TestBoundaries、TestDownload 和 TestPreview 拒绝损坏、超限、未登记的输入。 |
| v1.REQ-003-AC-001 |  支持填充、适应、拉伸、居中、平铺，切回后仍保留该屏草稿，不写系统设置。  | PASS | Console.test.tsx 切屏保留独立草稿，workspace.test.tsx 核对提交参数。 |
| v1.REQ-003-AC-002 |  依次为等比裁满、等比完整显示、铺满变形、原尺寸居中裁边、原尺寸重复，各屏互不越界。  | PASS | TestRender 对五种模式检查中心与边缘像素。 |
| v1.REQ-004-AC-001 |  画布 7680×2160，左右图从 x=0、3840 开始，反转枚举顺序后分配不变。  | PASS | TestRender 反序输入，检查 7680 宽画布及 x=3839、3840 两侧颜色。 |
| v1.REQ-004-AC-002 |  画布坐标为 (Left − minX, Top − minY)，各屏边界无错位，留空区填背景色。  | PASS | TestRender 负 Y、上下排列、横竖屏及空隙背景。 |
| v1.REQ-005-AC-001 |  实际各屏显示对应预览，混合 DPI 时无交换或跨屏裁错，Windows 返回成功后才提示成功。  | BLOCKED | 实机 GetStatus 返回 0x03，幻灯片已配置且启用。按用户条件不切换桌面。 |
| v1.REQ-005-AC-002 |  缺图定位到目标屏，忙时不重复执行，失败保留原壁纸并报告原因。  | PASS | TestCommit、TestPreview、TestRestore 覆盖缺图、互斥、应用失败及提交失败后恢复，系统边界使用替身。 |
| v1.REQ-006-AC-001 |  未应用的草稿不覆盖成功记录，启动不改桌面，缺失文件提示重选，断开的屏幕不会误配。  | PASS | TestCommit 和 TestInvalidState 校验重启恢复、失效文件、损坏配置保护。 |
| v1.REQ-007-AC-001 |  可查看缩略图、来源和作者或版权信息并选择原图，空结果明确显示，不使用示例数据替代。  | BLOCKED | Bing 实际取回 8 张缩略图，另两项服务缺本机密钥，TestContracts 只验证响应映射。 |
| v1.REQ-007-AC-002 |  缺密钥仅影响相关服务，网络失败可重试，前端和日志不含密钥。  | PASS | TestGallery 和 TestContracts 检查缺密钥、超时、限流、离线、坏响应与缓存期限。 |
| v1.REQ-008-AC-001 |  显示已接收字节，有总量时显示进度比例，完成后能打开所在文件夹并选用文件。  | PASS | 原生目录选择器指定临时目录，Bing 文件 3,765,481 字节。资源管理器定位复测选中同一文件，Library 选图后生成预览。 |
| v1.REQ-008-AC-002 |  暂停后停止写入，支持续传时接续，否则从头开始，取消清理临时数据，失败可重试，残缺文件不显示为完成。  | PASS | TestDownloadLifecycle 本地 HTTP 传输的 10 个场景通过，覆盖部分响应、重下、暂停、取消清理、重试、截断、偏移、版本和总长错误及损坏图片。 |
| v1.REQ-009-AC-001 |  无效间隔、空来源或空目标不能保存，重启恢复有效计划并重新计时。  | PASS | Playwright 在 Wails 开发服务中创建和删除停用计划，组件测试验证编辑和启停。 |
| v1.REQ-009-AC-002 |  保留其他屏上次成功的图片，未提交草稿不参与。缺图、布局变化或取图失败则跳过并记录原因，禁用计划不执行。  | PASS | TestSchedule、TestPlanValidation 通过推进测试时钟验证到期作用域、缺图和删除。 |
| v1.REQ-009-AC-003 |  从托盘可重新打开窗口，关窗后到期仍切换，托盘退出后进程和调度均停止。  | BLOCKED | 隐藏窗口后 5 分钟空图库计划按时触发，托盘消息可恢复和退出。尚未用真实壁纸验证后台切换。 |

## 第 2 轮实机回归

- [双屏独立选图](native-selection-2026-12-27T05-30-15-743Z.png)与[下载图片预览](download-preview-2026-12-27T05-30-17-161Z.png)只使用测试图库。通过 Wails 开发服务和原生选择器导入，验证取消不改分配。资源管理器首次定位到目录且文件获焦，第二次 SelectedItems 为 1 且路径匹配。
- 首轮 HTTP 测试发现声明 130 字节、实际 125 字节的可解码图片会被标成完成。经用户确认，增加强 ETag、范围起止、响应长度与最终总字节数核对。异常清除续传标记，重试完整下载。运行 `go test -run TestDownloadLifecycle -count=3 .` 三轮通过。
- 隔离的打包进程于 13:24:36 启动。窗口隐藏后，13:29:38 计划记录 FILE_UNAVAILABLE，applied 为空。向测试实例发送托盘点击和退出命令，窗口恢复可见，随后进程正常退出。使用窗口消息模拟托盘操作，未通过鼠标点选系统菜单。
- 根据 [Microsoft GetStatus 说明](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-idesktopwallpaper-getstatus)，0x03 同时包含 DSS_ENABLED 和 DSS_SLIDESHOW。应用前无法保证还原原轮播计划，因此未执行桌面写入。当前 EXE 的 SHA256 为 CB1906F9AD5824EA2EC9DFC5D99D0E2E8986659A99EEC0BDD97767B598211A9A。

## 质量与剩余风险

自动测试耗时小于 10 分钟。质量评分缺陷逃逸率、不稳定率和真实关键路径覆盖率不足以计算，未认定达到 61 分。高风险覆盖目标尚未全面达标。网络测试依赖 Bing，可用性变化时需检查跳过记录。真实服务只验证 Bing，无密钥时另外两项来源不启用。

人工验收应当先记录原 Windows 桌面状态。选择两张易区分的图片，向两块屏幕分别分配并应用，核对边界与方向，重开应用确认恢复。检查下载目录选择和文件定位。创建仅针对一块屏幕的计划，在托盘驻留一个间隔后核对另一块屏幕未变化。通过托盘恢复、删除测试计划并退出。操作后按需要恢复原桌面。
