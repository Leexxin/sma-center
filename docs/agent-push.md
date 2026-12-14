# Agent 主动上报与通知确认

新增链路：安装时放置受保护的每机配置 → Agent 每 30 秒推送当前快照 → 中心“通知”显示新服务器 → 所有者选择面板并确认添加，才生成资源和服务器卡片。忽略不会生成资源或卡片；可在通知中“重新考虑”。这是主机发现与指标上报，尚未将数据库/中间件发现结果转换成待确认资产。

## 中心配置与安装

需要 Node.js 22.18+（使用原生 TypeScript 类型擦除）和已绑定的 TOTP。原登录、SSO、旧 Agent 拉取方式不变。中心升级自动执行新增迁移 `0011_agent_push_inbox.sql`。机器入口 `POST /api/agent-reports` 使用独立的每机 Bearer 凭据；不接受浏览器 Origin 或 Cookie，不使用 TOTP 会话，不授予资源/面板写入权限。

每台主机签发一份配置，命令只输出完成提示，不打印密钥：

```sh
# 在中心受保护的管理环境中执行；替换中心地址和交付文件位置。
SMA_CENTER_DATA_DIR=/data node deploy/agent-enrollment-cli.mjs issue \
  --center-url http://CENTER_IP:8080 \
  --agent-url http://AGENT_IP \
  --output /protected-delivery/sma-center.json
```

`--agent-url` 可选，仅作为资源入口资料，不会回连此地址；不传时使用中心看到的 TCP 对端 IP，不信任 X-Forwarded-For。NAT/反向代理场景请显式传主机资料。`--resource-id EXISTING_ID` 可将已有服务器切换为推送模式；已有同一 Agent URL 时会沿用资源 ID，确认前不会影响旧采集。避免将“同一个 IP 的多台 NAT 主机”视为同一台，按设备分别签发配置且不要共用凭据。

配置包含 `centerUrl`、`enrollmentToken` 和可选 `agentUrl`，必须经受保护渠道送至对应设备。禁止放进 Git、日志、邮件截图、公开安装包或 SFTPGo 公共分享。中心只保存凭据 SHA-256 和对应设备 ID，不持有 Agent 拉取 Token。中心地址须显式配置；新设备不会隐式信任任意中心。HTTP IP 仅用于可信内网测试；跨不可信网络使用 HTTPS，客户端拒绝重定向及证书验证绕过。

Linux：在安装前放置 `/opt/sma/config/center.json`，安装后设为 `sma:sma`、`0600`；或在安装后运行 `sudo sh scripts/configure-center.sh /protected/path/sma-center.json`。一键安装支持环境变量 `SMA_CENTER_CONFIG_SOURCE=/protected/path/sma-center.json`，在安装完成的最后一次启动前写入配置。已有配置/Token 保持；没有上报配置时不改变原行为。

Windows：使用新版 `install-sma.ps1`，同目录放置单机 `sma-center.json`，或指定 `-CenterConfigPath`。脚本安装 MSI 后将配置写入 `%ProgramData%\SMA\center.json`，仅 SYSTEM/Administrators 可读写。Agent 下一轮自动读取，不需要开放额外入站端口。单独双击 MSI 的方式须事先受保护地放置该配置；公共 MSI 本身不包含每机秘密。Windows 安装脚本需要新版本 Agent，不能给旧二进制添加推送能力。

## 使用与行为

