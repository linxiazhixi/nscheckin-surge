# Surge 签到模块

仓库提供 NodeSeek 和 DeepFlood 两个模块。Cookie 都写入 Surge 持久化存储，不会自动回填到模块参数栏。

## NodeSeek

模块名为 `nodeseek签到`，文件是 `nscheckin.module`。签到通过一次 POST 请求完成。服务端把“今天已完成签到，请勿重复操作”作为 HTTP 500 返回时，脚本直接显示该提示，不再标记成服务器错误。

## DeepFlood

模块名为 `deepflood签到`，文件是 `deepflood.module`。签到脚本使用本地路径 `Script/deepflood.js`。导入模块前，先把仓库中的 `deepflood.js` 保存到 Surge 当前配置目录的 `Script` 文件夹，再导入并启用 `deepflood.module`。只导入模块而缺少脚本文件时，抓取和 cron 都不会执行。

两个模块的签到脚本都使用本地路径。将 `nscheckin.js` 和 `deepflood.js` 分别放到 Surge 配置目录中的 `Script/nscheckin.js` 和 `Script/deepflood.js`，再从本地导入并启用对应的模块。私有仓库不能作为 Surge 的免认证远程脚本源；如果只导入模块而未安装对应 JS，抓取和签到都不会执行。

打开对应模块的 Cookie 抓取开关。NodeSeek 访问个人中心，DeepFlood 访问自己的 `/space/数字ID` 页面。收到 Cookie 获取成功通知后关闭抓取开关。手动运行一次签到脚本，可以立即查看通知。两个模块默认 cron 都是 `0 1 * * *`，表示每天 01:00。

DeepFlood 签到脚本识别签到成功、今日已签到、Cookie 失效和其他错误响应。自动抓取使用独立的持久化键 `DF_COOKIE`，不会覆盖 NodeSeek 的 Cookie。
