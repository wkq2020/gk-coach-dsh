# 验收记录

## 环境

- Windows，Python 3.13.12，Node.js 24.22.3。
- DeepSeek Harness 固定为 `0.2.2-rc.5`，pnpm `11.28.5`。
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

- 176 个 Python 测试通过，覆盖导入、模考、诊断、复习、知识包、图片、备份、迁移、模型任务、历史任务提供方标识兼容、三档难度、活动索引、跨目录校验器命令、旧任务契约和真实 Web 历史查询 API。
- 41 个 Web JavaScript 测试通过；原 CommonJS 测试使用 `.cjs` 扩展名以兼容 npm 包的 ESM 声明，覆盖三档按钮、活动历史筛选与同步刷新、页脚后端版本及失败降级、HTML 转义、空状态和请求竞态。
- 9 个 DSH 适配层测试通过，覆盖 MCP 路径和配置、Skill 资源、12 命令、解释器与数据目录传递、字面量替换、安装后脚本路径、取消、健康工具和系统提示词。
- 示例知识包校验通过。
- MCP Python SDK 握手、43 工具和健康检查通过。
- MCP 完整端到端流程通过：示例包导入、模考 100 分、诊断门槛、错题任务、图片题、删除恢复、重启持久化、公开包隐私和私人恢复；AI 出题与今日学习均以 `difficulty=hard` 创建并核对返回值，活动历史初始查询不返回原始作答。

## 真实 DSH 宿主

`npm run test:host` 从实际构建的 tarball 创建全新的隔离 profile，并在两个独立宿主进程中执行：

- 安装前重新计算并比对 tarball SHA-256；实际归档必须包含 `NOTICE`，且不得包含缓存、数据库、其他宿主清单或 `node_modules`。
- tarball 安装、bundle 组合和 `dsh plugin --profile acceptance list dsh-gk-coach --depth=0` 版本查询成功，`engines.dsh=0.2.2-rc.5` 被接受。
- 真实 DSH 注册 43 个 `mcp__gk-coach__*` 工具、五个 Skill 和十二个 `/gk-coach-*` 命令。
- `gk-coach` Skill 可完整加载，资源变量已解析；系统提示词包含学习原则和 MCP 名称说明。
- 通过 DSH 工具执行管线调用健康检查、档案配置、知识包导入、逐题作答和交卷，两题成绩为 100 分。
- 创建 AI 出题任务时不调用后端模型 API，任务提供方为 `user_managed_agent_session`，目标难度为 `hard`；今日学习任务同样以 `hard` 创建并核对交互模式。
- 从安装后的 `gk-daily-practice` Skill 解析实际 `model_handoff.py` 路径，核对 `handoff_script`、`handoff_command` 与 `TASK.md` 一致，再通过真实 CLI 完成一条模拟活动；重复 complete 不重复入库，下一任务引用该活动避重，摘要不包含原始作答。
- 第二进程恢复同一模考、成绩、用户档案和活动历史，确认数据持久化。
- 既有 gk-coach 核心创建的隔离数据由真实 DSH 成功读取，模考成绩、用户档案和进度一致。
- 既有 gk-coach 核心成功读取 DSH 创建的模考、档案及 `user_managed_agent_session` 模型任务，双向数据兼容通过。
- 验收结束后释放 Agent、MCP 连接和整个 DSH profile。

## 范围与限制

- 未调用真实模型 API，因此不把程序化工具验收冒充模型内容质量或真实对话验收。真实 DSH 验证命令注册及 dashboard 参数渲染；特殊字符、取消和消息正文转换另由单元测试覆盖。
- 命令消息入队后的取消不会撤回消息；插件不提供跨用户重试的消息去重。采用历史宿主提供方标识的模型任务保持可读，新任务使用中性提供方标识。
- 未进行真实 Web 浏览器点击、DOC 本机转换、扫描 PDF 视觉复核或真实用户数据迁移；这些由核心自动化覆盖，但仍需相应人工验收。
- 固定 DSH 开发依赖链的 npm audit 存在上游告警；未使用 `npm audit fix --force` 或擅自升级目标宿主。发布 tarball 不捆绑 `node_modules`。
- pnpm 会提示宿主提供的 peer 未出现在 profile 的普通依赖清单中；真实 DSH 运行时通过自身 runtime resolution 提供这些包，以上启动和调用结果验证了这一路径。

## I3 独立复现

在源码目录运行：

```bash
node scripts/reproduce_i3.mjs
```

脚本安装实际 tarball 到临时 DSH profile，用独立 Python 进程初始化临时数据库，将 MCP 调用超时设为 100 ms，并通过 `BEGIN IMMEDIATE` 持有 SQLite 写锁。随后调用 `configure_profile(target_year=2028)`，700 ms 后释放锁并读取数据库。

实测结果：调用约 278 ms 后返回 `Request timed out`，释放锁后 `target_year=2028` 已写入，`committed_after_error=true`。这确认 I3 的“超时后仍写库”行为成立。本轮未修改共享 MCP 核心；复现脚本不进入发布 tarball，成功验收后删除临时目录。