1. 安装/启动后约 30 秒内查看“通知”；首次运行立即尝试。
2. 选择目标面板，点击“添加资源和卡片”。面板最多 60 张卡；已满时不部分创建。资源、卡片及批准状态同事务提交；增加布局 revision，旧编辑草稿会产生正常冲突提示。
3. 批准前只保留最新白名单快照，无资源、卡片和历史；批准后后台采样器每 30 秒从上报记录生成历史和内置事件，页面关闭仍工作。实时详情直接读取最新推送，不请求 Agent 入站接口。CPU/I/O 首次没有差分基线时显示空值。
4. 忽略后不再写入快照，Agent 退至 5 分钟尝试一次；“重新考虑”后等待下一轮再添加。重复上报或重复确认不会重复创建资源/卡片。已接入后删除卡片不会自动重建；删除资源不会自动重建资源。
5. 上报超过 90 秒未更新会显示过期，后台连续失败会生成原有连接事件；无数据不显示健康或零。网络故障按 5/10/20/40/60 秒退避，成功恢复 30 秒节奏；不回放离线期间的历史。
6. 来源时间必须在接收时间前 90 秒到后 30 秒范围，重复/倒序样本拒绝。最新基线持久保存，接收间隔超过 90 秒重置 CPU/I/O 基线。Agent 本机时钟需正常。

撤销某台设备继续上报的权限：

```sh
SMA_CENTER_DATA_DIR=/data node deploy/agent-enrollment-cli.mjs revoke --resource-id DEVICE_ID
```

撤销仅阻止后续接收，既有资源/历史保留，随后按过期处理。密钥轮换时使用同一个 `--resource-id` 签发新配置并分发，再撤销旧条目（CLI revoke 会撤销该设备所有已签发密钥；完整轮换应先 revoke 再 issue）。每台设备单独配置；整机重装必须恢复原配置才能保持设备 ID，否则按新发现处理。

## 存储、备份与回退

新增 `agent_reports` 保存设备 ID、确认状态、规范化最新快照及时间，不保存任意上报字段、进程命令行或错误原文。接收单次最多 1 MB，最多 100 条待确认通知，每台每 5 秒最多处理一次，全局单写入序列。通知列表最多展示最近 200 条记录；大规模设备和多实例调度未实现。

完整数据卷备份包含 `agent-enrollment-keys.json` 和通知/上报表，按机密资料保存。页面 JSON 备份不包含上报凭据、通知、快照或推送关联；仅用页面 JSON 恢复后需要重新确认上报主机。没有主动删除这些新表才能让旧版运行的要求；回退旧程序会停止主动上报处理，推送主机须另配拉取或等待新版恢复，不应恢复旧卷覆盖用户后续数据。

开发验证与目标测试环境记录见 `deployment-status.md`。未发布或未部署到生产时，不应将当前候选代码当成正式安装包。

编辑推送主机后返回的资源信息保留服务端计算的推送状态，不能因本机 Agent URL 留空而误显示为未配置。

## 安装后自动登记

显式设置 `SMA_CENTER_AGENT_AUTO_ENROLLMENT=true` 可开放 `/api/agent-discovery` 首次登记；默认关闭，不改变旧的每机签发流程。Agent 安装器本地生成随机凭据，首次有效快照在同一次数据库写入中保存凭据摘要与待确认通知。按新设备来源五秒限速、最多 100 个待确认，拒绝浏览器 Cookie/Origin、不合法/过期快照及已撤销身份。新设备不能自行创建资源或卡片。数据卷备份须包含新增的 `report_key_hash` 和 `key_revoked`；原始凭据仅在设备端。

相同设备重启、重装后复用凭据，不重复生成通知。忽略降频但可以重新考虑；CLI 的 `revoke --resource-id` 同时撤销自动登记身份。关闭新登记后，已经登记且未撤销的设备仍可继续上报。

`GET /api/agent-updates/windows` 仅向已登记的设备凭据提供 Windows 最新已发布 MSI 元数据（版本、相对下载路径、大小、SHA-256）。不接受浏览器会话，不提供所有者权限。下载由同源受鉴权代理完成，中心读取内网镜像（附件缺失时回源官方）并验证摘要，不下发分享标识；GitHub 目录检查按 15 分钟缓存并合并并发请求。仅发布附件能进入在线升级，不把未发布候选列为正式版本。

设备下载代理 `/api/agent-updates/windows/package?sha256=...` 仅接受设备凭据与已发布 Windows MSI 摘要，验证完整附件后返回字节；最多两个并发下载，同一身份十秒限速。设备凭据不发给分享服务器或外站，分享写权限不授予设备。升级下载不会修改所有者的版本同步任务进度。
