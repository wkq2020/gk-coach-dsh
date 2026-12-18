# 第三方许可与依赖

## 运行时

核心功能无第三方运行时库，使用 Python 标准库和 SQLite（Python `sqlite3`）。Python 与 SQLite 各自遵循其原有许可；本声明不改变系统组件权利。

PDF 文本提取、分页图像检测和页面渲染使用可选依赖 `PyMuPDF==1.27.2.2`，只有处理 PDF 时才需要安装。PyMuPDF 采用 AGPL-3.0 或商业许可，具体见其官方许可说明：https://pymupdf.readthedocs.io/en/latest/about.html#license 。发布 tarball 不捆绑 PyMuPDF 或其二进制；需要遵守不同许可约束的使用者应在安装前评估该可选依赖。DOCX 解析使用标准库；DOC 转换调用用户本机已有的 Microsoft Word 或 LibreOffice，不捆绑这些软件。

## DSH 适配层

DSH 适配层使用 `@deepseek-ai/dsh-mcp-client`、`@deepseek-ai/dsh-llm`、`@deepseek-ai/cordis` 和 `@deepseek-ai/schemastery`。DSH `0.2.2-rc.5` 对应 Cordis `~4.1.0`、Schemastery `~3.19.0`，DSH `0.3.0-rc.2` 与 `0.3.0-rc.4` 对应 Cordis `~4.2.0`、Schemastery `~3.20.0`；默认开发锁文件使用 rc.2。这些包由宿主或包管理器提供，不直接捆绑在本项目 tarball 中；各自遵循其原有许可。

## 开发验收

- DeepSeek Harness `@deepseek-ai/dsh==0.2.2-rc.5` 与 `@deepseek-ai/dsh-launch-environment==0.2.2-rc.5`：仅用于固定版本的宿主安装与验收；后者为验收脚本直接声明的开发依赖。
- Model Context Protocol Python SDK `mcp==1.27.0`：仅用于客户端协议验收，通过开发可选依赖安装。其许可证见 https://github.com/modelcontextprotocol/python-sdk/blob/main/LICENSE 。
- GitHub Actions 使用 `actions/checkout@v4`、`actions/setup-python@v5`、`actions/setup-node@v4`、`actions/upload-artifact@v4`，各自遵循其仓库许可。

## 思想参考

开发方案参考 GongkaoNaoku、gongkao-practice.skill、gongkao-zhenti-knowledge、kaogong-study-tracker、gongkao-ai 和 harness-session-delete 的公开说明。首版独立实现，未复制这些项目的代码、题库或解析，因此没有将其内容重新许可。

所有来源与许可核查结论以 `docs/source-policy.md` 为准。
