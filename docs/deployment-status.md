# 部署核对记录

最近核对日期：2026-12-25（北京时间）。本次圣诞主题部署见首节；既有 PVE 同步与早期记录保留为历史快照。

## 2026-12-25 圣诞主题上线（当前部署）

- [PR #23](https://github.com/Leexxin/sma-center/pull/23) 已合并至现网分支 `codex/resource-unification-linux-updates-20261214`，业务提交为 `255dfaf0b1c4cca4b9a2673ec54f12c90b16a805`，主题功能提交 `512f09b`。较旧 main 未用于本次部署，原现网 `641d8ae` 的资源、资产、通知、连接及更新管理功能保持。
- 现网仍为 `http://192.168.33.124:8080`。生产镜像 `sha256:f9fa5152ac9c89ed521e097a3fa840cf8640388ec8a7ee6108d4274f4e0618e7`，另标记 `sma-center:christmas-255dfaf0b1c4`，容器 running/healthy，主机 DEPLOYED_COMMIT 更新为业务提交。服务器完整 Docker/Next.js 构建成功，没有新增数据库迁移。
- 主题默认开启，提供松绿/香槟金与金红配色、原创 SVG 圣诞树和礼物、灯串、飘雪、登录页插画与控制台横幅。右下角可关闭主题恢复原外观，也可单独暂停飘雪；选择只保存到当前浏览器 localStorage，不修改服务端用户偏好。系统减少动效优先，后台页面暂停动画，素材与脚本均为本站资源，不播放音频。
- 升级前核对原现网全部 284 个 Git 跟踪文件与 `641d8ae` 一致，版本同步任务 completed；未在同步中途切换。整卷备份 `/root/sma-center-backups/data-before-christmas-20261225T133038Z.tar.gz`，SHA-256 `571996479a780334fc235aeb26ff66a783f2f0325aa11aaaba2530a7f2b789be`；源码快照 `/root/sma-center-backups/source-before-christmas-20261225T133038Z.tar.gz`，SHA-256 `8b0e869b0cc77c54e2d6fc94a8625d350677ad39e23a0f79d6df522f7b467f11`。归档均已检查可读，旧镜像保留为 `sma-center:before-christmas-20261225T133038Z`，文件名采用服务器 UTC。备份时短暂停止并恢复中心，构建完成后再切换；没有实际演练回滚或数据恢复。
- 交付源码包 SHA-256 `17ebd7886724dd1f89dc9d7b481624227442371c5c721d2f8eafbd828f160ecc`。291 个交付文件在主机及运行容器中全部通过 SHA-256 对比；本节为后续文档记录，容器内文档保留业务镜像构建快照。
- 升级前后 resources=24、user_preferences=1、agent_credentials=8、database_credentials=6、dashboards=1、card_definitions=0、card_states=0，七张表的完整行摘要均一致。8 条 Agent 凭据与 6 条数据库凭据均可解密；只输出数量，没有输出原文。`secrets.json`、`totp-auth.json`、`oidc-clients.json`、`oidc-signing-key.pem` 字节摘要均一致，有效 Compose 配置摘要也不变。原外部卷 `sma-center-data`、端口、网络、现场 override、TOTP 与客户端注册保持，没有重启/安装 Agent 或修改数据库账号。
- 生产 HTTP 验收：healthz、登录页、christmas.css/js/SVG 为 200 且 MIME 正确；固定 HTTP IP SSO issuer 与 S256 保持。资源、面板和资产 API 未登录返回 401，伪造内部身份头仍为 401，外部 Origin 写入返回 403。原生页面只新增本站静态脚本来源，未开放内联执行或第三方脚本，表单来源保护保持。
- 生产浏览器实际看到圣诞登录页，并验证暂停飘雪、刷新后保留与恢复动效。仅改变验收浏览器的本地外观选择；未输入生产 TOTP、重新绑定验证器、退出所有设备、保存生产测试面板或发起业务 SSO 授权。已登录控制台、深浅色与手机布局、减少动效和关闭恢复原色由隔离环境验证；未在生产物理手机或屏幕阅读器验收，也未重新逐台检查所有 Agent 可达性。
- 完整隔离回归 146/146、零跳过，包含资产浏览器用例；ESLint、TypeScript、生产构建、文档链接和 diff 检查通过。隔离预览服务器已关闭。仓库未配置远端 CI，不将本地验证描述为 GitHub Actions 通过。详细操作见[圣诞主题](christmas-theme.md)。

## 2026-11-07 数据库资源与独立事件页上线（历史部署）

- [PR #18](https://github.com/Leexxin/sma-center/pull/18) 已合并，生产业务提交 `017962359021377d200dbdbc112015877757d8c4`，运行镜像 `sha256:5c3caa3b37fd1678db48e22430f31a6fe8e27e0320d09bab8106fd251b6386ed`，另标记 `sma-center:017962359021`。北京时间约 15:19 完成切换，容器 running/healthy，入口仍为 `http://192.168.33.124:8080`。
- 服务器地址支持裸 IPv4/IPv6 和带端口 IP，Agent API 地址仍使用 HTTP/HTTPS；事件使用独立 `/events` 页面，旧查询入口跳转，不再回到总览弹窗；站点不显示状态圆点或状态文字。图标拒绝跨来源替代，并提供独立业务图标地址设置。
- 归档 SHA-256 `4bd0762113b74382a4e5ebb8b198395691c5c2e93d71b4de0c618bf483279696`。239 个 Git 跟踪文件在主机与运行容器中逐项 SHA-256 核对一致。本记录为随后文档提交，不重建镜像，容器内文档保持业务构建快照。
- 升级前整卷备份 `/root/sma-center-backups/sma-center-20261107-071509.tar.gz`，SHA-256 `3536775c3228ef144b3eb1a2f239dbc8e0fc55c1aae84f0c7b2a36f863e2a328`；源码快照 `/root/sma-center-backups/source-20261107T071509Z.tar.gz`，SHA-256 `8c05fe92f55fe528cb8e1a288d61300b4a7849d1fdd2f0a7da82a8b23350d02e`。两份归档已检查可读，文件名使用服务器 UTC。旧镜像保留为 `sma-center:rollback-20261107T071509Z`，未演练回滚或恢复。
- 沿用原外部数据卷、端口、网络和自动合并的现场 Compose override，配置摘要保持一致。迁移 `0010_spicy_obadiah_stane.sql` 增加 database_credentials 表与资源元信息列。切换后、导入前核对七张原表的全部原字段及认证文件摘要一致，8 条原 Agent 凭据可解密；仅从资源比较投影中排除本次新增列。
- 本次即时基线为 11 条资源，未恢复历史已不存在的条目。根据用户明确提供的资料，使用关闭回显、分行内存管道和标准输入幂等导入工具新增 6 条数据库资源，created=6、updated=0，资源总数为 17。密码不写入命令参数、明文文件、Git、日志、URL 或备注；仅在加密表持久化。没有在数据库服务器上创建/修改账号或重启服务。
- 数据库主机 `192.168.33.80` 的现有 Docker 映射只读核对与所填端口一致。新增连接为 MySQL app/root（3306）、PostgreSQL app/postgres（5432）、Redis default（6379，DB 0）、Elasticsearch elastic（9200）；业务账号默认库为 appdb，未提供默认库的管理员记录留空。权限/用途按用户资料录入，未登录数据库验证账号、密码或实际权限，不宣称已接入数据库性能监控。
- 导入后核对 6 条数据库密码均可在各自独立资源认证上下文解密；连接元信息只含服务、主机、端口、用户、默认库、用途，不含密码。原有 11 条资源仍在，非图标字段投影摘要一致；原设置、Agent 凭据、面板、卡片内容与认证文件摘要一致。站点图标修正允许仅改变目标站点的图标、图标来源与更新时间，未以整表完全相同描述这项授权修改。
- 现存站点为 Halo 后台、个人主页和 Bark-center。前两项使用已安装 Halo 包内真实 favicon（各 15086 字节，SHA-256 `5c89eede4ee8a8323411c2b4a1bcfa498ad31766cd4663dad3a9d62923ca456d`），Bark 使用其实际前端 favicon.svg（350 字节，SHA-256 `78c0fc3987611dcee955ff6bb17200e57979b5d619317a8064148ba81726c38e`）。内嵌图像已写入对应原资源，清除旧图标来源；没有放开 SSO 保护、抓取登录会话或恢复已删除的 Zabbix 站点记录。
- 生产只读检查：healthz/CSS/登录/图标为 200，图标、应用目录、资源、面板、观测及卡片 API 未认证/伪造内部身份头均 401；含 `/events` 的受保护页面均跳转登录，外部 Origin 写入为 403；固定 SSO issuer、S256 和单个仅公钥 JWKS 保持。8 台 Agent 均有新鲜样本和有效 CPU；快照为 4 台 valid、4 台 partial，原文件系统采集异常未被隐藏或冒充修复。
- 完整隔离回归 97/97、零跳过，ESLint、TypeScript、本地与服务器生产构建、文档链接及 diff 检查通过。浏览器用例覆盖裸 IP 表单保存、反复从资源进入独立事件页、站点无状态、数据库密码加密/不回显/保留/JSON 排除、连接资料备份、幂等导入及失败回滚、SSO 图标误取防护。仓库没有 GitHub Actions 工作流，不将本地检查描述为远端 CI。
- 本次未重新进行生产浏览器交互验收：上一轮电脑使用工具因当前浏览器 URL 访问限制停止，未绕过限制或导出会话。生产验证为部署、数据保留、加密凭据、业务静态图标与只读 HTTP 检查；页面交互依据隔离回归。未执行生产故障注入、发现、恢复或外部业务授权。

## 2026-11-07 状态圆点与站点图标上线（历史部署）

- [PR #16](https://github.com/Leexxin/sma-center/pull/16) 已合并，生产业务提交 `8f4d525460475bf6cbc8bb5021413901f76a5dbe`。运行镜像 `sha256:0cd916d593ddc1819db334ad016103b559039643bd9c7da67d6dcc6bd5b6bde7`，另标记 `sma-center:8f4d52546047`；北京时间约 14:17 完成容器切换，running/healthy，入口仍为 `http://192.168.33.124:8080`。
- 采集状态改为正常绿点、异常黄点、未知灰点，悬浮或键盘聚焦显示状态和错误详情；站点支持实际 favicon 采集、预览、重新采集及保存，旧资源可只读获取临时图标。采集失败使用默认图标，不阻止资源保存，边界见[面板说明](workspace.md#状态圆点与站点图标)。
- 归档 SHA-256 `de6db91dde699503d4dad2dfb90b7ebb1f369fd60fb4a5d5c10cedcd9d9f876f`。230 个 Git 跟踪文件在服务器与运行容器内逐项 SHA-256 一致。本部署记录为随后独立文档提交，不重新构建业务镜像，容器内文档保留构建快照。
- 升级前整卷备份 `/root/sma-center-backups/sma-center-20261107-061522.tar.gz`，SHA-256 `a8d1768c1be13b585494d6e839cb24790a38cbd3fd02c7d010d7232e12c70b0e`；源码快照 `/root/sma-center-backups/source-20261107T061521Z.tar.gz`，SHA-256 `b2bd19a22da617c686585881c4eb52eecae3d74867be6eb5cae9ca2fd95c01c5`。两份归档已检查可读，文件名使用服务器 UTC。旧镜像保留为 `sma-center:rollback-20261107T061521Z`，未演练恢复或回滚。
- 沿用原外部卷 `sma-center-data`、端口、网络与自动合并的 `compose.override.yaml`，有效 Compose 配置和 override 字节摘要保持一致。未轮换 Token、重置 TOTP、修改 SSO 注册或重启 Agent。
- 迁移 `0009_legal_mystique.sql` 已执行，迁移记录共 10 条；resources 新增 site_icon 列，NOT NULL、默认空字符串。比较时仅从资源行投影中排除新增列，原有全部字段摘要与切换前即时基线一致；另验证列结构与迁移记录，未将结构变化掩盖为整表完全相同。
- resources 12、users 1、user_preferences 1、agent_credentials 8、dashboards 1、card_definitions 0、card_states 1。七张表的原字段行摘要一致；主密钥、TOTP、SSO 客户端及签名私钥文件字节摘要一致，8 条 Agent 凭据均能解密。没有输出真实凭据或卡片内容。
- 生产只读 HTTP 验收：healthz/CSS/登录/图标为 200，CSS 含黄绿圆点及 favicon 样式；图标采集、应用目录、资源、面板、观测及卡片 API 未认证/伪造内部身份头均为 401，受保护页面跳转登录，外部 Origin 写入为 403。固定 SSO issuer、S256 与单个仅公开公钥的 JWKS 保持不变。
- 在运行容器中使用已部署采集函数只读检查 4 个站点：2 个获取到 PNG（各 2702 字节），另外 2 个回退默认图标。Halo 后台和个人主页的初始页面响应为 200，但未解析出可用图标声明，`/favicon.ico` 返回 404；没有据此断言浏览器执行脚本后也不存在图标。检查未把采集结果写入资源或修改站点配置。
- 后续采样确认 8 台 Agent 均有 90 秒内新样本和有效 CPU；3 台 valid、5 台 partial，异常仍为原有 `filesystem:collection_failed`，新样本保留错误详情。本次没有修复或掩盖上游文件系统采集问题。
- 合并前完整隔离测试 92/92、零跳过，涵盖实际图片解码、编辑预览/重新采集、保存与备份还原、旧库迁移及状态点颜色和悬浮/聚焦详情；ESLint、TypeScript、本地及服务器生产构建通过。仓库没有 GitHub Actions 工作流，未将本地验证描述为远端 CI。
- 本次生产浏览器实机验收未完成：电脑使用工具因当前浏览器 URL 的访问限制停止，未继续操作或绕过限制。没有读取/导出浏览器会话、输入动态码、添加测试资源、保存测试设置、执行恢复/故障注入或替用户确认外部业务授权。界面交互验证以隔离浏览器回归为依据；生产已核对服务器、数据、迁移与只读 HTTP 行为。

## 2026-11-07 资源与导航修复上线（历史部署）

- [PR #14](https://github.com/Leexxin/sma-center/pull/14) 已合并。生产业务提交 `2cc8f030abc719a72cf27dfe58dd5168c98d19bb`，运行镜像 `sha256:b3a14809f09b0af6e632fc52fdcad5077d31d3b8cbe83bae72ee0410746a3dee`，另标记 `sma-center:2cc8f030abc7`。北京时间约 10:40 完成容器切换，running/healthy，入口仍为 `http://192.168.33.124:8080`。
- 业务应用并入资源页，移除独立导航，旧 `/applications` 转至资源页应用类型；修正筛选布局、事件查询参数切换，并为异常状态提供采集器/错误码详情。没有数据库迁移、认证重置或 Agent 变更。
- 归档 SHA-256 `86d19d044b13c98e1a8eabd938eaceb189c6b20727013f9950e1ce1b66f302f2`。223 个跟踪文件在服务器及运行容器内逐项 SHA-256 核对一致。本条部署记录为随后单独文档提交，容器内文档保持业务镜像构建快照。
- 整卷备份 `/root/sma-center-backups/sma-center-20261107-023739.tar.gz`，SHA-256 `c6852a691bfb91fe3bd26c997038036c2439bcbafda2364e9abb4564337c08b9`；源码快照 `/root/sma-center-backups/source-20261107T023739Z.tar.gz`，SHA-256 `52ac3961833a048d83aa6199e3557cd1ecc5d01d06226b908c5f9708d3629cea`。两份归档均已检查可读，文件名采用服务器 UTC。旧镜像保留为 `sma-center:rollback-20261107T023739Z`；未演练回滚或恢复。
- 保留原 `sma-center-data` 外部卷、端口、网络和自动合并的 `compose.override.yaml`。有效 Compose 配置摘要、现场 override 摘要与升级前一致；历史源码目录保留，未清卷或删除用户配置。
- 以切换前即时只读基线核对，resources 12、users 1、user_preferences 1、agent_credentials 8、dashboards 1、card_definitions 0、card_states 1，七张表的全部行摘要一致。主密钥、TOTP 状态、SSO 客户端与签名私钥字节摘要一致，8 条加密 Agent 凭据均可解密。没有导出真实凭据或用户卡片内容。
- 重启后首轮 CPU 差分暂无基线，随后两轮采样确认 8 台 Agent 均有 90 秒内新样本和有效 CPU；3 台 valid、5 台 partial。5 台异常均为上游 `filesystem:collection_failed`，新样本均已包含异常详情。本次展示已知采集异常，没有将其隐藏或宣称修复上游问题。
- 生产只读 HTTP 验收：healthz/CSS/登录/图标 200；应用目录、资源、面板、观测、卡片定义及内容 API 未认证/伪造内部身份头均 401；受保护页面跳转登录；外部 Origin 写请求为 403。固定 SSO issuer、S256 及单个仅含公钥的 JWKS 均保持。
- 使用用户现有 Chrome 登录会话刷新实机核对：登录仍有效、原面板及待办内容保留；资源页显示原 12 条资源与 5 项业务应用，应用筛选有效，独立业务应用菜单已移除，筛选布局无重叠。从资源页点击“事件”正常打开事件窗口，内容为暂无事件；在总览聚焦异常状态可读到 `filesystem · collection_failed`，其余 CPU/内存/系统盘值继续显示。没有输入动态码、修改资源/卡片/设置、创建事件或确认外部业务授权。
- 合并前本地完整隔离回归 83/83、零跳过，生产构建与 ESLint 通过；本次服务器 Docker 构建通过。仓库没有 GitHub Actions 工作流，未将本地测试称作远端 CI。生产没有进行写入测试、故障注入、物理手机、断网或外部客户端回调验收。

## 2026-11-06 卡片管理与插件扩展上线（历史部署）

- [PR #12](https://github.com/Leexxin/sma-center/pull/12) 已合并；生产业务提交 `f51a5d08cf81aa4ece5d23c8c507648e6b2a1bba`，镜像 `sha256:c1b8e0d5f152cded78784fa18db5a44526cd6259fd8513acc11ba3ee721ece8f`，另标记 `sma-center:f51a5d08cf81`。容器 running/healthy，入口仍为 `http://192.168.33.124:8080`。
- 修复 HTTP IP 下添加卡片失败、浏览卡片触发布局编辑的问题。生产登录页的只读浏览器探测确认 secureContext=false、randomUUID 不可用、getRandomValues 可用；新客户端 ID 生成不再依赖 randomUUID。普通添加确认直接保存，布局编辑中则加入草稿。
- 资源使用独立 `/resources` 页面，融合既有分类；状态读取自动上报。新增 `/cards` 卡片管理和 `/plugins` 插件入口，交付时钟、倒数日、备忘录、待办、自定义字段及 JSON 声明式包导入/导出。规范、五份可导入示例和边界见[卡片插件规范](card-plugins.md)。
- 归档 SHA-256 `5d6d65a6689b14abf1ea92306d60a9d0ed420f4901ab14dac2e85fd898644186`。服务器和容器中 222 个跟踪文件逐项 SHA-256 核对一致；本条记录为后续独立文档提交，不重建业务镜像，容器内文档保留构建快照。
- 升级前整卷备份 `/root/sma-center-backups/sma-center-20261105-180554.tar.gz`，SHA-256 `cc9019cf609f9519a29d7a2f6c46bb5f52fb13f5852d70fcb0939951d46be1eb`；源码快照 `/root/sma-center-backups/source-20261105T180556Z.tar.gz`，SHA-256 `2119d4d3231c3e517b859a0bb7c3430c61aba527b0f70b4d69f0f016f47cbd28`。两份归档已检查可读，时间为服务器 UTC。旧镜像为 `sma-center:rollback-20261105T180556Z`。
- 沿用原 `sma-center-data` 外部卷、端口、网络与 Compose 组合；配置摘要保持不变，现场 override 与升级前源码快照字节摘要一致。保留历史源码目录；未重绑验证器、轮换凭据、修改 SSO 注册或重启 Agent。
- 用本次升级前即时基线核对：资源 12 条、偏好 1 条、面板 1 条、加密 Agent 凭据 8 条，全部行内容摘要一致；主密钥、TOTP、SSO 客户端及签名私钥文件字节摘要一致。用户在上次上线后对布局和偏好的修改保留，没有恢复历史基线覆盖它们。
- 迁移 `0008_abandoned_terrax.sql` 已应用，新建 card_definitions、card_states；核对时两表均为 0 行，内置类型由程序提供，不需要写入生产测试定义。原数据表未迁移改写。JSON 备份增加可选类型与内容字段，仍不包含认证或 Token。
- 后台 8 台 Agent 继续产生新样本，8 台均在 90 秒内且有有效 CPU；5 台 partial、3 台 valid，与既有上游采集质量一致。事件表核对时为 0；未执行故障注入。
- 生产只读验收：healthz/CSS/登录/图标 200；资源、面板、观测、卡片定义和卡片内容 API 未认证或伪造内部身份头均 401；三个管理页面未认证均 303 至登录；外部 Origin 写入 403。SSO issuer、S256 和单个公开 JWKS 保持原配置。
- 完整 82/82 测试通过，无跳过；Lint、本地生产构建与服务器 Docker 构建通过。隔离 Chrome 覆盖缺少 randomUUID、浏览不写布局、资源分类和凭据保留、文件导入/非法包拒绝/冲突、增强卡片添加、字段变更后重配、备忘待办持久化、备份恢复、移除内容清理、后台采样、三种屏宽及原认证/SSO/版本流程，实际截图已人工检查。
- 未在生产添加/删除测试资源或卡片、导入插件/备份、保存测试布局、执行发现或上传；未替用户真实登录或授权外部客户端，也未进行物理设备、断网或回滚演练。功能写入以隔离回归为依据。旧镜像不识别 type=plugin：用户开始使用增强卡片后应部署兼容修复版本，不能无条件切换旧镜像；恢复升级前完整备份会丢失后续修改，须另行授权。

## 2026-11-06 统一控制台上线（历史部署）

- [PR #10](https://github.com/Leexxin/sma-center/pull/10) 已合并；生产业务提交 `5c6f6e75e1925a1c14bc17258fabec833489743a`，运行镜像 `sha256:a887d80210450208dae9fe6e5f690017999a2547d4921b78cb8c0562a8326cf2`，另标记 `sma-center:5c6f6e75e192`。容器 running/healthy，入口仍为 `http://192.168.33.124:8080`。
- 总览现在直接管理资源、连接与备份；旧资源页兼容跳转。版本中心、服务器详情、业务应用、安全设置、TOTP、OIDC 同意及错误页使用共用设计变量与页面框架，详见[统一控制台方案与实现](unified-console.md)。没有新增数据库迁移或更改认证协议。
- 归档 SHA-256 `cec45660f174f9a7660523004ed6742eb4f79ee319f711972d8bab73e89129ea`。部署后 201 个跟踪文件在服务器与容器中逐项 SHA-256 核对一致；本条上线记录为后续独立文档提交，不重建业务镜像，容器内文档保持构建时快照。
- 升级前整卷备份 `/root/sma-center-backups/sma-center-20261105-172211.tar.gz`，SHA-256 `f0c0cd139b4e32d920f315076c49c42dfc4e722738755cb04298746b85e4e078`；源码快照 `/root/sma-center-backups/source-20261105T172212Z.tar.gz`，SHA-256 `f2779b9d2c07a3f7cca4827cfd82386e8f976ecac7037d5677343640b146f7f8`。两份归档已检查可读，时间为服务器 UTC。旧镜像保留为 `sma-center:rollback-20261105T172212Z`。
- 归档覆盖前将旧 `app/dashboard.tsx` 和 `app/workspace.css` 移入 `/root/sma-center-backups/removed-20261105T172212Z/app/`；当前源码及容器不再包含旧面板实现。现场历史 `releases/049016b` 保留，不参与构建。
- 沿用原外部卷 `sma-center-data`、端口、网络和 Compose 组合；配置摘要保持不变，`compose.override.yaml` 与升级前源码快照字节摘要相同。未轮换 Token、重绑验证器、修改 SSO 注册或安装/重启任何 Agent。
- 升级前后资源 12 条、偏好 1 条、面板 1 条、加密 Agent 凭据 8 条，四张表全部行内容摘要一致。`secrets.json`、`totp-auth.json`、`oidc-clients.json`、`oidc-signing-key.pem` 字节摘要一致。仅记录摘要，不保存明文秘密或会话。
- 后台 8 台 Agent 均继续产生 90 秒内的新样本，8 台均有有效 CPU；5 台 partial、3 台 valid，属于原有上游采集质量，本次未修复或掩盖。事件表核对时为 0。
- 生产只读验收：healthz、公共 CSS、图标与登录页均为 200；未认证及伪造内部身份头的资源/面板/观测 API 均为 401；受保护页面为 303 至登录；跨来源写请求为 403。SSO issuer、S256 和单个公开 JWKS 保持原配置。独立无会话浏览器检查生产登录页 1440/390 宽度通过，没有操作真实动态码或替用户授权。
- 本地完整 76/76 测试通过、无跳过，Lint 与生产构建通过，服务器 Docker 生产构建也通过。隔离 Chrome 覆盖资源新增/加入面板/空 Token 保留、旧入口跳转、布局与备份、跨页主题、1440/768/390 宽度、后台持续采样、版本同步、原生认证和 OIDC。实际截图已人工检查。
- 生产未主动新增/修改/删除资源、保存测试布局、导入恢复或执行版本上传、发现任务；已登录业务操作以隔离浏览器回归为依据，没有宣称本次完成真实 TOTP、外部业务回调、物理手机或故障/回滚演练。回退时先确认业务任务状态，使用本节旧镜像与对应源码快照，沿用原 Compose 和卷；不恢复旧数据覆盖后续修改。

## 2026-11-06 可配置面板与持续采样上线（历史部署）

- 功能 [PR #7](https://github.com/Leexxin/sma-center/pull/7)、现场构建范围修复 [PR #8](https://github.com/Leexxin/sma-center/pull/8) 已合并；生产业务提交为 `ac0e8b707282a08f60786b57d701f3b6d1dc1e69`。运行镜像 `sha256:8782caab9f9422c186b4c9375dee93f3b9bd76a174bf704e9df50046c5f0aa1e`，另标记 `sma-center:ac0e8b707282`，容器 running/healthy。
- 首页切换为多面板与可配置卡片，支持拖拽/按钮排序、四种尺寸、撤销/重做、草稿、revision 冲突保护、文本与历史卡片。采用选定的蓝色 S 图标，移除欢迎口号、重复身份标签与常驻拖拽文字；原资源、发现、版本中心、SSO 和安全入口保留。功能、迁移与限制见 [面板与卡片](workspace.md)。
- 首次生产构建因 `/opt/sma-center/releases/049016b` 现场旧源码被 TypeScript 纳入检查而失败，当时仍由旧镜像运行且健康，没有启动失败的新版本。PR #8 排除根目录快照后构建成功；未删除旧快照，`app/sma/releases/` 版本中心页面仍在编译路由清单。交付归档 SHA-256 为 `e02cdf5bb3fb82dafe60259463fec16b0bd643028ea1f584a3ccea19ee360892`。
- 按原 `compose.yaml` 与现场 `compose.override.yaml` 构建、切换；端口 `192.168.33.124:8080`、外部卷 `sma-center-data` 和 Compose 配置摘要保持不变。没有更改网络、重置验证器、轮换 Token、修改 SSO 客户端或安装/重启 Agent。
- 最近升级前整卷备份 `/root/sma-center-backups/sma-center-20261105-163130.tar.gz`，SHA-256 `1f29004695b417b62a97f52600d2cae468d88fa5a45216c1050ba5370de4e6b0`；对应旧业务镜像保留为 `sma-center:rollback-20261105T163132Z`。应配套使用首次交付前的旧源码快照 `/root/sma-center-backups/source-20261105T162412Z.tar.gz`，SHA-256 `a831d11f9502648253e3a1c4a76dcef80cac16b8db51958d321676a5e9d37f24`。两份归档均已检查可读。文件名为服务器 UTC，北京时间已是 11 月 6 日。
- 首次尝试的完整备份 `sma-center-20261105-162411.tar.gz` 及后续源码快照 `source-20261105T163132Z.tar.gz` 也予以保留；后者是首次失败后已交付 PR #7 的源码状态，不能当成与旧业务镜像对应的原始源码。
- 上线前后均有资源 12 条、用户记录 1 条、偏好 1 条、加密 SMA 凭据 8 条；资源、偏好和凭据整表内容摘要一致。`secrets.json`、`totp-auth.json`、`oidc-clients.json`、`oidc-signing-key.pem` 与升级前整卷备份字节摘要一致。打开首页正常更新用户 last_seen_at，不将用户整行摘要不变作为验收条件。未输出真实凭据、密钥或会话。
- 新增 dashboards、monitor_samples、monitor_events 表；原资源 ID 和凭据存储不变。现有会话打开生产新版首页成功，自动生成一个总览面板。没有在生产保存测试布局、创建测试资源、导入备份、重绑验证器或进行故障注入。
- 后台已覆盖 8 台既有 Agent，连续多个周期产生持久历史；核对时 8 台均有有效 CPU 数值。上游 5 台返回部分采集错误、3 台返回完整数据，界面按 partial/valid 显示并保留有效 CPU/内存/系统盘，不把部分异常涂成全部正常。本次未更改或排障修复这些 Agent；核对时事件表为空，未在生产制造负载验证告警触发。
- `/healthz` 返回 200/ok，未认证 `/api/dashboards` 和 `/api/observability` 返回 401，`/favicon.png` 返回 200。SSO Discovery 为原 HTTP IP issuer，PKCE 仍为 S256。正式业务系统的重新登录/回调流程未在本次生产验收中主动执行。
- 切换后已对业务提交的 192 个 Git 跟踪文件进行 SHA-256 核对，服务器交付源码与运行容器全部一致；后续上线记录与回退说明为独立文档提交，不重建上述业务镜像，容器内文档仍为构建时快照。
- 业务版本完整回归 76/76 通过、无跳过，包含隔离 Chrome、原生认证、SSO、卡片表单、布局持久化、桌面几何、窄屏、并发冲突、备份及无首页持续采样。Lint 和本地生产构建通过，并人工检查实际截图；构建隔离修复额外用故意含类型错误的旧快照验证构建/Lint通过，单元回归 72 通过、4 个浏览器入口按默认条件跳过。仓库未配置远端 CI，不声称 GitHub Actions 已通过。
- 尚未交付数据库/中间件性能连接器、站点主动探测、日志/链路、外部通知或多进程采样；新资源类型当前支持资源卡片与入口。手机只在隔离浏览器验证，未做生产物理触屏、屏幕阅读器、生产规模压测或实际回滚演练。旧 UI 不识别新资源类型；回退条件与恢复的数据损失边界见面板文档及运维手册。

## 2026-11-04 PR #5 版本同步优化上线（历史部署）

- [PR #5](https://github.com/Leexxin/sma-center/pull/5) 已合并，生产业务源码为 `4d888f67545c082303fad4fd49c899de107bd1e6`。运行镜像 `sha256:a9831a90b3ce0cf50040c36a31f8107a3a6b6d4b3204bb89ddd00584f7ef55bf`，另标记 `sma-center:4d888f67545c`，容器 running/healthy。
- 按原 `/opt/sma-center/compose.yaml` 和 `compose.override.yaml` 构建并切换，端口 `192.168.33.124:8080`、外部数据卷 `sma-center-data` 和两个 Compose 文件摘要均保持不变。没有调整网关/网络、重置 TOTP、轮换 Token、修改 SSO 客户端或执行 Agent 安装。
- 备份前同步任务为 Windows v0.3.0-rc.1 completed；切换前再次确认没有运行中的任务。完整卷备份 `/root/sma-center-backups/sma-center-20261104-143756.tar.gz`，SHA-256 `ad8645b213456fe2e7aa5f691fc00123770492b74a3ae81fe7109fd1e4c7c739`；源码快照 `/root/sma-center-backups/source-before-pr5-4d888f67545c.tar.gz`，SHA-256 `66ce8b959bdb64bfcad1612731181e3b4e39721e93cec105bfa98c5823f1592c`。归档均检查可读，旧镜像保留为 `sma-center:before-pr5-4d888f67545c`。文件名使用服务器 UTC。
- 上线前后资源 12 条、用户偏好 1 条、用户记录 1 条、Agent 凭据 8 条，四张表的全部行内容摘要一致；8 条凭据均能成功解密。`secrets.json`、`totp-auth.json`、OIDC 签名私钥及客户端表字节摘要一致，TOTP 仍绑定；没有输出真实密钥、Token 或 Cookie。
- 同步状态文件在部署期间因随后执行的 v0.2.9、v0.2.8 只读核对产生正常变化，仅 comparison/job/history 改变；加密分享地址和 Release 列表保留，没有恢复旧状态覆盖新任务。新版服务实际完成 v0.2.9 核对，产生 14 个逐文件字节/耗时记录，全部镜像 SHA-256 通过；其余 6 个合集/摘要文件确实不在镜像目录，见[版本中心缺失附件说明](sma-release-center.md#验证与排障)。核对 completed 表示核对操作结束，不表示附件已全部同步。
- 生产构建与 TypeScript 检查通过。上线时对合并提交的全部 172 个 Git 跟踪文件逐项核对，服务器源码和运行容器均一致；此后部署记录为独立文档提交，不改变上述业务镜像快照。
- `/healthz` 为 200/ok；未认证版本 API 和资源 API 均为 401，版本页面为 303 至登录；SSO Discovery 为原 HTTP IP issuer，JWKS 为单个公钥且无私钥字段。已有浏览器会话可访问新版版本中心，独立任务区域可见。没有代替用户重新登录、绑定验证器或确认 SSO 授权。
- 本地此前 70/70 测试（含三组隔离 Chrome）、lint、生产构建通过；生产实际核对与凭据保留已验收。新版完整 GitHub 下载→正式附件上传→回读的生产页面联动未在本次部署中主动执行；上传兼容性在部署前已用临时状态/随机文件在同一容器环境验证并清理。没有自动补齐历史版本缺失文件，也未做生产断网、覆盖冲突或回滚演练。
- 本次没有数据库迁移或加密格式变更。需回退时使用保留的准确旧镜像及源码快照，沿用相同 Compose 配置和数据卷；先确认没有运行中同步任务，不删除或恢复空数据卷。回退只表示恢复旧同步体验，不能自动撤销用户后续已完成的附件同步。


## 2026-11-04 Software Vault 客户端接入补充

- 复用已上线的 HTTP IP SSO 中心，本次未重新构建、重启中心或更改其 Compose 覆盖文件、TOTP、外部数据卷、主密钥与签名私钥。
- 注册 `software-vault`（Software Vault），入口 `http://192.168.33.81:8096/login`，精确回调 `http://192.168.33.81:8096/auth/callback`。原空客户端表备份为 `/data/oidc-clients.before-software-vault.json`；注册表热加载生效。
- 密钥经 SSH 管道交付到 Vault 的 UID/GID 10001 受限文件；真实后端 Basic 认证内省探针通过后，已删除本次中心的一次性交付密钥。未输出任何密钥、Cookie、授权码或 TOTP。
- Vault 业务镜像为 `software-vault:59b54c0`，容器 healthy；其固定 issuer 为 `http://192.168.33.124:8080`，双方 Secure Cookie=false。真实 Discovery/JWKS、客户端认证、S256 授权跳转、无会话业务拒绝与伪造回调拒绝通过；Vault 原业务记录与加密密钥保留。
- 尚未使用真实 TOTP 完成生产浏览器授权与回调验收，没有替用户确认授权或绕过中心认证；此补充不更改上节中心上线时“空客户端表”的历史快照。

## 2026-11-04 HTTP IP SSO 上线（历史部署）

- 功能提交 `275b791`、HTTP IP 修正 `049016b`，经 [PR #1](https://github.com/Leexxin/sma-center/pull/1) 合并至 main；本次生产业务源码为合并提交 `0bf65bd9b17d3684a53da8050a52ab2716f9525c`。本节为后续部署记录，不改变业务镜像。
- 生产地址仍为 `http://192.168.33.124:8080`，不要求 HTTPS、域名或证书。明确配置的 `SMA_CENTER_SSO_ISSUER` 与此地址相同，`SMA_CENTER_SECURE_COOKIES=false`，客户端表路径 `/data/oidc-clients.json`。
- 原 Compose 配置和端口保留，新增现场文件 `/opt/sma-center/compose.override.yaml`，由普通 `docker compose` 自动加载；运行标签确认同时使用原 compose.yaml 和该覆盖文件。后续升级、备份与回滚需保留现场覆盖配置，不能只核对基础 compose.yaml。没有修改网卡、防火墙、外部卷名或 TOTP 绑定。
- 完整数据备份 `/root/sma-center-backups/sma-center-20261104-082343.tar.gz`，已检查归档可读；源码快照 `/root/sma-center-backups/source-before-sso-20261104-082342.tar.gz`；旧镜像保留为 `sma-center:before-sso-20261104-082342`。文件名使用服务器 UTC，北京时间为 2026-11-04 下午。备份时短暂停止并恢复服务，构建完成后再切换新容器。
- 在服务器成功完成 Docker/Next.js 生产构建；业务镜像另标记为 `sma-center:0bf65bd9b17d`，运行容器镜像标识为 `sha256:0c4a78dc128eb7e31db89770331a0838205ddddcad0479afcbdb3f8354079f9e`，状态 running/healthy。
- `/healthz` 返回 200/ok；`/.well-known/openid-configuration` 返回固定 HTTP IP issuer 和 S256；`/oidc/jwks` 返回一个 RS256 公钥，不含私钥字段。未登录 `/applications` 返回 303 至登录页、`/api/resources` 返回 401，伪造内部身份头仍为 401，伪造 Origin 的写请求返回 403。浏览器实际打开生产入口显示原 TOTP 动态码登录页。
- 升级前后均有 12 条资源、1 条用户偏好、7 条 SMA 凭据，7 条原 Agent 凭据均能成功解密。`secrets.json` 字节摘要保持一致，TOTP 加密种子、ownerId、会话代次与升级前备份一致；没有输出 Token、种子、Cookie 或备份内容，没有重新绑定/重置验证器，也未强制退出已有中心会话。
- 升级前版本同步任务为 completed，未在同步传输中途重启。数据仍来自同一独立外部卷 `sma-center-data`。启用 SSO 时创建空客户端表并由服务首次生成签名密钥，没有覆盖既有主密钥或数据库；验收时注册客户端数为 0，没有自动注册 Software Vault、量化平台或替业务系统轮换凭据。
- 交付后核对已合并版本的全部 170 个 Git 跟踪文件：服务器源码与运行容器均通过 SHA-256 对比。后续文档记录为独立提交，应区别于本次业务镜像所含文档快照。
- 本地 Node 22.22.0 完整测试 62/62 通过、无跳过，含两个不同 HTTP 主机的隔离浏览器登录/退出回归；lint 和本地生产构建通过。仓库未配置 GitHub Actions 工作流，本次没有声称远端 CI 通过。服务器已验证公开 SSO 接口及数据/鉴权保留，但尚未在生产注册实际业务客户端或完成 Software Vault 的真实回调联调；原有 Agent 网络可达性未重新逐台验收。
- 详细接入与注册步骤见 [SSO 手册](sso-integration.md)。回滚到旧业务镜像时，也需还原本次前的 Compose 配置（包括移除本次新增的 SSO 覆盖文件），保留数据卷；不要通过删除密钥或恢复空卷实现回滚。本次没有实际执行回滚或数据恢复演练。

## 2026-10-17 SMA 指标规范对齐（历史部署）

- 功能提交 `dba8952`，真实 Agent 联调修正提交 `54c0831`，均已推送 `Leexxin/sma-center` 的 main。最终生产业务镜像对应 `54c0831`；部署记录为后续文档提交，不改变业务镜像。
- 部署目录仍为 `/opt/sma-center`，通过 Git 归档交付、Docker Compose 构建和切换；没有数据库迁移、网络调整、认证重置或凭据轮换。独立外部卷仍为 `sma-center-data`。
- 最终运行镜像 `sha256:149e4fd900aaf4cc3d5a8f9e2c221bbd7c46b693861c181839e9828e3c5666ef`；容器 healthy，`/healthz` 返回 ok，未认证 `/api/resources` 返回 401。原有浏览器登录会话仍可正常访问页面。
- Agent 程序版本与协议分开展示；旧版通过 `/version` 回退。服务端按需采样、30 秒缓存/并发合并，首次 CPU/I/O 留空，第二轮才计算；系统盘按挂载点匹配，磁盘详情显示每秒吞吐及 IOPS。
- 联调发现 Linux 部分挂载点失败仍返回有效根盘，已修正为保留有效容量并同时提示采集器异常。Windows 推导启动时间有毫秒抖动，已允许非整数启动时间 1 秒内偏差，避免每轮误判重启；实际重启和计数器回退仍重置基线。
- 在最终容器中间隔 31 秒读取两轮真实 Agent：开发服务器 `v0.2.3`、OpenWrt `v0.2.7`、Windows `v0.3.1-rc.1` 首轮 CPU 均为 null，第二轮约为 0.33%、1.17%、16.21%；系统盘约为 75.72%、0.33%、14.25%。已验证读写吞吐、IOPS 的有效差分及真实零值，Linux filesystem 部分错误不再隐藏有效系统盘。
- Chrome 实际页面验证了 Linux/Windows 卡片、第二轮 CPU、系统盘、负载非百分比展示，以及 Windows 悬浮详情中的 Agent 版本、协议、平台、容量、吞吐、IOPS 和不支持字段。未执行手机布局和全套明暗主题回归，也没有在生产重新绑定验证器或修改用户设置。
- 采样时文件服务器、数据库服务器和 sma-center 对应的已配置 Agent 地址均返回 ECONNREFUSED，`/healthz` 和 `/version` 也不可达；其中后两者在部署前已报连接错误，文件服务器在本次联调早期曾可读、随后连接被拒绝。面板按不可达展示，不以虚构零值代替。本次没有修改这些 Agent 的安装、监听或防火墙配置，恢复 Agent 连通性属于后续排障。
- 前后均保留 8 条资源、1 条用户偏好、7 条 SMA 凭据；TOTP 仍绑定，版本同步任务状态仍为 completed，发布前没有运行中的同步任务。未读取或输出实际 Token、验证器种子和会话 Cookie。
- 本地全套测试 52 项通过、1 项按现有条件跳过，新增 9 组指标回归均通过；Lint、本地及服务器生产构建通过。
- 完整数据备份 `/root/sma-center-backups/sma-center-20261017-064245.tar.gz`（已检查归档可读），源码快照 `/root/sma-center-backups/source-before-metrics-20261017-064247.tar.gz`；回滚镜像 `sma-center:before-metrics-20261017-064247`。文件名使用服务器 UTC。两轮发布共用本次升级前完整备份，未删除旧镜像或旧备份。
- 指标口径和当前限制见 [SMA 指标说明](sma-metrics.md)。长期历史、独立 Worker、PostgreSQL/Redis 队列等架构规划尚未在本次部署实施。

## 2026-10-16 发起的版本目录改造（历史部署）

- 功能提交 `843168ae350b8ba5fa871420d5cbdc2ee7bd2b89`；后续半文件恢复回归测试提交 `9bf5502`，均已推送 GitHub。业务镜像以功能提交构建，后续测试/部署文档提交不改变业务代码。
- 新容器已上线且 healthy，实际运行镜像 `sha256:393b761b10b434534003dbe398336c6cec057954d53bb83b3ea08a1123d8a775`；访问入口仍为 `/sma/releases`，未登录 API 返回 401。
- 布局升级为 `version-folders-v1`：按 GitHub 标签在分享根目录建立 `/<tag>/`，核对和上传只操作对应版本目录，不写共享根目录，不跨版本覆盖。旧根目录核对结果已失效，旧任务标注为历史根目录记录。
- 用户提供的分享根目录在本次开始时确认为空。已实际从 GitHub 同步最新稳定版到 `v0.2.4/`：18/18 附件 SHA-256 全部一致。最终根目录仅有 v0.2.4 文件夹，根目录普通文件数为 0，版本目录文件数为 18。
- 其他 Release 保留可选择同步能力，本次没有自动填满所有历史版本，也没有建立跨版本 latest 别名。
- 修复空分享目录 upload → browse 的同分享跳转；取上传令牌时保留 Cookie，拒绝其他主机/分享及登录页跳转。
- 真实慢链路触发旧 60 秒限制，导致本次新建目录中安装包合集残留 12,764,223 字节半文件，完整发布大小为 22,902,709 字节。已核对其文件名、生成时间和大小，确认是本次上传产生；先备份到 `/data/release-sync-partial-backup-1792165941843.bin`（0600），再仅允许替换这一半文件，未覆盖其他冲突项。恢复后的完整附件已通过 GitHub 摘要和回读验证。
- 二进制传输超时调整为 10 分钟，元数据仍为 60 秒；已一致的 9 个附件在继续同步时跳过，只补齐剩余 9 个。失败及重试过程保留在任务历史中，没有伪装为一次无错误发布。
- 安装命令按版本直链与 GitHub 摘要生成。实际检查了 6 个 Linux 原生安装包命令，路径均为 `%2Fv0.2.4%2F…`，shell 语法全部有效；未执行安装。上游根目录自动安装/默认 upgrade 命令不适配新布局，页面已隐藏并提示改用原生包安装或升级。
- 本地 lint、生产构建通过，含真实 Chrome 原生认证回归的 44 项测试全部通过；隔离浏览器复验版本路径、覆盖确认、命令复制、明暗及手机布局，未发现运行异常。
- 升级前后均为 6 条资源、5 条 SMA 凭据，TOTP 已绑定。没有数据库迁移、凭据轮换或认证重置。
- 升级前数据备份 `/root/sma-center-backups/sma-center-20261016-154746.tar.gz`，源码备份 `/root/sma-center-backups/source-before-version-folders-20261016-154748.tar.gz`；回滚镜像 `sma-center:before-version-folders-20261016-154748`。这些文件名采用服务器 UTC，区别于北京时间。
- 回滚旧业务镜像会恢复旧根目录同步逻辑，回滚后不要使用旧同步按钮；已建立的版本目录不会被自动删除。重新上线版本目录模式后应重新核对。
- 同步传输在切换新容器前结束，未在任务中途重启；上线后读取持久化状态仍为 completed、目标 /v0.2.4、18/18 一致。全部 Git 跟踪源码及最新文档已与服务器交付文件逐项核对。

## 2026-10-16：SMA 版本中心上线

- 功能提交：`460f57e5dabfcf281d7a6b07791cfdaa39e1c887`，已推送 `Leexxin/sma-center` 的 main。
- 生产服务器已从交付源码重新构建 Docker 镜像并切换容器，状态 healthy；运行镜像标识 `sha256:aa827fafdf4db974097832997ee369044e5a80505ec8de86cdbd325b6b5894a8`。
- 页面入口：`http://192.168.33.124:8080/sma/releases`，工作台侧栏已加入“SMA 版本中心”。页面及 API 均存在于生产编译路由清单。
- 已加密保存用户指定的 SFTPGo 分享配置；状态文件权限 600，不在本记录中公开分享标识。
- 从新镜像实际读取 GitHub Release 和内网镜像，`v0.2.3` 的 18 个附件全部 SHA-256 一致；另外读取到 v0.2.2、Windows v0.3.0-rc.1、v0.2.0 发布条目。此为核对时的结果，不代表持续同步。
- 在服务器实际下载 `install-sma.sh` 并验证 GitHub SHA-256 成功；没有执行该脚本，没有上传或替换文件服务器上的文件。上传路径、失败中断和覆盖确认在隔离模拟服务中测试，未对生产镜像执行破坏性写入演练。
- 已确认同标签 Linux 安装文档和生命周期文档可读取；命令页按选择的标签和平台读取原文，不执行命令。
- 升级前后资源数均为 6，SMA 凭据数均为 5，TOTP 仍已绑定；没有数据库迁移或认证重置。
- 生产 `/healthz` 返回 ok，未登录访问新页面返回 303、新 API 返回 401。
- 本地 `npm run lint`、`npm run build` 通过；含真实 Chrome 原生表单回归的完整测试 33 项全部通过。隔离浏览器验证了新页面、明暗模式、手机无横向溢出、冲突确认、同标签命令、HTTP 复制降级、侧栏入口和身份/跨站拦截，未出现浏览器运行异常。
- 完整备份：`/root/sma-center-backups/sma-center-20261016-053221.tar.gz`；源码备份：`/root/sma-center-backups/source-before-release-center-20261016-053222.tar.gz`（文件名时间为服务器 UTC）。
- 回滚镜像：`sma-center:before-release-center-20261016-053222`。新功能状态单独保存在数据卷 release-sync.json，后续整卷备份将包含该文件。
- 交付后全部 Git 跟踪源码通过本地与服务器 SHA-256 核对。部署记录是后续文档提交，不改变上述运行中的业务镜像。

功能边界、冲突覆盖及非原子发布风险见 [SMA 版本中心说明](sma-release-center.md)。

## 2026-10-15 文档整理前的基线

- 本地：`/Users/lixin/dev/projects/MyProjects/sma-center`，分支 `main`，工作区干净。
- GitHub：`Leexxin/sma-center`，已执行 fetch；本地 HEAD 与 origin/main 均为 `4f22a1b5ed94162f8c580717d85c38d1e2965a31`。
- 服务器：`root@192.168.33.124`，源码 `/opt/sma-center`，不含 `.git`；不是可以直接 git pull 的工作副本。
- 对所有 Git 跟踪文件逐一进行 SHA-256 校验：服务器缺少 `tests/request-origin.test.mjs`，其余文件一致。本次交付补齐该测试文件，并同步新增文档及入口文件。
- 运行容器 `sma-center` 状态 healthy；容器内 `deploy/server.mjs` 与 `deploy/request-origin.mjs` 和本地 SHA-256 一致。
- 当前镜像未记录可独立校验的 OCI Git revision 标签，不能仅根据 `sma-center:latest` 推断完整镜像对应哪个提交。
- 本次交付后再次对 Git 跟踪文件及新增文档做 SHA-256 校验，确认本地与服务器源码一致；文档链接、代码块及差异空白检查通过。
- 本次为文档及源码补齐，不修改业务逻辑、不重建镜像、不重启服务、不重置现有验证器。

最终文档提交号由 Git 历史记录查询；不要为在文档中写入“本提交的提交号”而形成递归修改。

## 环境摘要

| 项目 | 实际配置 |
| --- | --- |
| 主机 | sma-center，Ubuntu 26.04 LTS，amd64 |
| 网络 | ens18，192.168.33.124/24，网关/DNS 192.168.33.1 |
| 网络配置 | /etc/netplan/00-installer-config.yaml，cloud-init 网络接管已禁用 |
| 容器端口 | 192.168.33.124:8080 → 3000 |
| Compose 项目/服务/容器 | sma-center |
| 数据卷 | sma-center-data，external |
| 备份目录 | /root/sma-center-backups/ |
| 认证 | 已完成单用户 TOTP 绑定；无账号密码登录 |
| 时钟 | 服务器使用 UTC，NTP 同步；手册展示日期按北京时间理解 |

尚未配置：自动异地备份、备份保留清理、持续同步监控、完整 HTTPS 代理支持。镜像加速由服务器管理员配置，具体地址不固化为通用安装默认值。

## 2026-12-12 主动上报、导航及 SSO 修复（原环境部署）

- 业务镜像对应 `095ed11a474b11d2769495029aa5280f6e4201cb`，已部署到原中心 `192.168.33.124:8080`，运行镜像 `sha256:b80b63360d52f0990e2d8ce9548f6eeebb8f4f5dd0c3826f2d14fc3831273453`。容器 healthy，仍使用原外部卷 `sma-center-data`；后续文档提交不改变业务镜像。
- 主动上报进入 `/notifications` 待确认。用户选择面板接入后才创建资源和卡片，也可忽略或重新考虑；支持快照指标主动推送，旧拉取主机继续工作。编辑已接入资源仍保留推送状态。
- 原中心实际收到 `.82` 的 Linux 候选 `v0.2.10-dev` 上报，当前一台待确认、未自动添加；原有 17 条资源和 1 个面板不变。CPU、内存样本有效，Agent 仍报告 `filesystem:collection_failed`，未隐藏该采集异常。
- `.82` 仅保留 SMA 验证，监听 `127.0.0.1:9108`。此前误建的临时中心、中心镜像、构建缓存和 `/opt/sma-center-dev` 均已清除，原 Guacamole 环境保留。不得再在 `.82` 部署中心。
- 数据连接使用独立 `/connections` 页面；旧查询参数入口重定向到新地址，侧栏反复切换不再回总览。版本中心改名“SMA Agent”，顶部显示最新正式发布的安装命令及常用命令，不随历史标签选择变化；候选测试包未冒充正式版本。
- 中心新增受原登录绝对截止时间约束的 OIDC 刷新令牌轮换及受保护的持久化索引。访问令牌仍最长 300 秒；退出、撤销、重放或期限缩短会使续期失效。原中心登录期限为 12 小时，不会因活动无限延长。
- 原 `.81` 仅更新两个 SSO 网关：`zabbix-sso:renewal-final-20261212`、`cloudbeaver-sso:renewal-20261212`。Zabbix 25 项、CloudBeaver 24 项隔离测试通过，包括并发刷新、撤销和中心故障。原密钥摘要一致，CloudBeaver Java 应用未重启；其他业务未调整。
- 中心完整回归 107/107、零跳过，ESLint、类型检查和生产构建通过；追加资源编辑后保留推送状态的隔离浏览器用例通过（Node 24.22.3）。完整回归使用 Node 22.22.0，生产 Node 22.23.3 健康启动。Windows Server 2022 CI 已实际安装/升级 MSI、验证保护配置、原生指标推送及卸载；物理 Windows 10/11 尚未现场验收。
- 原中心升级前备份 `/root/sma-center-backups/before-agent-push-20261211T211028Z`，原镜像回退标签 `sma-center:rollback-before-push-20261211T211028Z`；最终小修也保留 `sma-center:fixes-c49f189`。`.81` 网关原源码、加密数据和镜像备份位于 `/root/sma-sso-backups/20261211T213015Z`。已检查归档可读，未为验证执行数据恢复。
- 部署前后原资源、用户、偏好、Agent/数据库凭据、面板及卡片表摘要一致；TOTP、中心密钥和 OIDC 客户端配置摘要一致，Compose 有效配置不变。没有重新绑定验证器、导出用户会话或轮换原凭据。
- 追加跨组件协议联调通过：实际 HTTP 中心协议实现连接两套网关，完成授权及签名验证后重建协议对象、等待真实 305 秒、重开网关加密会话存储；每客户端 8 个并发请求成功且只刷新一次，撤销后均为 401。中心身份和 Zabbix 后端为隔离测试夹具，不使用生产用户；这不是生产服务重启或真实用户验收。
- **真实用户验收已通过（16:51）：**所有者在原 Zabbix 和 CloudBeaver 分别授权一次，超过五分钟后刷新原标签页并打开列表，确认均正常且无需重新登录。中心分别记录一次自动续期；详见下方最终闭环记录。
- 源码审查：SMA [PR #16](https://github.com/Leexxin/server-monitor-agent/pull/16)、中心 [PR #20](https://github.com/Leexxin/sma-center/pull/20)，独立开发分支已推送，未合并 main 或发布正式版本。每机配置通过受保护文件交付，完整卷备份须包含接入凭据注册表和关联状态；不要把凭据文件提交 Git。

### 2026-12-12 16:40 原环境接入后复核

`.82` 的通知现已为 accepted，总览面板包含该资源卡片，资源总数为 18。本任务未替用户执行接入。原业务镜像仍为 `095ed11` 对应镜像；快照距复核时间 3 秒，CPU/内存/系统盘指标有效，后台历史样本从 544 增至 545 条，最近样本 25 秒，资源没有 Agent 拉取凭据。原有 filesystem 部分采集错误仍保留。原中心和两套 SSO 网关均 healthy；仅观察到 bark-center 授权事件，Zabbix/CloudBeaver 真实新授权及五分钟使用仍待所有者操作，不将隔离协议测试算作该项生产验收。

### 2026-12-12 16:51 真实 SSO 验收闭环

- 原 Zabbix 首次发令牌 16:44:49，自动续期 16:49:21；CloudBeaver 首次发令牌 16:45:16，自动续期 16:49:48（均为北京时间）。每客户端授权和初始发令牌次数均为 1，刷新次数均为 1，没有以重新登录代替续期。
- 所有者在 16:50:30 后刷新两个原标签页并打开列表，明确确认“两边都正常，无需重新登录”。16:51:20 复核时中心和两个网关 healthy，原 CloudBeaver Java 应用启动时间仍为 2026-11-06，没有因本次验收重启。
- 两套真实会话均保留一个有效未消费的后续刷新授权，期限仍受原中心登录截止时间约束；中心索引权限 0600。没有导出令牌、Cookie、密码或 TOTP，仅读取事件及期限元数据。
- 本次目标中的主动推送、通知选择接入、卡片/历史、数据连接导航、SMA Agent 命令区和两套五分钟续期已完成开发、部署及相应范围验证。中心与 SMA 分支/PR 保留供审查，未合并 main 或发布正式标签。Windows 实机办公设备的额外现场验收及既有文件系统部分采集异常仍按原记录说明，不将其写成已经验证或修复。

## 2026-12-12 服务器一致性闭环开发

独立分支实现每分钟实测资料对账、身份匹配、记录修复/归档清理及 `/inventory` 页面。当前开发基线与生产 220 个源码文件一致（72c5a3b），无未知生产差异。完整测试、生产构建及隔离桌面/手机浏览器已检查；本条仅记录开发阶段，不表示已部署。实际虚拟化入口仍待确认，不宣称覆盖全部虚拟机。

## 2026-12-13 持续对账复核

Center 业务代码 ed9baa8 已在原 .124 部署，容器 healthy，继续使用原 sma-center-data 卷与认证覆盖配置。完整回退快照位于 .124 `/root/sma-consistency-backup/center-ed9baa8/{source.tar.gz,data.tar.gz}`；旧镜像保留为 sma-center:before-consistency-ed9baa8。

截至本次核对，9 台采样均新鲜，已持续运行且保留最近 200 轮；最新一轮 0 项记录修复、0 条孤立数据清理，已收敛。首次修复共 6 条：数据库 Agent 地址格式 1 条、静态状态与实测不符 5 条。生产库未发现应删的孤立记录或重复服务器，因此实际删除服务器/样本/卡片均为 0，不把合法记录当作脏数据。

18 条业务资源（9 server、6 database、3 site）、显示名称与业务配置、全部 Agent/数据库凭据、面板卡片、TOTP 绑定/代际、SSO 签名/客户端、登记密钥与完整备份比对均保留。6 台 Linux .80/.81/.82/.113/.123/.124 已更新 cf8233d 开发验证版，新增系统、身份、网卡字段实测通过；原 Token 保留。

.154/.194 Windows 和 .1 软路由暂无可用管理通道，未升级新增字段，但原指标持续采集。全量虚拟机入口仍未知（旧 .125 超时），权威清单 authority=null；不宣称全量 VM 已对齐。Proxmox 只读采集适配已补齐并完成模拟测试，实际 API、TLS/权限和全量刷新尚未验收；定时采集不得在未配置真实来源时启用。

## 2026-12-13 PVE 来源已确认与九台首次关联

用户确认 PVE 为 192.168.33.2 并配置既有 SSH 免密。只读核对实际节点 leexxinn，PVE 9.2.2；另一个已登录管理入口 192.168.1.4 属于同一节点。11 条集群 VM 记录中，101/102 为模板，9 台运行实例为 103/106/110/111/201/301/302/303/304，正好覆盖现有 9 台服务器。

已按 6 台 SMA 实际 MAC、2 台 Windows 当前邻居 MAC、用户明确的九台范围及唯一 iStore 实例核对资源映射。关联前保存 `.124:/root/sma-consistency-backup/before-pve-association-20261213.sqlite`。首次关联结果 matched=9、bindings=9、unmanaged=0；未改虚拟机配置、未改系统主机名、未轮换 Token。

实际发现 6 台 Ubuntu 的系统安装 ID 相同，源于克隆镜像。修正为按唯一 VM UUID/MAC 识别虚拟机，安装 ID 相同仅提示，不阻断已核验关联。页面改称“服务器同步”，已保存的 VMID 在平台不可达时继续显示，避免再误显示成未纳管。PVE 显示名称与 OS 主机名不再当作必需相同；正常来宾预留内存单独记录。302 当前分配 2 GiB、待生效配置 4 GiB，采集器读取 current=1 并保留当前生效口径，不触发重启。

PVE 来宾代理配置虽启用，106/110/111/302 实测均未响应，仍不能借此更新 Windows/软路由。PVE 到中心也没有现成登录凭据。持续 API 刷新需要专用仅读 Sys.Audit/VM.Audit 的访问授权；已请求用户确认创建 90 天只读 Token，未获明确回复前不创建账号/权限/Token。公开 PVE CA 已通过既有 SSH 固定到中心，预备客户端按 leexxinn.pve 证书名连接 .33.2，不关闭 TLS 校验。

## 2026-12-13 PVE 每分钟自动同步接通（当前部署）

用户明确允许创建并接通自动同步后，已创建专用账号 sma-inventory@pve、角色 SMAInventoryAudit 与权限分离 Token。实际有效权限核验仅 Sys.Audit、VM.Audit，作用域 /；没有虚拟机修改、控制台或电源管理权限。Token 2027-03-13 15:40:13（北京时间）到期，保存在中心数据卷 /data/proxmox-readonly.token，UID 1000、0600；未下载到本地或提交 Git。续期需在到期前替换该受限文件；过期或读取失败不覆盖最后有效清单，平台信息过期后标记待刷新。

当前业务镜像 sma-center:consistency-ea33617 已部署到原 .124，healthy，保留原外部卷。PVE 通过 leexxinn.pve 的证书名映射至 192.168.33.2，使用经既有 SSH 核验的 PVE CA，严格验证 TLS。server-inventory-refresh.timer 已 enabled/active；已观察至少三轮自动执行成功，15:53:42 清单仍继续前进。每轮读取 9 台、排除 2 个模板，中心 matched=9、scanned=9、bindings=9。

实际登录页面验收通过：九台均显示 VMID、当前生效 PVE 分配、SMA 实测和新鲜时间；安装标识相同仅显示克隆提示。保留 PVE 标签与来宾主机名各自口径。没有重启虚拟机或应用待重启配置；没有删除合法服务器。先前 6 条资源地址/状态修复保留归档，本轮新增修复与孤立数据清理均为 0。

切换前完整备份 /root/sma-consistency-backup/center-ea33617/{source.tar.gz,data.tar.gz}，回退镜像 sma-center:before-consistency-ea33617。接通后另存本机 0700 目录 /root/sma-consistency-backup/pve-connected-20261213，包含 SQLite backup() 一致快照及认证/Token/来源文件，文件均 0600。全部原业务配置、Agent/数据库凭据、面板、TOTP 绑定/代际、SSO 签名及客户端、登记密钥再次比对保留。未演练数据恢复。

当前源完整回归 126 通过、6 个浏览器默认跳过；类型检查、lint、构建及另行隔离桌面/手机/清单中断浏览器验收通过。没有生产 VM 停机/迁移故障注入。两台 Windows 与软路由仍用原 SMA，新可选身份字段尚未升级，原指标和九台映射正常；来宾代理未响应，不能写成已完成全九台 Agent 升级。代码仍在独立草稿 PR，未合并 main 或发布正式版。

## 2026-12-14 受管理安装与设备发现原位更新（历史部署）

唯一中心仍为 192.168.33.124:8080。原容器 sma-center 已原位替换为业务提交 740719d48a3cae4f6e633ac610228a79a86a2cfe，镜像 sha256:e62b86cd140cd334179a7e29ba14dc7288f398eefab06ba2a265442d87cde4f3，healthy；继续使用原外部卷 sma-center-data、原端口和 compose.override.yaml。未在 .82、.195 或其他地址部署中心。

切换前在原主机保存一致整卷与源码备份 /root/sma-center-backups/before-managed-20261214T012027Z，归档可读；旧镜像保留为 sma-center:before-managed-20261214T012027Z。新迁移已先在私有 SQLite 副本离线验证，再由原服务启动应用 0013_agent_auto_registration.sql；既有 0012_server_consistency.sql 保留。未恢复或覆盖生产数据卷。

切换前后的 18 条资源、用户与设置、8 条 Agent 凭据、6 条数据库凭据、面板/卡片及 9 条 PVE 关联的业务字段摘要一致；PVE 关联更新时间属于正常同步字段，比较时单独排除。TOTP、主密钥、SSO 客户端及签名私钥、登记密钥、PVE 来源注册、只读 Token 和 CA 文件字节摘要一致。原 server-inventory-refresh.timer/service 及 compose.override.yaml 字节摘要一致，定时器仍 enabled/active。后续检查九台 Agent 样本均新鲜，PVE 权威清单持续刷新。

在原 .env 中显式启用 SMA_CENTER_AGENT_AUTO_ENROLLMENT=true。未知设备的有效快照只进入待确认通知，不创建资源或卡片。仅在 .82 启动临时 SMA 进程，并在独立 UTS 名称空间内使用 SMA-TEST-NOT-ADD-82 作为醒目标识；实际自动上报进入 pending，重启后复用同一身份/通知，业务资源始终 18 条。测试进程已停止、临时身份已删除，只清理本次尚未接入的精确测试通知，未替所有者确认。

设备鉴权 Windows 更新清单及下载代理已在原中心实测：读取已发布 windows-v0.3.1-rc.1，附件 5812224 字节、SHA-256 15f08cf92e1b222a310f2ae680955f6148043fcd23ea96813214235efce3e54d。设备只获得同中心鉴权下载路径；下载长度、摘要及 MSI 文件头验证成功，不下发文件分享写入口。0.3.3-rc.1 仍为开发候选，未发布正式标签，未冒充中心最新已发布版本。

.82 只升级 SMA 至 v0.2.10，原 Token 和上报身份保持，中心新样本已显示该版本。现场 sma-zabbix.socket 将 .82:9108 限定给 .81，并转发至本机 SMA；尝试通配监听时端口冲突，工具自动恢复原监听。保留该既有转发及来源限制：本机快照无 Token 401、有 Token 200，从 .81 到转发入口的无 Token 请求 401。没有停用或扩大该转发，不把它描述为全局 LAN 直连已启用。原 Guacamole 保留。

验证：本地构建、ESLint、开启工作区与库存浏览器后的完整回归 136/136 通过、零跳过；Windows Server 2022 原生 CI 49187033459（88fe46b）及 Linux CI 49187033593 通过，Windows 实际 MSI 在线升级、图标/托盘、同进程恢复、身份保持均覆盖。.195 已由用户提供为 Windows 实机，ComputerNode-Lixin 连接截图已确认；本会话工具尚未获得该节点执行入口，尚未在 .195 安装或验收。现有 SSO 授权数据保持，但本轮未重新执行真实超五分钟登录续期验收。代码仍在草稿 PR，未合并 main 或发布正式版。
