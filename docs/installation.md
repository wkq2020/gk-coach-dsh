# 安装、更新与迁移

本文以 `0.26.1` 为版本示例。registry 命令只适用于**已经发布到 npm** 的版本，可先运行 `npm view dsh-gk-coach@0.26.1 version` 核对；查询不到时不要执行移除，继续使用原有安装或离线 tarball。环境和 Python 要求见 [README](../README.md#环境要求)。

## 从 npm registry 安装（推荐）

```bash
dsh plugin --profile gk-coach add dsh-gk-coach@0.26.1
dsh plugin --profile gk-coach list dsh-gk-coach --depth=0
dsh --profile gk-coach --dump-config
dsh --profile gk-coach web
```

在 DSH 中使用 `/gk-coach-dashboard` 启动本地 Web。首次创建 profile 时，DSH 会加入其基础组合包；安装和更新都要求本机可使用 `pnpm`。

这种安装会在 profile 中以包自身名称 `dsh-gk-coach` 保存 registry 依赖，是桌面插件页提供后续更新的前提。不要使用 `npm:` 别名代替包名。

## 在 DSH 桌面插件页更新

已经通过 registry 安装的用户，后续不需要每次移除再安装：

1. 升级前通过 `/gk-coach-backup` 导出私人备份。备份含学习记录，应妥善保管；图片二进制还需另外保留数据目录中的 `assets/`。
2. 在旧 Web 后端终端按 `Ctrl+C`，避免更新后仍连接旧后端。
3. 在 DSH 桌面客户端打开当前 profile 的 **Plugins/插件** 页面，找到 `dsh-gk-coach`，从更新入口选择与当前 DSH 兼容的更高版本并确认更新。
4. 按 DSH 提示重启该 profile 的会话。插件更新不等于浏览器页面自动更新。
5. 从更新后的 DSH 再次使用 `/gk-coach-dashboard`，不要运行旧安装副本中的 `server/dashboard.py`。

更新后同时核对：

```bash
dsh plugin --profile gk-coach list dsh-gk-coach --depth=0
```

- `list` 显示的是 DSH 已安装插件版本。
- Web 页脚小字 `v版本号` 来自当前 Web 后端的 `/api/health`，两处应一致。
- 原成绩、错题、复习排程和活动历史应仍在原 `dataDir` 中；正常更新不需要恢复备份。

DSH 只列出 registry 中更高且声明兼容当前宿主的版本。没有更新按钮时，先检查安装来源和 DSH 版本，不要为绕过兼容性检查而强制安装。只刷新浏览器、使用 `/reload` 或仅重启 DSH，都不能替代 Web 后端重启。

## 现有 tarball、file 或源码目录用户的一次性迁移

本地 tarball、`file:` 和源码目录安装不会因为 npm 出现新版而获得 registry 更新资格。要改用插件页更新，需在**同一个 profile** 中切换一次安装来源。此过程只换插件代码，不迁移或重建数据库。

1. **备份并记录配置。** 导出私人备份，记录当前 `dataDir`、插件版本和 `cordis.patch.yml` 中的自定义配置。使用自定义 `dataDir` 时，不要在移除插件后删除对应 patch。
2. **停止写入。** 停止旧 Web 后端，并退出该 profile 的 DSH 会话，避免运行中的插件阻止移除或继续写入。
3. **确认目标版本已经发布。** 目标核心版本不得低于当前数据所使用的核心版本；如果 npm 尚无相同或更高版本，保留现有安装并等待，不要为迁移而降版。
4. **移除旧来源并按确切版本安装 registry 包。** 将示例版本替换为第 3 步确认的目标版本：

   ```bash
   dsh plugin --profile gk-coach remove dsh-gk-coach
   dsh plugin --profile gk-coach add dsh-gk-coach@0.26.1
   dsh plugin --profile gk-coach list dsh-gk-coach --depth=0
   ```

   这些命令不指定新的数据目录，也不执行备份恢复。若移除或安装失败，停止后续操作并保留错误输出；必要时可重新安装原 tarball 恢复插件代码，不要删除学习目录或向非空数据库反复恢复备份。
5. **重启并验收。** 重新打开 DSH，通过 `/gk-coach-dashboard` 启动新后端，核对插件与页脚版本、原学习记录和 `dataDir`。确认无误后，以后即可按上一节从插件页更新。

这里的“迁移”仅指安装来源变化。既有数据库继续走正常 schema 迁移；跨机器搬迁仍需同时处理数据库和图片资源，不能把公开知识包当作私人备份。

## 从 GitHub tarball 离线安装

下载 `dsh-gk-coach-0.26.1.tgz` 和对应 `.sha256`，核对摘要后执行：

```bash
dsh plugin --profile gk-coach add ./dsh-gk-coach-0.26.1.tgz
dsh plugin --profile gk-coach list dsh-gk-coach --depth=0
dsh --profile gk-coach web
```

离线 tarball 继续受支持，但每次升级都需手工下载和安装。以后若希望使用插件页更新，再按上述一次性迁移切换到 registry。安装 tarball 前同样要备份、停止旧 Web，并在安装后重启 DSH 与 Web。

## 数据位置与备份边界

默认数据目录和自定义 `dataDir` 说明见 [README](../README.md#现有用户数据)。私人 JSON 备份不包含 `assets/objects/` 中的图片二进制；跨机器迁移需同时保留数据库和资源目录。同一台机器仅切换安装来源时不要恢复备份，也不要把学习数据导出到公开知识包。
