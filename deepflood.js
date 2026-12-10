// ================= 全局参数解析区 =================
let checkinCookie = "";
let tgToken = "";
let tgUserId = "";
let notifyOnlyFail = false;
let enableCapture = true; // 默认开启抓取
let useRandomReward = false; // 默认关闭随机鸡腿，走固定保底
const COOKIE_CACHE_KEY = "DF_COOKIE"; // 持久化存储的Key
const COOKIE_EXPIRY_KEY = "DF_COOKIE_EXPIRY";

// 解析 $argument (支持传入 JSON 字符串)
if (typeof $argument !== "undefined" && $argument) {
    try {
        let arg = typeof $argument === "string" ? JSON.parse($argument) : $argument;

        // 过滤掉用户可能填写的占位符，如 "xxx"、"无"、"none" 等
        const isValid = (val) => {
            if (val === undefined || val === null) return false;
            const normalized = String(val).trim().toLowerCase();
            return normalized !== "" && normalized !== "xxx" && normalized !== "无" && normalized !== "none";
        };

        checkinCookie = isValid(arg.DF_COOKIE) ? String(arg.DF_COOKIE) : "";
        tgToken = isValid(arg.TG_BOT_TOKEN) ? String(arg.TG_BOT_TOKEN) : "";
        tgUserId = isValid(arg.TG_USER_ID) ? String(arg.TG_USER_ID) : "";

        notifyOnlyFail = (arg.TG_NOTIFY_ONLY_FAIL === "true" || arg.TG_NOTIFY_ONLY_FAIL === "1" || arg.TG_NOTIFY_ONLY_FAIL === true);

        if (arg.ENABLE_CAPTURE !== undefined) {
            enableCapture = (arg.ENABLE_CAPTURE === "true" || arg.ENABLE_CAPTURE === "1" || arg.ENABLE_CAPTURE === true);
        }

        if (arg.RANDOM_REWARD !== undefined) {
            useRandomReward = (arg.RANDOM_REWARD === "true" || arg.RANDOM_REWARD === "1" || arg.RANDOM_REWARD === true);
        }
    } catch (e) {
        console.log("[DeepFlood签到] 解析参数错误: " + e + ", argument: " + $argument);
    }
}
// ===============================================

const isGetHeader = typeof $request !== "undefined";

// 核心执行入口 (异步闭包)
(async () => {
    if (isGetHeader) {
        handleCaptureCookie();
    } else {
        await handleCheckin();
    }
})().catch((error) => {
    const detail = error?.message || String(error);
    console.log(`[DeepFlood签到] 脚本未处理异常: ${detail}`);
    try {
        $notification.post("DeepFlood签到结果", "❌ 脚本执行异常", detail);
    } catch (notificationError) {
        console.log(`[DeepFlood签到] 发送系统通知失败: ${notificationError?.message || notificationError}`);
    }
}).finally(() => {
    $done({});
});

/**
 * ============================================
 * 1. 抓取与持久化请求头模块
 * ============================================
 */
