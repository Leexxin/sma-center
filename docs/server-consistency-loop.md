# 服务器一致性闭环

本功能将资源目录、SMA 实测信息和外部虚拟机清单放在同一对账视图。“服务器同步”入口（`/inventory`）每 30 秒刷新显示；自托管后台每分钟运行一次对账，关闭页面后继续运行。后台采样须启用；`SMA_CENTER_CONSISTENCY_ENABLED=false` 可单独关闭对账写入。

## 字段与来源

| 维度 | 权威来源 | 处理 |
| --- | --- | --- |
| VM ID、节点、虚拟机名称/电源状态、分配 vCPU/内存/磁盘 | 已验证、完整且最新的虚拟化平台清单 | 与来宾实测分别保存，未知显示“未知” |
| 主机名、系统/版本、内核/构建号、架构、系统盘、网卡 MAC/IP、来宾逻辑 CPU/内存 | SMA 原生快照或已确认的主动上报 | 保存采集与接收时间，不将旧快照当成新数据 |
| 显示名称、描述、备注、收藏、站点和数据库配置 | 用户资源目录 | 保留，避免用虚拟机名称覆盖业务标签 |
| 在线/部分失败/过期 | 最新有效 SMA 实测 | 自动校正资源记录的状态 |

旧版 SMA 仍可上报原字段；缺少身份/网卡时不会按 IP 猜测并自动绑定虚拟机。新版身份包含系统安装 ID 的域隔离 SHA-256 和可读取的 SMBIOS UUID，原始 machine-id/MachineGuid 不离开 Agent。缺少文件权限或平台不支持时留空，不提升 Agent 权限。

匹配顺序：清单中明确的 resourceId、已保存绑定、唯一系统 UUID 或唯一 MAC。IP 和主机名只供核对，不作为自动认领依据。系统安装 ID 相同会记录为克隆提示；唯一 VM UUID/MAC 或已核验的显式资源关联仍可建立绑定。多资源匹配同一 VM、绑定身份冲突或旧采样会阻止自动认领。PVE 显示名称和来宾系统主机名分别保留，不因名称不同提示身份错误。清单暂时不可达时，已保存 VMID 仍显示，平台配置标为待刷新。

VM ID 使用 `sourceId + kind + vmid`，节点迁移不改变标识。

分配 vCPU 与来宾逻辑 CPU 不同会记录差异；来宾内存与分配内存只在差额大于 max(1 GiB,25%) 时提示。气球内存、热插拔、硬件保留等可能产生合理差异，需要查看来源判断，不自动修改虚拟机配置。文件系统容量按挂载点分别显示，不把重复挂载或分区相加当作物理磁盘总量。

## 外部清单接入

自托管从现有数据卷 `/data/inventory-authority.json` 读取规范化清单。由实际虚拟化管理工具的只读采集器原子写入该文件；另提供 Proxmox 只读采集器（见下文）。当前 .124 已接通 pve:leexxinn，每分钟读取实际 9 台运行实例；部署详情与验收边界见 [部署核对记录](deployment-status.md)。

```json
{
  "schemaVersion": 1,
  "sourceId": "pve:example-cluster",
  "generatedAt": "2026-12-12T00:00:00.000Z",
  "complete": true,
  "vms": [{
    "kind": "qemu", "vmid": 100, "node": "example-node", "name": "example-vm", "state": "running",
    "systemUuid": "12345678-1234-1234-1234-123456789abc",
    "macAddresses": ["bc:24:11:00:00:01"], "ipAddresses": ["192.0.2.10"],
    "cpuAllocated": 4, "memoryAllocatedBytes": 4294967296,
    "disks": [{"device": "scsi0", "allocatedBytes": 68719476736}]
  }]
}
```

必须完整、无重复 VM 标识，生成时间不超过 5 分钟且不超前 30 秒，最大 2 MB、2000 台。示例时间不可直接用于生产。读取失败、清单不完整或过期时，页面显示等待清单，继续维护 SMA 实测与资源记录；不根据缺失清单删机。要覆盖“全部虚拟机”，必须确认实际平台入口、只读可见范围和清单刷新任务。

