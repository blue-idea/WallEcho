# TASK-001 验收矩阵

| AC | 预期 | 状态 | 实测与限制 |
|---|---|---|---|
| v1.REQ-001-AC-001 |  每屏显示标识、像素尺寸、相对位置和主屏标记，无示例屏幕。  | PASS | TestScreens 与 baseline 截图，实际双 4K、左侧负坐标、右主屏。 |
| v1.REQ-001-AC-002 |  不提交旧布局，刷新后以最新列表为准。  | PASS | TestScreens、TestPreview 和断桥组件测试，空列表或改变坐标时拒绝提交。 |

详见[测试报告](../reports/v1-report.md)。
