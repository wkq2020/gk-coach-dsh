# 验收记录

## 环境

- Windows，Python 3.13.12，Node.js 24.22.3。
- DeepSeek Harness 验证版本为 `0.2.2-rc.5`、`0.3.0-rc.2` 与 `0.3.0-rc.4`，pnpm `11.28.5`；默认开发锁文件使用 `0.3.0-rc.2`。
- 所有学习数据、DSH home、profile、会话和备份均使用临时目录，不读取真实用户数据库。

## 自动化命令

```bash
npm test
python scripts/validate_pack.py examples/public-pack
npm run test:mcp
npm run build
npm run test:host
```

## 核心与协议

- 198 个 Python 测试通过，覆盖导入、模考、诊断、复习、知识包、图片、备份、迁移、模型任务、历史任务提供方标识兼容、三档难度、活动索引增删改同步、算式与有限逻辑质量预检、跨目录校验器命令、输入与转换审计回归、旧任务契约和真实 Web 历史查询 API。
- 44 个 Web JavaScript 测试通过；原 CommonJS 测试使用 `.cjs` 扩展名以兼容 npm 包的 ESM 声明，覆盖三档按钮、活动历史筛选与同步刷新、质量预检范围、行动组考试名称与完整再测、错题 50 题上限、页脚后端版本及失败降级、HTML 转义、空状态和请求竞态。
- 9 个 DSH 适配层测试通过，覆盖 MCP 路径和配置、Skill 资源、12 命令、解释器与数据目录传递、字面量替换、安装后脚本路径、取消、健康工具和系统提示词。
- 示例知识包校验通过。
- MCP Python SDK 握手、43 工具和健康检查通过。
- MCP 完整端到端流程通过：示例包导入、模考 100 分、诊断门槛、错题任务、图片题、删除恢复、重启持久化、公开包隐私和私人恢复；AI 出题与今日学习均以 `difficulty=hard` 创建并核对返回值，活动历史初始查询不返回原始作答。

## 真实 DSH 宿主

`npm run test:host` 从实际构建的 tarball 创建全新的隔离 profile，并在两个独立宿主进程中执行：

- 安装前重新计算并比对 tarball SHA-256；实际归档必须包含 `NOTICE`，且不得包含缓存、数据库、其他宿主清单或 `node_modules`。
- tarball 安装、bundle 组合和 `dsh plugin --profile acceptance list dsh-gk-coach --depth=0` 版本查询成功，`engines.dsh=0.2.2-rc.5 || 0.3.0-rc.2 || 0.3.0-rc.4` 中的 rc.2 与 rc.4 均在真实宿主中被接受，0.2.2 保留 CI 回归。
- 真实 DSH 注册 43 个 `mcp__gk-coach__*` 工具、五个 Skill 和十二个 `/gk-coach-*` 命令。
- `gk-coach` Skill 可完整加载，资源变量已解析；系统提示词包含学习原则和 MCP 名称说明。
- 通过 DSH 工具执行管线调用健康检查、档案配置、知识包导入、逐题作答和交卷，两题成绩为 100 分。
- 创建 AI 出题任务时不调用后端模型 API，任务提供方为 `user_managed_agent_session`，目标难度为 `hard`；通过安装后的专用 Skill 和真实 CLI 完成一题模拟出题，算式预检通过且明确保留语义人工复核。今日学习任务以 `hard` 创建并核对交互模式。
- 从安装后的 Skill 解析实际 `model_handoff.py` 路径，核对 `handoff_script`、`handoff_command` 与 `TASK.md` 一致，再通过真实 CLI 完成一条含 `source_review` 的模拟活动；重复 complete 不重复入库，下一任务引用该活动避重，摘要不包含原始作答。
- 第二进程恢复同一模考、成绩、用户档案和活动历史，确认数据持久化。
- 既有 gk-coach 核心创建的隔离数据由真实 DSH 成功读取，模考成绩、用户档案和进度一致。
- 既有 gk-coach 核心成功读取 DSH 创建的模考、档案及 `user_managed_agent_session` 模型任务，双向数据兼容通过。
- 验收结束后释放 Agent、MCP 连接和整个 DSH profile。
- `0.26.1` 正式包已在本地分别使用默认 DSH `0.3.0-rc.2` 和全新安装的 `0.3.0-rc.4` 执行同一 tarball 验收，两者均完成 43 工具注册、完整写入、100 分模考及重启恢复；新版 `ctx.tools.getAll()` 与旧版 `schemas()` 回退路径均保持通过。CI 默认四矩阵验证 rc.2，并在 Windows/Ubuntu 增加 0.2.2 与 rc.4 的安装、构建及真实 MCP 闭环。

