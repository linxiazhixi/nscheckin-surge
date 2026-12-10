# Surge 签到模块

仓库提供 NodeSeek 和 DeepFlood 两个模块。Cookie 都写入 Surge 持久化存储，不会自动回填到模块参数栏。

## NodeSeek

模块名为 `nodeseek签到`，文件是 `nscheckin.module`。模块默认每天 01:00 签到，并通过原作者公开的脚本地址运行。

## DeepFlood

模块名为 `deepflood签到`，文件是 `deepflood.module`。签到脚本使用本地路径 `Script/deepflood.js`。导入模块前，先把仓库中的 `deepflood.js` 保存到 Surge 当前配置目录的 `Script` 文件夹，再导入并启用 `deepflood.module`。只导入模块而缺少脚本文件时，抓取和 cron 都不会执行。

打开对应模块的 Cookie 抓取开关，访问论坛自己的个人空间页面。DeepFlood 模块匹配 `/space/数字ID` 页面；收到 Cookie 获取成功通知后关闭抓取开关。手动运行一次签到脚本，可以立即查看通知。两个模块默认 cron 都是 `0 1 * * *`，表示每天 01:00。

DeepFlood 签到脚本识别签到成功、今日已签到、Cookie 失效和其他错误响应。自动抓取使用独立的持久化键 `DF_COOKIE`，不会覆盖 NodeSeek 的 Cookie。
