# TASK-017 跨屏壁纸黑屏

本机双 4K，Windows 跨屏模式 5，GetStatus 为 0x01。系统 Wallpaper 与应用 activeFile 指向同一张 27,228,273 字节的 7680 × 2160 PNG，图片与转码文件两侧都有非黑像素。COM 查询全局和两个设备的壁纸均为空，TranscodedImageCache 仍指向已不存在的应用生成 JPG。故障时的系统调用没有记录，不能单独归因于 PNG 大小或格式。

原流程在跨屏局部修改时重复设置位置模式，提交 PNG，仅凭接口返回就保存状态并删除旧 JPG。回归测试最初检测到重复设置位置、向 Windows 传入 PNG。新流程按双屏路径提交 JPEG，保留 PNG 底图和上一代文件，回读模式与路径，失败则回滚。仅在系统 Wallpaper 与上次成功文件一致时允许从空设备路径恢复底图。

TestLocalSpanInput 使用实际 PNG 作为只读输入，以临时目录和隔离提交函数分别测试左、右屏。生成 4,705,495 与 3,322,146 字节 JPEG，两张均为 7680 × 2160。检查目标色、未选侧非黑、无损底图未选侧采样与原图一致。小图 TestPatchSpan 逐像素核对。未保存用户图片到仓库。

go vet ./...、go test -count=1 -cover -v ./...、wails build 通过。测试启用 WALLPAPER_DIAG、WALLPAPER_SPAN_INPUT 和 WALLPAPER_SCREENSHOTS。主包语句覆盖率 80.8%，desktop 62.7%，wallpaper 90.2%。系统无可确认的恢复路径，按授权条件跳过真实桌面写入。
