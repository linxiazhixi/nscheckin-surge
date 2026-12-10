# NodeSeek Surge 签到修正版

## 安装

直接导入并启用 `nscheckin.module`。为确保导入模块后抓取规则立即可用，模块通过原作者公开的 GitHub 地址加载脚本。仓库内的 `nscheckin.js` 是本地可查阅和修改的修正版副本，Surge 不会从私有仓库自动读取该文件。

打开“开启 Cookie 抓取”，访问 NodeSeek 的个人中心。出现“NS Cookie 获取成功”通知后，关闭抓取开关。默认签到时间为每天 01:00。

## Cookie 与通知

抓取到的 Cookie 会写入 Surge 持久化存储，插件参数栏不会自动回填。定时签到会优先使用手动填写的 `NodeSeek Cookie`，未填写时读取持久化存储。

cron 默认值为 `0 1 * * *`，即每天 01:00。iOS 上已开启 `wake-system`，定时脚本时限为 60 秒。签到成功、失败和网络错误都会发送 Surge 通知。
