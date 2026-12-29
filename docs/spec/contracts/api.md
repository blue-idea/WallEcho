# Wails 桌面接口

仅向内嵌前端绑定 App 方法，不开放 HTTP。以下类型见 [数据契约](data.md)。参数按表中顺序传入，返回 Promise，成功为所列值，错误拒绝并给出稳定英文错误码和可显示的英文说明。选择对话框取消返回 null。所有修改由 Go 再次校验。

| 方法及参数 | 成功值 | 行为 |
|---|---|---|
| GetState() | Snapshot | 查询当前快照，启动与手动刷新重新枚举 |
| PickImage() | Picture 或 null | 原生文件选择并导入 JPG、PNG |
| ChooseDownloadDir() | string 或 null | 选择并持久化可写目录 |
| Search(source string, keyword string, page int) | Picture[] | 查询在线源（向后兼容），页从 1 开始，Unsplash/Pixabay 每页 15 条，Bing 取每日列表 |
| SearchPage(source string, keyword string, page int) | SearchResult | 分页查询在线源，返回 `{ items, page, pageSize, total, totalPages }`；`pageSize` 为 15，`totalPages` 上限 100；Bing 返回每日列表及 `page: 1, pageSize: 15, total: len(items), totalPages: 1` |
| Preview(assignment Assignment, screen Display) | string | 生成与该屏等比的预览数据 URL |
| Apply(screens Display[], assignments Assignment[]) | Snapshot | screens 必须匹配完整布局，assignments 为任意非空目标子集，设备不得重复。仅对目标屏校验及更新图片，成功后返回合并的已应用记录 |
| StartDownload(wallpaperId string) | Download | 仅接受后端已登记的远程图片或其 resolutions 中的版本标识，同一版本复用运行中的任务 |
| ControlDownload(id string, action string) | Download | pause、resume、cancel、retry，仅允许合法状态转换 |
| Reveal(wallpaperId string) | void | 在资源管理器中定位已登记文件 |
| SavePlan(plan Plan) | Plan | 新建由后端分配 id，传入空 id，更新要求已有 id，执行状态由后端维护 |
| DeletePlan(id string) | void | 移除计划，保留当前壁纸 |

下载或计划变化通过 wallpaper:changed 无载荷事件通知界面重新获取快照，保留仍有效的本地草稿。托盘显示和退出走原生菜单。错误码包含 NO_DISPLAY、LAYOUT_CHANGED、INVALID_INPUT、FILE_UNAVAILABLE、IMAGE_LIMIT、BUSY、IO_ERROR、APPLY_FAILED、CONFIG_ERROR、SOURCE_DISABLED、MISSING_KEY、TIMEOUT、RATE_LIMITED、NETWORK_ERROR。禁止返回密钥、原始请求 URL 或系统错误堆栈。

### v1 桌面服务扩展
ChooseFolder() 返回所选目录或 null，不写配置。SetFolder(kind,path) 保存 download 或 local 目录，local 空串解绑。SetPreference(key,value) 保存 windowStyle 或 interval。ToggleFavorite(id) 只处理已登记图片。OpenDownloadDir() 打开当前目录。ForgetDownload(id) 仅移除完成记录。修改成功返回 void，界面刷新 GetState。

### TASK-015
SourceStatus() 返回来源状态表。SaveSourceKey(source,key)、ClearSourceKey(source) 仅允许 unsplash、pixabay，成功返回新状态。TestSource(source,draft) 支持另一个来源 bing，返回 void，失败只返回固定错误。空 draft 使用生效配置。

### TASK-022
GetState 与 Apply 签名不变。macOS 只对唯一 UUID 提交单屏文件，全选同理。Reveal 使用 Finder。关窗退出，计划在应用运行时执行。
