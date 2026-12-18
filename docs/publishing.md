# npm 发布指南

本仓库以 `dsh-gk-coach` 为 npm 包名。`.github/workflows/publish.yml` 通过手动触发把稳定版本登记为待审批的 staged package，默认使用 npm Trusted Publishing（GitHub OIDC），不在仓库中保存长期凭据。工作流本身不会直接公开版本；维护者必须在 npm 核对后使用 2FA 批准，registry 安装才可用。工作流不会修改版本号、提交或推送 Git、创建标签或 GitHub Release，也不会上传任何学习数据。

## 一次性配置

1. 确认 npm 账号有权公开 `dsh-gk-coach`，GitHub 仓库为 `wkq2020/gk-coach-dsh`，且工作流已推送到默认分支 `main`。仓库应公开，以便生成 npm provenance。
2. 在 GitHub 仓库创建名为 `npm` 的 Environment，建议配置 required reviewers，限制谁能批准发布。工作流中的 Environment 名称必须与这里一致。
3. 首次发布如果无法预先为不存在的 npm 包绑定 Trusted Publisher，可在 `npm` Environment 临时添加具有 staging 权限的 `NPM_TOKEN` secret。`Read and write (stage only)` 或 `Read and write (publish and stage)` 均可用于登记；npm 账号必须启用 2FA，以便后续审批。staged publishing 可以创建尚不存在的新包。工作流优先使用 OIDC，未配置 OIDC 时才由 npm CLI 回退到该 token；不要把 token 写入仓库或文档。
4. 首次版本公开后，在 npm 包的 **Settings → Trusted Publisher** 添加 GitHub Actions，并准确填写：

   | 字段 | 值 |
   | --- | --- |
   | Organization or user | `wkq2020` |
   | Repository | `gk-coach-dsh` |
   | Workflow filename | `publish.yml` |
   | Environment name | `npm` |
   | Allowed actions | 只允许 `npm stage publish`；本工作流不使用 `npm publish` 或 `npm dist-tag` |

5. 删除临时的 `NPM_TOKEN`，在准备发布新版本时验证一次纯 OIDC staging 和人工审批。随后可在 npm 的 **Publishing access** 选择“Require two-factor authentication and disallow tokens”。新建 Trusted Publisher 后须按 npm 提示及时完成首次成功发布，避免配置过期。

详细规则以 [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers) 和 [npm staged publishing](https://docs.npmjs.com/cli/v11/commands/npm-stage) 官方文档为准。工作流使用 GitHub 托管 runner、`id-token: write` 和支持这些能力的最新 npm CLI；不启用发布构建缓存。

## 每次发布

1. 确认当前版本既未发布也未处于 staged 状态；已发布版本不可覆盖，staged 版本也占用同一版本号。同步更新 `package.json`、`pyproject.toml`、相关安装示例和 `CHANGELOG.md`，保持稳定 SemVer，不使用预发布后缀。
2. 合并需要发布的全部改动到 `main` 并推送，等待常规 CI 通过。工作流只允许在该仓库的 `main` 上运行。
3. 在 GitHub **Actions → publish → Run workflow** 中选择 `main`，输入与清单完全一致的版本，例如 `0.26.0`，并完成 `npm` Environment 审批。这个 GitHub 审批与之后的 npm 2FA 审批是两个独立步骤。
4. 工作流会核对输入、npm/Python 版本和更新记录；存在 `NPM_TOKEN` 时先以 `npm whoami` 验证凭据，删除 token 后跳过该检查并使用 OIDC。随后重新安装锁定依赖，运行核心、Web、DSH 适配、MCP 和真实宿主验收，再构建 tarball、生成 SHA-256 并上传为期 14 天的 Actions artifact。
5. 只有以上步骤全部成功后，才执行 `npm stage publish --access public --provenance`。`publishConfig` 固定使用 npm 官方 registry，避免误发到镜像。工作流成功仅表示版本等待维护者审批，不能据此宣称已公开。
6. 在 npm 账号的 **Staged Packages** 中核对包名、版本、tarball 和 provenance，再由启用 2FA 的维护者批准。需要命令行查看时使用 `npm stage list dsh-gk-coach`、`npm stage view <stage-id>` 和 `npm stage download <stage-id>`；审批命令为 `npm stage approve <stage-id>`，会要求 2FA。不要在未检查内容时批准。
7. 公开后核对 registry 元数据，再用全新的隔离 DSH profile 从 registry 安装并检查版本、工具注册和 Web 启动；不要使用真实学习目录做验收：

   ```bash
   npm view dsh-gk-coach@<version> version dist.integrity
   dsh plugin --profile npm-acceptance add dsh-gk-coach@<version>
   dsh plugin --profile npm-acceptance list dsh-gk-coach --depth=0
   dsh --profile npm-acceptance --dump-config
   ```

8. 如需继续提供离线下载，将同一工作流生成的 `dist/*.tgz*` 附加到对应 GitHub Release。工作流本身不创建 Release；registry 包的完整性以 npm 的 `dist.integrity` 和 provenance 为准，不要求它与另行生成的 tarball 具有相同 SHA-256。

如果失败发生在 staging 之前，可修复后重跑。若已存在 staged 版本，先检查该版本，不要盲目重跑；需要更换内容时由维护者通过 2FA 拒绝旧 stage，再重新登记。版本一旦公开就不可覆盖，修复后必须提升版本号。只有 registry 中存在与当前 DSH 兼容的更高公开版本时，插件页才会提供更新。

用户安装、桌面更新和 tarball 迁移见[安装、更新与迁移](installation.md)。
