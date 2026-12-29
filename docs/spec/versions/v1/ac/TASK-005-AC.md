# TASK-005 验收矩阵

| AC | 预期 | 状态 | 实测与限制 |
|---|---|---|---|
| v1.REQ-001-AC-001 |  每屏显示标识、像素尺寸、相对位置和主屏标记，无示例屏幕。  | PASS | TestScreens 与 baseline 截图，实际双 4K、左侧负坐标、右主屏。 |
| v1.REQ-001-AC-002 |  不提交旧布局，刷新后以最新列表为准。  | PASS | TestScreens、TestPreview 和断桥组件测试，空列表或改变坐标时拒绝提交。 |
| v1.REQ-002-AC-001 |  有效图片可分配，取消选择时保留原分配。  | PASS | 通过 Wails 与 Windows 原生对话框选取红 PNG、蓝 JPG，取消重选后两屏预览像素仍为 RGB(254,0,0) 与 RGB(0,0,254)，可应用。 |
| v1.REQ-002-AC-002 |  返回可识别原因，不修改桌面，不泄露敏感路径。  | PASS | TestBoundaries、TestDownload 和 TestPreview 拒绝损坏、超限、未登记的输入。 |
| v1.REQ-003-AC-001 |  支持填充、适应、拉伸、居中、平铺，切回后仍保留该屏草稿，不写系统设置。  | PASS | Console.test.tsx 切屏保留独立草稿，workspace.test.tsx 核对提交参数。 |
| v1.REQ-005-AC-001 |  实际各屏显示对应预览，混合 DPI 时无交换或跨屏裁错，Windows 返回成功后才提示成功。  | BLOCKED | 实机 GetStatus 返回 0x03，幻灯片已配置且启用。按用户条件不切换桌面。 |
| v1.REQ-005-AC-002 |  缺图定位到目标屏，忙时不重复执行，失败保留原壁纸并报告原因。  | PASS | TestCommit、TestPreview、TestRestore 覆盖缺图、互斥、应用失败及提交失败后恢复，系统边界使用替身。 |
| v1.REQ-006-AC-001 |  未应用的草稿不覆盖成功记录，启动不改桌面，缺失文件提示重选，断开的屏幕不会误配。  | PASS | TestCommit 和 TestInvalidState 校验重启恢复、失效文件、损坏配置保护。 |

详见[测试报告](../reports/v1-report.md)。
