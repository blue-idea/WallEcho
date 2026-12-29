# TASK-015 回归记录

初始测试因后台方法和设置页状态缺失失败。实现后 pnpm lint、pnpm exec tsc --noEmit、Vitest 13 项、go vet ./...、go test -count=1 -cover ./...、wails build 均通过。前端行覆盖率 76.77%，分支 61.61%，尚未达到整体目标。

Playwright 调用真实 Wails SourceStatus 和 TestSource。使用隔离图库，禁止改用户密钥。[设置页](keys-settings-2026-12-27T10-31-22-111Z.png)显示 Bing 已连接。两家需要密钥的服务均未配置，[缺失提示](keys-empty-2026-12-27T10-31-41-444Z.png)与[复测](keys-recheck-2026-12-27T10-31-41-533Z.png)的[像素差](keys-diff.png)为零。真实授权请求待验，其余认证分支使用测试传输层。

密钥管理参考微软 [CryptProtectData](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) 及 [CryptUnprotectData](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptunprotectdata)。仅保存密文，不防止当前用户权限下的恶意进程访问。
