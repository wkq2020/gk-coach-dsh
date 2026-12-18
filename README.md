# gk-coach-dsh

**DeepSeek Harness 插件 + 本地 Web 图形界面 + SQLite。** 提供来源可追溯的公考题库、客观题模考、错题诊断、间隔复习、时政卡片、知识包分享和私人备份。

本项目面向 DeepSeek Harness 独立发布，不安装或修改其他宿主配置。Python 业务核心和默认数据目录沿用 gk-coach 0.24.0 的既有约定，并同步其后续活动索引、质量预检和审查修复；数据格式与包含 schema v8 的 gk-coach 核心兼容。

## 环境要求

- DeepSeek Harness `0.2.2-rc.5`、`0.3.0-rc.2` 或 `0.3.0-rc.4`
- Node.js：DSH 0.2.2 使用 `24.9.0+`；DSH 0.3.0 要求 `^24.22.3 || >=26.13.1`
- Python `3.11+`
- 安装插件时可用 `pnpm`；普通插件运行不需要执行构建
- PDF 处理可选安装 `PyMuPDF==1.27.2.2`
- DOC 转换需要本机 Microsoft Word 或 LibreOffice；DOCX 使用 Python 标准库

核心学习功能不依赖额外模型 API Key。只有用户明确交给当前 DSH 会话的模型任务才会由模型处理。

## 安装

### 从 npm registry 安装（推荐）

以下以 `0.26.1` 为例；该版本实际发布到 npm 后才能使用 registry 命令。可先运行 `npm view dsh-gk-coach@0.26.1 version` 核对，尚未发布时请使用离线 tarball。

```bash
dsh plugin --profile gk-coach add dsh-gk-coach@0.26.1
dsh plugin --profile gk-coach list dsh-gk-coach --depth=0
dsh --profile gk-coach --dump-config
dsh --profile gk-coach web
```

首次创建 profile 时，DSH 会加入其基础组合包。不要把本插件安装进用于日常生产验收的 profile，除非已经完成数据备份。在 DSH 中使用 `/gk-coach-dashboard` 启动本地 Web。

### 在桌面插件页更新

以自身包名从 npm registry 安装的插件，可在 DSH 桌面 **Plugins/插件** 页检查并选择兼容的更高版本。先备份私人学习数据并停止旧 Web 后端，再点击更新；按提示重启 DSH 会话，并从更新后的 DSH 使用 `/gk-coach-dashboard` 启动新 Web。

更新后用 `dsh plugin --profile gk-coach list dsh-gk-coach --depth=0` 核对插件版本，同时核对 Web 页脚的 `v版本号`。插件安装和 Web 后端是两个独立进程：只重启 DSH 不会替换仍在运行的旧 Web，只刷新浏览器也不会升级插件。页面底部版本取自当前 Web 后端的 `/api/health`，安装版本以上述 `list` 结果为准。

本地目录、`file:` 和 tarball 安装不具备这种 registry 更新资格，详见[安装、更新与迁移](docs/installation.md)。

### 现有 tarball/file 用户迁移到 registry

先导出私人备份，记录原 `dataDir` 和自定义配置，停止旧 Web 及该 profile 的 DSH 会话。确认目标版本已经发布且不低于当前数据使用的核心版本，再在同一 profile 执行：

```bash
dsh plugin --profile gk-coach remove dsh-gk-coach
dsh plugin --profile gk-coach add dsh-gk-coach@0.26.1
dsh plugin --profile gk-coach list dsh-gk-coach --depth=0
```