## 自动修复与脏数据

- 同一 IP 的 `http:IP:port` 可无歧义修复为 `http://IP:port`；有效地址、跨 IP、带认证信息或查询串的异常地址不猜测修复。
- 有效快照新鲜时写入 online/有 errors 时 warning，已有采样超过 180 秒时 offline，尚无实测时 unknown。
- 无有效服务器关联的历史样本/事件、面板引用不存在资源的卡片，在同一事务中归档原值后清理；每轮至多各 100 条样本/事件。有效插件卡和其他用户数据保留。
- 对账不会删除服务器、虚拟机、数据库或站点，不轮换凭据，不自动放行网络。没有证据证明记录无效时只显示差异。
- 资源地址/状态和面板修复使用版本比较，用户同时编辑时跳过，不覆盖新内容。
- 空资源目录不再自动生成示例服务器/示例站点，避免清空后脏数据重新出现。

`server_observations` 保存每台最新实测；`inventory_asset_bindings` 保存资产绑定；`inventory_reconcile_runs` 每用户保留最近 200 轮；`inventory_reconcile_changes` 保存修复/清理前后值，不随轮次清理。API `/api/inventory` 仅返回当前用户信息和修复摘要，不返回归档载荷、凭据或数据库连接配置。

## 升级、备份、验证

新增 `0012_server_consistency.sql`，自托管启动事务迁移，旧数据保留。生产更新前备份完整数据卷与现有镜像/源码；恢复修复项时先停闭环，按单条归档及当前版本对比恢复，不把旧整库直接覆盖新数据。整卷备份仍须包含 secrets、TOTP、OIDC 和数据库的一致快照，保密保留。

本地执行 `npm test`、`npm run lint`、`npm run build`。隔离真实浏览器验收：`SMA_CENTER_INVENTORY_BROWSER_TEST=1 node --test tests/inventory-browser.test.mjs`。浏览器测试只创建临时目录与测试认证，禁止指向生产卷。

## Proxmox 只读采集器

`scripts/refresh-proxmox-inventory.mjs` 仅用 GET 读取根路径有效权限、集群 VM 清单和每台 QEMU/LXC 配置。权限必须有 VM.Audit、Sys.Audit，并由管理员明确确认 API 可见范围覆盖整个集群；模板不纳入运行实例清单。任一 VM 配置读取失败、重复 ID、预期 VM 缺失或超时，都不覆盖上一份有效清单。最长采集 45 秒，响应上限 2 MB；HTTPS 校验证书，不跟随重定向。

配置文件 `/data/inventory-source.json` 示例（须按真实平台填写）：

```json
{
  "provider": "proxmox",
  "sourceId": "pve:production",
  "baseUrl": "https://pve.example:8006",
  "tokenFile": "/data/proxmox-readonly.token",
  "caFile": "/data/proxmox-root-ca.pem",
  "confirmFullClusterScope": true,
  "expectedVmIds": ["qemu:100", "lxc:101"]
}
```

Token 文件仅保存 `user@realm!token-id=token-secret`，权限 0600、UID 1000 可读；示例不是实际凭据。不能把“读取到了部分 VM”当作已覆盖所有虚拟机。CA 文件用于校验自签名平台证书，不关闭 TLS 校验。

可用 `deploy/server-inventory-refresh.service` 与 `.timer` 每分钟调用采集器。当前部署示例使用已有镜像 `sma-center:consistency-ed9baa8`，代码目录只读挂载 `/opt/sma-inventory-refresh`，数据写入原 `sma-center-data`；运行用户 1000。配置文件不存在时 systemd 条件跳过；未取得实际平台入口、只读访问与范围确认前，不启用 timer。真实平台接入后必须实测请求权限、清单完整性和连续刷新。当前部署已完成这些核验；节点迁移/停机故障注入尚未执行，模拟测试不代替该项生产验收。