function handleCaptureCookie() {
    // 检查抓取开关
    if (!enableCapture) {
        console.log("[DeepFlood签到] 抓取开关已关闭，跳过抓取流程。");
        return;
    }

    const allHeaders = $request.headers || {};
    // 忽略大小写取 Header
    const getHeader = (name) => allHeaders[name] ?? allHeaders[name.toLowerCase()] ?? allHeaders[name.toUpperCase()];

    const cookie = getHeader("Cookie") || getHeader("cookie");

    if (!cookie) {
        console.log("[DeepFlood签到] ⚠️ 请求中没有 Cookie，请求头字段: " + Object.keys(allHeaders).join(", "));
        $notification.post("DeepFlood Cookie 获取失败", "", "未能从请求中找到 Cookie，请检查抓包逻辑重新访问个人页面尝试。");
    } else {
        // 利用 $persistentStore 持久化保存
        const success = $persistentStore.write(cookie, COOKIE_CACHE_KEY);

        // 尝试从 Cookie 中提取 smac 并计算过期时间 (smac 包含登录时间戳，30天后过期)
        let expiryDateStr = "未知";
        try {
            const smacMatch = cookie.match(/smac\s*=\s*(\d+)-/);
            if (smacMatch && smacMatch[1]) {
                const loginTimestamp = parseInt(smacMatch[1]) * 1000;
                const expiryTimestamp = loginTimestamp + 2592000000;
                $persistentStore.write(String(expiryTimestamp), COOKIE_EXPIRY_KEY);
                expiryDateStr = formatDate(new Date(expiryTimestamp));
                console.log(`[DeepFlood签到] ✨ 自动计算并缓存 Session 过期时间: ${expiryDateStr}`);
            } else {
                console.log("[DeepFlood签到] ⚠️ 未能在抓取的 Cookie 中找到形如 smac=177xxxx-xxx 的字段，无法预估过期时间。");
            }
        } catch (e) {
            console.log(`[DeepFlood签到] ⚠️ 计算过期时间出错: ${e.message}`);
        }

        if (success) {
            console.log("[DeepFlood签到] ✨ Cookie 已保存到 Surge 持久化存储。");
            $notification.post("DeepFlood Cookie 获取成功", "", `Cookie 已保存。\nSession 预计过期时间：${expiryDateStr}\n请前往配置关闭【抓取开关】。`);
        } else {
            console.log("[DeepFlood签到] ❌ 保存 Cookie 失败");
            $notification.post("DeepFlood Cookie 保存失败", "", "写入存储失败，请检查存储权限。");
        }
    }
}

/**
 * ============================================
 * 2. 核心签到逻辑
 * ============================================
 */
async function handleCheckin() {
    console.log("[DeepFlood签到] 开始执行定时签到。");

    // ---- Cookie 过期检测 ----
    await checkCookieExpiry();

    // 优先级: 插件传参 > PersistentStore 持久化存储
    let finalCookie = checkinCookie || $persistentStore.read(COOKIE_CACHE_KEY);

    if (!finalCookie) {
        const msg = "📉 未检测到脚本的 Cookie 参数 或 持久化Cookie，请打开 Cookie 抓取开关前往 DeepFlood 登录一次。";
        console.log("[DeepFlood签到] " + msg);
        $notification.post("DeepFlood签到结果", "❌ 无法签到", msg);
        await sendTgNotify("<b>❌ DeepFlood 签到失败</b>\n\n原因: <code>未检测到参数中传入的 DeepFlood Cookie，请检查配置！</code>");
        return;
    }

    const url = `https://www.deepflood.com/api/attendance?random=${useRandomReward}`;

    const headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
        "Origin": "https://www.deepflood.com",
        "Referer": "https://www.deepflood.com/board",
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "X-Requested-With": "XMLHttpRequest",
        "Content-Length": "0",
        "Content-Type": "application/json",
        "Cookie": finalCookie
    };

    const requestOpts = {
        url: url,
        method: "POST",
        headers: headers,
        body: ""
    };

    try {
        const boardData = await fetchAttendanceBoard(headers);

        if (boardData.record && beijingDay(boardData.record.created_at) === beijingDay(Date.now())) {
            const message = "DeepFlood 服务端记录显示今天已经签到。";
            console.log(`[DeepFlood签到] ${message}`);
            $notification.post("DeepFlood签到结果", "✅ 今日已签到", message);
            if (!notifyOnlyFail) {
                await sendTgNotify(`<b>✅ DeepFlood 今日已签到</b>\n\n${escapeHtml(message)}`);
            }
            return;
        }

        const resp = await fetchPromise(requestOpts);
        await processResponse(resp, headers);
    } catch (error) {
        const errStr = error?.error || error?.message || String(error);
        console.log(`[DeepFlood签到] 网络请求出现异常: ${errStr}`);
        $notification.post("DeepFlood签到结果", "⚠️ 网络请求异常", errStr);
        await sendTgNotify(`<b>⚠️ DeepFlood 签到系统/网络异常</b>\n\n详细信息: \n<code>${escapeHtml(errStr)}</code>`);
    }
}

