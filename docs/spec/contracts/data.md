# 本地数据契约

v1 使用用户配置目录下 Wallpaper/state.json（正式构建为 Wallpaper-Production/state.json），UTF-8，字段名为下表所列 lowerCamelCase。无数据库。时间为 UTC RFC3339 字符串，像素、分钟、字节为整数，标识为非空字符串。? 表示可缺省。未标可选的数组无值时为空数组。

| 类型 | 字段及约束 |
|---|---|
| Display | id 设备路径，name 系统名称，left、top 有符号物理坐标，width、height 正整数，isPrimary 布尔值 |
| Assignment | screenId、wallpaperId、fillMode 枚举 cover / contain / stretch / center / tile，每屏最多一项 |
| Picture | id、source 枚举 local / bing / unsplash / pixabay，title、author、thumbUrl、pageUrl 字符串，本地无链接时为空，width、height 正整数，available 布尔值表示当前可用，resolutions? 为当前登记的 Resolution 数组 |
| Resolution | id 为可下载与分配的版本标识，width、height 为像素尺寸，label 为按长边匹配的档位。前端不传下载链接。 |
| Asset | picture 为 Picture，path 为原生选择或受管下载的绝对路径，路径仅后端使用，id 在本地唯一 |
| Plan | id、intervalMinutes 整数 5 至 720，sources 非空来源数组，screenIds 非空标识数组，enabled 布尔，lastRunAt? 时间，lastError? 错误码 |
| Download | id、wallpaperId、status 枚举 queued / downloading / paused / done / failed / canceled，receivedBytes 非负，totalBytes? 正数，error? 错误码 |
| State | version 固定 1，assets 为 Asset 数组，applied 为 Assignment 数组，plans 为 Plan 数组，downloadDir 字符串，activeFile? 上次合成文件路径，screenFiles? 为设备标识到单屏渲染文件的映射，仅本地使用。applied 允许部分分配，旧版本无映射视为空 |
| Snapshot | screens 为 Display 数组，pictures 为已导入的 Picture 数组，applied、plans、downloadDir 同 State，downloads 为 Download 数组 |

首次运行先枚举屏幕，数据集合为空，下载目录默认用户图片目录下与当前配置目录同名的子目录。临时搜索结果、网络地址映射、下载队列、未应用草稿和计划的下一次触发时间仅驻内存。未完成分片不可作为 Asset。远程图片下载完成后沿用来源和标识。缺失文件保留记录并标为不可用。损坏或较新版本的配置保留原文件并报错，禁止覆盖。状态变更串行写同目录临时文件后替换。

### v1 向后兼容扩展
State 增加 library 偏好和完成记录、远程收藏元数据。Snapshot.library 提供 favorites、recent、localDir、windowStyle、interval、在线图片 catalog、文件大小 sizes、计划下次执行时间 nextRuns。Download 含真实路径和创建时间。远程下载地址及服务凭据不下发。

library.version 使用应用版本，build 使用二进制文件的修改日期。旧配置若缺少 completed，按已登记的受管文件恢复下载记录。空数组表示无记录。

SourceStatus 为 bing、unsplash、pixabay 到 public、saved、environment、missing 或 unreadable 的映射。每个受保护来源使用应用配置目录下独立的 .dpapi 文件，密钥不进入快照、图库缓存及 state.json。

State.spanBase 可选，指向与 activeFile 对应的无损合成底图，不直接交给 Windows。State.previousFile 可选，保留上一代跨屏文件。旧配置不含这两个字段时直接以可验证的当前跨屏文件为底图。

### TASK-022
Windows 沿用设备路径、物理坐标和 DPAPI。macOS 的 Display.id、screenId 和 screenFiles 键为大写显示器 UUID，left/top 为相对主屏左上角的逻辑点乘在线屏最大 backingScaleFactor，混合倍率预览可能留空隙，width/height 为渲染像素。密钥使用系统钥匙串。状态版本不变。
