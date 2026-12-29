# Windows 与 macOS 多屏壁纸版本索引

```yaml
current_version: v1
baseline: null
```

| 版本 | 状态 | 目录 | 契约基线 |
|---|---|---|---|
| v1 | active | [首版](versions/v1/constitution.md) | 首次设计，无历史快照 |

steering 保存项目规则。contracts/data.md 和 contracts/api.md 在设计阶段建立，维护当前完整契约。test_strategy.md 和本地忽略的 info.md 在任务拆分阶段建立。

只有明确要求结束版本才核对实现、迁移及证据，复制并校验契约快照，归档到对应的 vN-finished 目录并更新引用和 baseline。存在冲突时保持 active。除指定只结束外，归档后启用下一版。单独开版时检查活跃版本冲突和上版快照。
