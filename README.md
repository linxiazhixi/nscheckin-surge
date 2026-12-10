# NodeSeek Surge 签到修正版

将 `nscheckin.js` 放入 Surge 的 `Script` 目录，再导入 `nscheckin.module`。模块中的脚本路径使用 `Script/nscheckin.js`，两条脚本都会使用同一份脚本文件。

Cookie 抓取成功后会写入 Surge 的持久化存储，参数栏里的 `NodeSeek Cookie` 不会自动回填。定时签到会先使用手动填写的 Cookie 参数，没有填写时再读取持久化存储。

默认 cron 为 `0 1 * * *`，即每天 01:00。模块为定时脚本开启了 iOS 唤醒，并将执行超时设为 60 秒。脚本请求超时设为 20 秒。