/**
 * ============================================
 * 3. 响应解析模型
 * ============================================
 */
async function fetchAttendanceBoard(headers) {
    const response = await fetchPromise({
        url: "https://www.deepflood.com/api/attendance/board?page=1",
        method: "GET",
        headers: headers
    });

    let boardData = null;
    try {
        boardData = JSON.parse(response.body || "");
    } catch (error) {
        throw new Error(`无法读取签到状态，HTTP ${response.status}: ${(response.body || "").substring(0, 150)}`);
    }

    if (response.status !== 200 || !boardData || !Object.prototype.hasOwnProperty.call(boardData, "record")) {
        throw new Error(`无法读取签到状态，HTTP ${response.status}: ${(response.body || "").substring(0, 150)}`);
    }

    return boardData;
}

async function processResponse(resp, headers) {
    const status = resp.status;
    const body = resp.body || "";
    let responseData = null;
    try {
        responseData = JSON.parse(body);
    } catch (error) {
        console.log(`[DeepFlood签到] 响应体无法解析为 JSON: ${body.substring(0, 150)}`);
    }

    const message = String(responseData?.message || responseData?.msg || body.substring(0, 150) || "服务端未返回有效内容");
    const isAlreadyCheckedIn =
        message.includes("已完成签到");
    const isAuthenticationError =
        /USER NOT FOUND/i.test(message) ||
        message.includes("登录");

    if (isAlreadyCheckedIn) {
        const boardData = await fetchAttendanceBoard(headers);
        if (boardData.record && beijingDay(boardData.record.created_at) === beijingDay(Date.now())) {
            console.log(`[DeepFlood签到] 今日已经签到: ${message}`);
            $notification.post("DeepFlood签到结果", "✅ 今日已签到", message);
            if (!notifyOnlyFail) {
                await sendTgNotify(`<b>✅ DeepFlood 今日已签到</b>\n\n<code>${escapeHtml(message)}</code>`);
            }
        } else {
            const detail = `接口返回「${message}」，但签到榜没有今天的记录。`;
            console.log(`[DeepFlood签到] ${detail}`);
            $notification.post("DeepFlood签到结果", "❌ 签到状态异常", detail);
            await sendTgNotify(`<b>❌ DeepFlood 签到状态异常</b>\n\n<code>${escapeHtml(detail)}</code>`);
        }
        return;
    }

    if (isAuthenticationError || status === 401 || status === 403) {
        const detail = `登录状态无效或已过期，HTTP ${status}。请重新登录 DeepFlood 并刷新 Cookie。\n${message}`;
        console.log(`[DeepFlood签到] ${detail}`);
        $notification.post("DeepFlood签到结果", "❌ Cookie 失效", detail);
        await sendTgNotify(`<b>❌ DeepFlood Cookie 失效</b>\n\n<code>${escapeHtml(detail)}</code>`);
        return;
    }

    if (responseData?.success === true || (status >= 200 && status < 300 && responseData?.success !== false)) {
        const detail = message || "签到成功";
        console.log(`[DeepFlood签到] 签到成功: ${detail}`);
        $notification.post("DeepFlood签到结果", "✅ 签到成功", detail);
        if (!notifyOnlyFail) {
            await sendTgNotify(`<b>🎉 DeepFlood 自动签到成功</b>\n\n状态码: ${status}\n返回信息：\n<code>${escapeHtml(detail)}</code>`);
        }
        return;
    }

    const detail = `签到失败，HTTP ${status}。${message}`;
    console.log(`[DeepFlood签到] ${detail}`);
    $notification.post("DeepFlood签到结果", "❌ 签到失败", detail);
    await sendTgNotify(`<b>❌ DeepFlood 签到失败</b>\n\n<code>${escapeHtml(detail)}</code>`);
}

/**
 * ============================================
 * 4. 辅助函数区
 * ============================================
 */
