# TASK-015 图片源

| 验收项 | 测试 | 结果 |
|---|---|---|
| v1.REQ-007-AC-002 | TestSourceProbe、workspace.test.tsx 检查缺失密钥、鉴权、限流、超时与错误脱敏 | PASS |
| v1.REQ-007-AC-003 | TestSourceSecrets 使用临时目录、当前用户 DPAPI 和测试值，验证更换、重载、损坏、清除与回退 | PASS |
| v1.REQ-007-AC-004 | TestSourceProbe 验证测试草稿不入库、跳过缓存和凭据传递。Playwright 通过真实 Wails 测试 Bing 及空密钥 | Bing PASS，Unsplash、Pixabay 有效密钥待验 |

[报告](../reports/TASK-015-report.md)
