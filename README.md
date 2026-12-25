# sma-center

单用户资源与监控工作台，支持可编辑多面板、资源/指标/趋势/文本/事件卡片、服务器持续采样、7 天历史，以及 SMA 服务发现、SSO 和版本管理。面板操作与能力边界见 [面板与卡片](docs/workspace.md)。

只支持 TOTP 验证器动态码登录。不使用用户名、密码或第三方身份认证。首次部署必须完成验证器绑定，否则页面和 API 均不可访问。

## 本地运行

使用 Node.js 22.18 或更新版本：

```sh
npm ci
npm run dev
```

默认访问 `http://localhost:3000`。从 `.sma-center-data/setup-code.txt` 读取一次性绑定授权码，在页面中输入后扫描二维码，并输入验证器的 6 位动态码完成绑定。

本地数据、验证器配置和密钥保存在忽略 Git 的 `.sma-center-data/`。不要提交或公开该目录。

```sh
npm test
npm run lint
npm run build
npm start
```

## Docker 部署

见 [全流程安装与运维手册](docs/installation-and-operations.md)，文档入口为 [docs/README.md](docs/README.md)。涵盖安装、绑定、升级、备份恢复、排障和安全限制。当前安装路径 `/opt/sma-center`，访问地址 `http://192.168.33.124:8080`。

后续代码变更必须同步维护文档，要求见 [维护约定](docs/maintenance.md) 和根目录 [AGENTS.md](AGENTS.md)。服务器源码目前没有 `.git`，请按手册区分 Git 同步与生产部署。

绑定后从侧栏“安全设置”调整登录有效期，范围 5 分钟到 30 天，默认 12 小时。缩短时长会同时约束旧会话；退出登录会撤销所有已登录设备的会话。

## 数据与凭据

SQLite 自动应用 `drizzle/` 迁移。保留原站点的内部存储标识以兼容现有导航、设置、备份和 SMA 加密凭据，数据库中的内部用户字段不再代表可登录账号。

SMA Bearer Token 以 AES-256-GCM 加密并仅在服务端使用。TOTP 种子也加密保存。JSON 页面备份不包含验证器、会话密钥或 SMA 凭据；灾难恢复应使用完整数据卷备份。

## SMA 版本中心

侧栏“SMA 版本中心”按 GitHub Release 标签自动建立 SFTPGo 版本目录，在对应目录内逐文件 SHA-256 核对、补齐及确认后覆盖，并提供带版本直链的原生包安装命令及运维说明。见 [功能与运维说明](docs/sma-release-center.md)。不写共享根目录、不跨版本覆盖、不自动执行安装、不删除镜像历史文件。

## 统一入口与 SSO

可选启用 OIDC 授权码 + S256 PKCE，为可信业务系统提供单用户统一登录。资源页“业务应用”类型进入应用目录，已有 TOTP 和 Agent 凭据保持兼容。中心注册、HTTP IP/HTTPS 来源配置、其他系统开发及 Node BFF 参考见 [SSO 对接手册](docs/sso-integration.md)；给其他系统开发者请转发 [业务系统接入说明](docs/sso-client-integration.md)。默认关闭；当前代码交付不代表生产已启用。

- [Agent 主动上报与通知确认](docs/agent-push.md)：逐机安装配置、确认接入、忽略、推送指标及备份边界。

圣诞节外观与右下角主题/飘雪开关见 [圣诞主题说明](docs/christmas-theme.md)。
