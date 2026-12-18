# 贡献指南

1. 修改后运行 `npm test`、`python scripts/validate_pack.py examples/public-pack`、`npm run build` 和 `npm run test:host`。修改 MCP 时另外运行 `npm run test:mcp`。
2. 修改 MCP schema 时同步更新实现、Skill、命令、数据规范和集成测试。
3. DSH 适配层只负责宿主生命周期、Skill/Command 注册和 MCP 连接；学习业务继续复用 `Service`，不要在 JavaScript 中复制业务规则。
4. 本项目仅维护 DSH npm 包、DSH bundle 和离线 tarball，不新增其他宿主清单，也不修改其他宿主的安装目录。
5. 数据兼容属于发布门槛：不得无迁移地修改既有 ID、快照、哈希或备份语义；测试使用临时数据目录。
6. 不提交私人数据库、备份、模型任务快照、日志、凭据、未授权题目或图片。
7. 真实宿主验收覆盖 DSH `0.3.0-rc.4`、`0.3.0-rc.2` 和 `0.2.2-rc.5`、隔离 `DSH_HOME` 和隔离 profile；未经实测不得扩大 `engines.dsh` 范围。
8. npm 发布统一使用 `.github/workflows/publish.yml` 和 `npm` Environment，优先 Trusted Publishing；发布前阅读 [npm 发布指南](docs/publishing.md)，不得手工覆盖已发布版本。
