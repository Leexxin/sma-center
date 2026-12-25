# sma-center 文档

- [圣诞主题](christmas-theme.md)：节日外观、主题/飘雪开关、减少动效、数据兼容与回退。

- [服务器一致性闭环](server-consistency-loop.md)：实测资料、虚拟机清单、身份匹配、自动修复和脏数据清理。

- [卡片管理与插件包规范](card-plugins.md)：独立资源分类、自动上报、增强卡片、字段设计、JSON 包与备份兼容性。
- [统一控制台方案与实现](unified-console.md)：以总览为核心的导航、资源管理、共用设计规范与升级注意事项。
- [面板与卡片](workspace.md)：布局编辑、自定义卡片、后台采样、状态圆点、业务图标、服务器 IP、数据库连接、历史趋势、独立事件、迁移和交付边界。
- [供其他系统转发的 SSO 接入说明](sso-client-integration.md)：固定 HTTP IP 配置、申请注册、开发流程、权限、退出与验收。
- [统一入口与 SSO 对接手册](sso-integration.md)：中心配置、客户端注册、业务开发、接口、退出、参考程序与验收。
- [全流程安装与运维手册](installation-and-operations.md)：安装、绑定、使用、升级、备份、恢复、排障与验收。
- [SMA 版本中心](sma-release-center.md)：GitHub Release 与内网镜像核对同步、按版本展示安装及运维命令。
- [SMA 指标口径](sma-metrics.md)：Agent 版本、采样基线、跨平台指标、卡片和详情计算规则。
- [文档维护与发布约定](maintenance.md)：代码变更时必须同步维护的内容与发布检查清单。
- [部署核对记录](deployment-status.md)：当前环境和代码一致性核对结果；不是持续在线监控。

本项目当前是 **单用户、强制 TOTP 验证器登录的自托管服务**，可选择启用受限 OIDC SSO，为已注册业务系统提供统一身份；仍不支持账号密码或多租户登录。历史讨论中的功能方案不等于当前实现，以代码与本目录为准。

- [Agent 主动上报与通知确认](agent-push.md)：逐机安装配置、确认接入、忽略、推送指标及备份边界。

- [SSO 会话续期修复](sso-session-renewal.md)：短访问令牌、受原登录期限约束的轮换刷新与重启/并发/撤销验证。

- [资源统一与 Linux 节点更新](resource-unification-linux-updates.md)：本轮资源模型、自动标签、通知管理、界面和逐节点更新的实现与验收边界。
