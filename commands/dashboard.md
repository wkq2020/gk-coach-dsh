---
description: 查看成绩、正确率、速度、复习任务和再测保持率
---

生成学习仪表盘：$ARGUMENTS

调用 `get_progress`，必要时补充 `get_weakness_report(create_plan=false)`。聚焦少量可完成任务以及正确率、速度、重复错误减少和再测保持率，不制造学习时长虚荣指标。无足够样本时如实显示数据不足。

如果用户明确要求打开 Web 图形界面，从当前 DSH 插件安装目录 `${DSH_PLUGIN_ROOT}` 运行 `"${DSH_PYTHON}" "${DSH_PLUGIN_ROOT}/server/dashboard.py" ${DSH_DATA_DIR_OPTION} --open` 作为后台任务，把启动时打印的带令牌 URL 提供给用户。适配层会把插件配置的 `dataDir` 渲染为 `--data-dir` 参数；未配置时使用与 MCP 相同的默认目录，不得改用其他目录。服务只绑定 127.0.0.1，不修改端口或关闭令牌，不上传数据。