function fetchPromise(request) {
    return new Promise((resolve, reject) => {
        const method = (request.method || "GET").toUpperCase();

        const options = {
            url: request.url,
            headers: request.headers || {},
            timeout: request.timeout || 20
        };

        if (request.body !== undefined && request.body !== null) {
            options.body = request.body;
        }

        const callback = (error, response, data) => {
            if (error) {
                // 如果包含网络层断联或超时
                reject(error);
            } else {
                resolve({
                    status: response.status || response.statusCode,
                    body: data,
                    headers: response.headers
                });
            }
        };

        if (method === "POST") {
            $httpClient.post(options, callback);
        } else {
            $httpClient.get(options, callback);
        }
    });
}

function escapeHtml(unsafe) {
    if (typeof unsafe !== 'string') return unsafe;
    return unsafe.replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function beijingDay(timestamp) {
    const time = new Date(timestamp).getTime();
    if (Number.isNaN(time)) return "";
    return new Date(time + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * 格式化日期为 YYYY-MM-DD HH:mm
 */
function formatDate(date) {
    const y = date.getFullYear();
    const M = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${y}-${M}-${d} ${h}:${m}`;
}

/**
 * 检查 Cookie 过期时间，不足48小时或已过期则推送提醒
 */
async function checkCookieExpiry() {
    const cachedExpiry = $persistentStore.read(COOKIE_EXPIRY_KEY);
    if (!cachedExpiry) {
        console.log("[DeepFlood签到] 未检测到缓存的 Cookie 过期时间，跳过过期检测。");
        return;
    }

    const expiryMs = parseInt(cachedExpiry);
    if (isNaN(expiryMs)) return;

    const now = Date.now();
    const remainMs = expiryMs - now;
    const remainHours = remainMs / (1000 * 60 * 60);
    const expiryDateStr = formatDate(new Date(expiryMs));

    if (remainMs <= 0) {
        const warnMsg = `Session Cookie 已于 ${expiryDateStr} 过期，签到可能失败！请重新登录 DeepFlood 并抓取 Cookie。`;
        console.log(`[DeepFlood签到] 🔴 ${warnMsg}`);
        $notification.post("DeepFlood签到警告", "🔴 Cookie 已过期", warnMsg);
        await sendTgNotify(`<b>🔴 DeepFlood Cookie 已过期</b>\n\n过期时间: <code>${expiryDateStr}</code>\n请立即重新登录 DeepFlood 并重新抓取 Cookie。`);
    } else if (remainHours < 48) {
        const hours = Math.floor(remainHours);
        const warnMsg = `Session Cookie 将在约 ${hours} 小时后过期（${expiryDateStr}），请尽快重新登录 DeepFlood 刷新 Cookie！`;
        console.log(`[DeepFlood签到] 🟡 ${warnMsg}`);
        $notification.post("DeepFlood签到警告", "🟡 Cookie 即将过期", warnMsg);
        await sendTgNotify(`<b>🟡 DeepFlood Cookie 即将过期</b>\n\n剩余时间: <code>约 ${hours} 小时</code>\n过期时间: <code>${expiryDateStr}</code>\n建议重新登录 DeepFlood 并重新抓取 Cookie。`);
    } else {
        const days = Math.floor(remainHours / 24);
        console.log(`[DeepFlood签到] ✅ Cookie 过期检测正常，剩余约 ${days} 天 (${expiryDateStr} 过期)`);
    }
}

/**
 * ============================================
 * 5. Telegram 推送通知模块
 * ============================================
 */
async function sendTgNotify(text) {
    if (!tgToken || !tgUserId) {
        return;
    }

    const tgUrl = `https://api.telegram.org/bot${tgToken}/sendMessage`;
    const requestOpts = {
        url: tgUrl,
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            chat_id: tgUserId,
            text: text,
            parse_mode: "HTML",
            disable_web_page_preview: true
        })
    };

    try {
        const resp = await fetchPromise(requestOpts);
        if (resp.status !== 200) {
            console.log(`[TG_Notify] ❌ TG 推送失败, HTTP 状态码: ${resp.status}, 响应: ${resp.body}`);
        }
    } catch (error) {
        const errStr = error?.error || error?.message || String(error);
        console.log(`[TG_Notify] ❌ TG 推送环节发生网络异常: ${errStr}`);
    }
}
