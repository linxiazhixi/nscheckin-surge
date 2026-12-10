# NodeSeek Surge 签到模块

模块名为 `nodeseek签到`。在 Surge 中直接添加公开模块：

`https://raw.githubusercontent.com/linxiazhixi/nscheckin-surge/main/nscheckin.module`

签到脚本从同一公开仓库加载。Cookie 抓取成功后写入 Surge 持久化存储，不会回填到模块参数栏。HTTP 500 响应正文为“今天已完成签到，请勿重复操作”时，会直接显示该提示。

默认 cron 为 `0 1 * * *`，即每天 01:00。