这只是安装来源切换，不要指定新数据目录或向非空数据库恢复备份。重新打开 DSH 和 `/gk-coach-dashboard`，核对两端版本和原学习记录。完整备份边界、失败处理和离线升级见[迁移指南](docs/installation.md#现有-tarballfile-或源码目录用户的一次性迁移)。

### 从发布 tarball 离线安装

下载 `dsh-gk-coach-0.26.1.tgz` 和对应 `.sha256`，核对摘要后执行：

```bash
dsh plugin --profile gk-coach add ./dsh-gk-coach-0.26.1.tgz
dsh --profile gk-coach --dump-config
dsh --profile gk-coach web
```

对同一 profile 安装新版 tarball 可以离线升级，但每次都要手工下载和安装；安装后仍需重启 DSH，并通过 `/gk-coach-dashboard` 启动新 Web。

如果模型提示找不到 `scripts/model_handoff.py`，不要手工修改 manifest 或任务状态。先核对插件与 Web 后端版本，再重新安装匹配版本并重启两端。新任务会记录当前后端的校验器绝对路径和命令；旧任务无需重建，查询时会按当前后端返回命令。

### 从源码构建

```bash
npm ci --ignore-scripts
npm test
npm run build
dsh plugin --profile gk-coach add ./dist/dsh-gk-coach-0.26.1.tgz
```

Windows 的 Git Bash 中如果 `npm` shim 不可用，可使用 `npm.cmd` 执行上述 npm 命令。

包内直接提供 JavaScript 入口，不需要 TypeScript 构建或 Git 安装时的 `prepare` 授权。维护者的 npm 配置和发布步骤见[发布指南](docs/publishing.md)。

## 可用工作流

本版本统一使用符合 DSH 命名规则的 `/gk-coach-*` 命令：

| 命令 | 用途 |
| --- | --- |
| `/gk-coach-questions 检索资料分析增长率题目` | 检索或按合法文件导入题目 |
| `/gk-coach-dashboard 查看最近学习进展` | 成绩、正确率、待办与再测保持率 |
| `/gk-coach-mock 用资料分析知识点出 5 题，限时 10 分钟` | 组卷、逐题作答和交卷 |
| `/gk-coach-review 查看薄弱点证据和到期复习` | 诊断、行动分组和复习队列 |
| `/gk-coach-generate <AI 出题任务目录>` | 处理资料出题任务 |
| `/gk-coach-daily <今日学习任务目录>` | 处理交互练习任务 |
| `/gk-coach-handoff <转换或错题分析任务目录>` | 按契约完成模型任务 |
| `/gk-coach-news 查看已保存的时政摘要` | 时政检索和知识卡片转换 |
| `/gk-coach-share 预览可公开的知识卡片和题目` | 预览许可和范围后导出 |
| `/gk-coach-import 预览并导入知识包` | 冲突预检，默认保留本地修改 |
| `/gk-coach-backup 导出私人备份` | 私人备份和空库恢复 |
| `/gk-coach-normalize <Markdown 文件路径>` | 规范化自由格式题库 |

DSH 还提供 `gk-coach`、`gk-model-handoff`、`gk-question-generator`、`gk-daily-practice` 和 `gk-markdown-normalizer` 五个 Skill。MCP 工具名为 `mcp__gk-coach__<原始工具名>`。

命令处理器只负责把工作流提交给当前会话；是否调用工具、是否预览以及何时写入仍由对应流程和用户确认决定。消息一旦通过 `agent.followup()` 入队，之后取消命令不会撤回该消息；用户主动重试可能形成新的对话轮次，本插件不宣称提供跨重试去重。

## AI 出题与今日学习难度

“AI 出题”和“今日学习”均提供**基础、适中、困难**三个原生按钮，默认适中，也可通过 MCP 的可选 `difficulty=easy|medium|hard` 设置：

- AI 出题按资料分析的计算与指标关系、知识考点的概念理解与条件综合分层；新任务逐题记录 `difficulty` 和 `difficulty_basis`，并在完成时核对。
- 今日学习八类能力各有独立分档规则，仍坚持一次一个活动并等待真实作答，不用增加题量、篇幅、时长或繁算制造难度。
- 难度是 AI 设计目标和人工复核信息，不是统计标定结果；AI 出题难度不写入题库，缺少难度锚点的旧任务继续按原契约完成。

新 AI 出题任务启用 `quality_policy_version=1`，逐题提交 `quality_check`。程序用精确分数复算声明的算式、枚举有限逻辑模型并检查近似重复；同材料但明确不同指标的问题可以并存。`source_review` 表示仍需人工证据复核，机器通过不证明题干语义、资料对应关系或实际难度。

### 今日学习近期避重

完成含活动历史版本的新任务时，`activities.json` 会登记实际活动的短标签、题干或材料、训练重点和内容哈希，不包含原始作答。活动索引用作跨天、跨任务的近期避重参考，并显示在页面“近期活动索引”中；也可通过 `list_daily_practice_history` 按类型、难度、关键词和日期查询。

默认只附带同类型、同难度最近 20 个去重活动，明确复习仍允许重复；该机制避免直接重复，不保证近似题永不出现。普通 AI 资料出题仍执行同一结果内的规范化重复题干校验，不把今日学习活动索引当作跨题库语义去重。

八类练习单次任务固定一个核心母题，跨任务优先轮换；主动复习和错题重做允许同母题不同语境。题干必须自包含，常识区分遮义回忆与情境应用，阅读加入作答后干扰项辨析，申论强调“核心动词＋具体对象”的规范提炼，速算按通常四舍五入并说明精度。政治理论和真实时政优先使用权威来源，无材料时先等待用户选择补料或稳定概念练习。

新任务中的速算和数量活动必须提交 `arithmetic` 证据，逻辑活动提交 `logic` 或带理由的 `source_review`。证据保存在任务文件中，不记录原始作答、不进入公开知识包；重复 complete 会同步活动新增、修改和删除。

示例见 `examples/difficulty-comparison.md`；该示例是模拟内容，不作为真实用户难度标定。

## 现有用户数据

默认数据位置与原版本相同：

| 系统 | 目录 |
| --- | --- |
| Windows | `%LOCALAPPDATA%\gk-coach\learning.db` |
| macOS | `~/Library/Application Support/gk-coach/learning.db` |
| Linux | `${XDG_DATA_HOME:-~/.local/share}/gk-coach/learning.db` |

可用 `GK_COACH_DATA_DIR` 或插件 `dataDir` 配置指定隔离目录。插件 `dataDir` 同时传给 MCP 和 `/gk-coach-dashboard` 的 `--data-dir` 参数。数据库为 schema v8，既有 v1–v7 数据沿用原迁移流程；不需要转换 ID、题目快照或答案版本。

新模型任务使用中性的 `model_provider=user_managed_agent_session`。历史任务中的旧宿主提供方标识不会被改写，仍保留可读；该字段差异不改变数据库、任务文件或结果契约。

**同时使用两个宿主时，应运行相同核心版本。** 如果一端升级了数据库 schema，旧端可能拒绝打开新版数据库。升级前先备份，不要对不同版本共享生产数据库。

私人 JSON 备份不包含 `assets/objects/` 中的图片二进制。跨机器迁移需同时保留数据库和资源目录；仅在本机增加 DSH 宿主不需要执行恢复。

## 配置

可在当前 profile 的 `cordis.patch.yml` 中覆盖 `gk-coach` 行。DSH patch 会替换整个 `config`，因此应保留需要使用的全部字段：

```yaml
- id: gk-coach
  config:
    pythonCommand: python3
    dataDir: /absolute/path/to/gk-coach-data
    startupTimeoutMs: 30000
    toolCallTimeoutMs: 120000
    failOnStartupError: true
```

不使用自定义数据目录时删除 `dataDir`。`pythonCommand` 是解释器可执行文件或包含空格的绝对路径，不接受附加命令行参数；它同时应用于 MCP、dashboard 以及 Skill/命令中的任务脚本。

## 本地 Web 页面

插件用户推荐从更新后的 DSH 使用 `/gk-coach-dashboard` 并要求打开 Web，该工作流会使用插件安装目录中的实际脚本路径。

开发源码时，可从源码目录运行：

```bash
python server/dashboard.py --open
```

这种方式不会更新已安装插件，不应与升级后的宿主混用。

Web 只监听 `127.0.0.1`，启动时打印带随机令牌的 URL。不要分享令牌；保持服务进程运行才能继续使用页面。Web 与 MCP 共用 SQLite，但不提供公开上传或覆盖式私人恢复。

## 隐私与内容边界

- 不附带第三方商业真题，不把 AI 生成内容标为真题或官方答案。
- 进行中的模考不返回答案或正误，历史试卷使用独立快照。
- 导入、删除、知识包导出和备份恢复均有预览或显式确认。
- 公开知识包默认排除档案、成绩、作答、收藏、排程和私人批注。
- 错题分析、资料出题和每日练习只在用户明确确认后交给当前模型会话。
- 模型任务只生成候选结果，不能直接写数据库；完成校验不等于事实核实。
- 已知 MCP 限制：超时或取消后，正在等待 SQLite 锁的写操作仍可能在随后完成。重试写操作前先查询本地状态，不要把超时直接等同于未写入。

详见[架构](docs/architecture.md)、[数据规范](docs/data-spec.md)和[来源政策](docs/source-policy.md)。

## 开发与验证

```bash
python -m unittest discover -s tests -p "test_*.py" -v
node --check web/app.js
node --check web/theme.js
node --test tests/web_copy_test.cjs tests/web_theme_test.cjs tests/web_batch_conversion_test.cjs tests/web_daily_difficulty_test.cjs tests/web_generation_difficulty_test.cjs tests/web_daily_history_test.cjs
node --test tests/dsh_adapter.test.js
python scripts/validate_pack.py examples/public-pack
python -m pip install "mcp==1.27.0"
python tests/mcp_sdk_smoke.py
python tests/mcp_e2e.py
npm run build
npm run test:host
```

`test:host` 会使用实际 tarball、临时 `DSH_HOME` 和临时学习目录，完成 DSH 插件安装、43 工具与 12 命令检查、示例题模考、AI 出题质量预检、今日学习活动索引及避重、历史查询和重启恢复；不会使用真实用户数据。默认锁文件验证 DSH 0.3.0，CI 另在 Windows/Ubuntu 安装 DSH 0.2.2 执行旧宿主回归。

实际验收结果和限制见[验收记录](docs/acceptance.md)。测试必须使用临时 `GK_COACH_DATA_DIR` 和隔离 DSH profile，不得读取或覆盖真实学习记录。

## 许可

代码采用 [Apache License 2.0](LICENSE)。第三方题库、图片和解析仍遵循各自许可；本项目不为第三方内容重新授权。详见[第三方许可与依赖](THIRD_PARTY_LICENSES.md)。
