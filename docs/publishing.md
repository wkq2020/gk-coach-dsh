# npm 发布指南

本仓库以 `dsh-gk-coach` 为 npm 包名。`.github/workflows/publish.yml` 通过手动触发发布稳定版本，默认使用 npm Trusted Publishing（GitHub OIDC），不在仓库中保存长期凭据。工作流不会修改版本号、提交或推送 Git、创建标签或 GitHub Release，也不会上传任何学习数据。

## 一次性配置

1. 确认 npm 账号有权公开 `dsh-gk-coach`，GitHub 仓库为 `wkq2020/gk-coach-dsh`，且工作流已推送到默认分支 `main`。仓库应公开，以便生成 npm provenance。
2. 在 GitHub 仓库创建名为 `npm` 的 Environment，建议配置 required reviewers，限制谁能批准发布。工作流中的 Environment 名称必须与这里一致。
3. 首次发布如果无法预先为不存在的 npm 包绑定 Trusted Publisher，可在 `npm` Environment 临时添加具有公开包发布权限的 `NPM_TOKEN` secret。工作流优先使用 OIDC，未配置 OIDC 时才由 npm CLI 回退到该 token；不要把 token 写入仓库或文档。
4. 首次发布成功后，在 npm 包的 **Settings → Trusted Publisher** 添加 GitHub Actions，并准确填写：

   | 字段 | 值 |
   | --- | --- |
   | Organization or user | `wkq2020` |
   | Repository | `gk-coach-dsh` |
   | Workflow filename | `publish.yml` |
   | Environment name | `npm` |
   | Allowed actions | 允许 `npm publish`；本工作流不使用 `npm stage publish` 或 `npm dist-tag` |

5. 删除临时的 `NPM_TOKEN`，在准备发布新版本时验证一次纯 OIDC 发布。随后可在 npm 的 **Publishing access** 选择“Require two-factor authentication and disallow tokens”。新建 Trusted Publisher 后须按 npm 提示及时完成首次成功发布，避免配置过期。

详细规则以 [npm Trusted Publishing 官方文档](https://docs.npmjs.com/trusted-publishers)为准。工作流使用 GitHub 托管 runner、`id-token: write` 和支持 Trusted Publishing 的最新 npm CLI；不启用发布构建缓存。

## 每次发布

1. 确认当前版本尚未发布；已发布的 npm 版本不可覆盖。同步更新 `package.json`、`pyproject.toml`、相关安装示例和 `CHANGELOG.md`，保持稳定 SemVer，不使用预发布后缀。
2. 合并需要发布的全部改动到 `main` 并推送，等待常规 CI 通过。工作流只允许在该仓库的 `main` 上运行。
3. 在 GitHub **Actions → publish → Run workflow** 中选择 `main`，输入与清单完全一致的版本，例如 `0.26.0`，并完成 `npm` Environment 审批。
4. 工作流会核对输入、npm/Python 版本和更新记录，重新安装锁定依赖，运行核心、Web、DSH 适配、MCP 和真实宿主验收，再构建 tarball、生成 SHA-256 并上传为期 14 天的 Actions artifact。
5. 只有以上步骤全部成功后，才执行 `npm publish --access public --provenance`。`publishConfig` 固定使用 npm 官方 registry，避免误发到镜像。
6. 发布后核对 registry 元数据，再用全新的隔离 DSH profile 从 registry 安装并检查版本、工具注册和 Web 启动；不要使用真实学习目录做验收：

   ```bash
   npm view dsh-gk-coach@<version> version dist.integrity
   dsh plugin --profile npm-acceptance add dsh-gk-coach@<version>
   dsh plugin --profile npm-acceptance list dsh-gk-coach --depth=0
   dsh --profile npm-acceptance --dump-config
   ```

7. 如需继续提供离线下载，将同一工作流生成的 `dist/*.tgz*` 附加到对应 GitHub Release。工作流本身不创建 Release；registry 包的完整性以 npm 的 `dist.integrity` 和 provenance 为准，不要求它与另行生成的 tarball 具有相同 SHA-256。

发布后若发现内容问题，不要重跑同一版本试图覆盖；修复后提升版本号重新发布。若失败发生在 npm 发布之前，可修复后重跑；若 registry 已接受版本，应按新版本处理。只有 registry 中存在与当前 DSH 兼容的更高版本时，插件页才会提供更新。

用户安装、桌面更新和 tarball 迁移见[安装、更新与迁移](installation.md)。
