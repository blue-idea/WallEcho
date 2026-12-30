# TASK-026 发布验证

初始测试因 newer 和 verifiedCopy 未实现失败。实现后在 Windows 执行 go test -cover ./... 和 go test -tags production -cover ./...，主包均为 76.0%。go vet ./... 无诊断。

[正式发布](https://github.com/blue-idea/WallEcho/actions/runs/52672152406) 的 Windows 和 macOS 测试、打包与上传通过。匿名获取 latest 返回 v0.1.0。下载三个制品校验 SHA-256 一致，go version -m 确认 Windows amd64 的版本注入。

[Homebrew 实测](https://github.com/blue-idea/WallEcho/actions/runs/52674254832) 已安装应用、校验签名和双架构并卸载。Windows 未签名，macOS 使用本地签名，未公证。未绕过系统安全检查。

BLOCKED：首版尚无后续正式版本，未实测真实跨版本升级及重启。原生确认框不在浏览器页面内，未做桌面截图回归。