## 范围与限制

- 未调用真实模型 API，因此不把程序化工具验收冒充模型内容质量或真实对话验收。真实 DSH 验证命令注册及 dashboard 参数渲染；特殊字符、取消和消息正文转换另由单元测试覆盖。
- 命令消息入队后的取消不会撤回消息；插件不提供跨用户重试的消息去重。采用历史宿主提供方标识的模型任务保持可读，新任务使用中性提供方标识。
- 未进行真实 Web 浏览器点击、DOC 本机转换、扫描 PDF 视觉复核或真实用户数据迁移；这些由核心自动化覆盖，但仍需相应人工验收。
- 本次 rc.2 与 rc.4 开发依赖链均存在 npm audit 上游告警；未使用 `npm audit fix --force` 或扩大未经验证的宿主范围。发布 tarball 不捆绑 `node_modules`。
- `dsh-gk-coach@0.26.0` 已于 2026-12-18 通过 GitHub Actions 运行 `50286148770` 完成 staging，并由维护者使用 npm 账号 2FA 审批公开。发布时 registry 的 `latest` 为 `0.26.0`，`gitHead` 为 `d32b3d012bbce226b70a8e6495af25429b1a122d`，SHA-1 为 `447784072d1db760b8f56016e3d6a8d689444aa4`；发布 artifact 与 staged 记录的 SHA-1 一致。
- `dsh-gk-coach@0.26.1` 已于 2026-12-19 通过运行 `50363570977` 以纯 OIDC staging，并由维护者使用 2FA 审批公开。registry 的 `latest` 为 `0.26.1`，`gitHead` 为 `03b7a9a5d58a35baa4e10d99dffda66d7579081b`，SHA-1 为 `8fd2c61a1557d320fe27fb406fe099345896833d`；artifact 与 staged 记录一致，staged 条目明确标注 Trusted publisher / GitHub Actions。已使用全新隔离 profile 从 registry 安装到 DSH `0.3.0-rc.4`，43 工具、完整写入和重启恢复通过。
- 已使用全新隔离 profile 从 npm registry 安装 `dsh-gk-coach@0.26.0`，DSH `0.3.0-rc.2` 的 43 工具、完整写入和重启恢复通过。Trusted Publisher 绑定 `wkq2020/gk-coach-dsh`、`publish.yml`、`npm` Environment，仅允许 `npm stage publish`；经 `0.26.1` 发布后状态已由 Pending validation 变为 Valid。本轮未操作真实用户 profile 或点击其桌面更新按钮。
- 初次直接发布和旧 token staging 分别在运行 `50282959620`、`50284650433` 中被拒绝，未产生公开或 staged 残留。随后改用 staging-only token 并加入 `npm whoami` 预检后成功。GitHub 临时 `NPM_TOKEN` 已在 `0.26.1` 发布前删除，两个 npm 临时 token 已在 OIDC 验证后删除。
- pnpm 会提示宿主提供的 peer 未出现在 profile 的普通依赖清单中；真实 DSH 运行时通过自身 runtime resolution 提供这些包，以上启动和调用结果验证了这一路径。

## I3 独立复现

在源码目录运行：

```bash
node scripts/reproduce_i3.mjs
```

脚本安装实际 tarball 到临时 DSH profile，用独立 Python 进程初始化临时数据库，将 MCP 调用超时设为 100 ms，并通过 `BEGIN IMMEDIATE` 持有 SQLite 写锁。随后调用 `configure_profile(target_year=2028)`，700 ms 后释放锁并读取数据库。

DSH `0.2.2-rc.5` 的历史实测为调用约 278 ms 后返回 `Request timed out`，释放锁后 `target_year=2028` 已写入。DSH `0.3.0-rc.2` 本轮实测约 257 ms 返回 `MCP_TIMEOUT`，释放锁后同样提交 `target_year=2028`，均为 `committed_after_error=true`。这确认两版宿主的 I3“超时后仍写库”行为均成立。本轮未修改共享 MCP 核心；复现脚本不进入发布 tarball，成功验收后删除临时目录。
