# TASK-003 验收矩阵

| AC | 预期 | 状态 | 实测与限制 |
|---|---|---|---|
| v1.REQ-002-AC-002 |  返回可识别原因，不修改桌面，不泄露敏感路径。  | PASS | TestBoundaries、TestDownload 和 TestPreview 拒绝损坏、超限、未登记的输入。 |
| v1.REQ-003-AC-002 |  依次为等比裁满、等比完整显示、铺满变形、原尺寸居中裁边、原尺寸重复，各屏互不越界。  | PASS | TestRender 对五种模式检查中心与边缘像素。 |
| v1.REQ-004-AC-001 |  画布 7680×2160，左右图从 x=0、3840 开始，反转枚举顺序后分配不变。  | PASS | TestRender 反序输入，检查 7680 宽画布及 x=3839、3840 两侧颜色。 |
| v1.REQ-004-AC-002 |  画布坐标为 (Left − minX, Top − minY)，各屏边界无错位，留空区填背景色。  | PASS | TestRender 负 Y、上下排列、横竖屏及空隙背景。 |

详见[测试报告](../reports/v1-report.md)。
