# NodeSeek Surge 签到修正版

## 安装

Surge 的模块与脚本是两个文件。模块里的 `script-path=Script/nscheckin.js` 指向本机文件；只导入模块而没有安装这个脚本时，抓取通知和定时签到都不会触发。

1. 从仓库下载 `nscheckin.js`，保存到 Surge 当前配置目录下的 `Script/nscheckin.js`。
2. 在 Surge 中通过本地文件导入 `nscheckin.module`，启用模块。
3. 打开“开启 Cookie 抓取”，访问 NodeSeek 的个人中心。出现“NS Cookie 获取成功”通知后，关闭抓取开关。
4. 在 Surge 的脚本列表中手动运行一次“NS签到定时执行”，确认收到签到结果通知。日常任务默认在每天 01:00 执行。

本仓库是私有仓库，Surge 无法直接读取其中的 GitHub Raw 脚本，因此需要先将 JS 文件保存到本机的 `Script` 目录。模块所用的相对脚本路径按 Surge 配置目录解析。

## Cookie 与通知

抓取到的 Cookie 会写入 Surge 持久化存储，插件参数栏不会自动回填。定时签到会优先使用手动填写的 `NodeSeek Cookie`，未填写时读取持久化存储。

cron 默认值为 `0 1 * * *`，即每天 01:00。iOS 上已开启 `wake-system`，定时脚本时限为 60 秒，HTTP 请求时限为 20 秒。签到成功、失败和网络错误都会发送 Surge 通知。
