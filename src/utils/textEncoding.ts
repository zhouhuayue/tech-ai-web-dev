/**
 * 路由参数、接口错误文案的 UTF-8 安全解码（避免中文名出现乱码）。
 */

/** 解码路由中的中文等参数；兼容被重复 encode 的情况。 */
export function safeDecodeRouteParam(raw: unknown): string {
  if (raw == null || raw === "") return "";
  let s = String(raw);
  for (let i = 0; i < 2; i++) {
    try {
      const next = decodeURIComponent(s.replace(/\+/g, " "));
      if (next === s) break;
      s = next;
    } catch {
      break;
    }
  }
  return s;
}

/** 从 axios/fetch 错误中提取可读中文消息，避免把 HTML/二进制当作文本展示。 */
export function formatHttpErrorMessage(error: unknown, fallback = "请求失败"): string {
  const err = error as {
    response?: { status?: number; data?: unknown };
    message?: string;
    code?: string;
  };
  const status = err.response?.status;
  const data = err.response?.data;
  const rawMsg = err.message || "";
  const code = err.code || "";

  // 无 HTTP 响应：多半是 Vite/nginx 未起，或代理到的后端连不上
  if (!err.response) {
    if (
      code === "ERR_NETWORK" ||
      code === "ECONNREFUSED" ||
      /Network Error/i.test(rawMsg) ||
      /ECONNREFUSED/i.test(rawMsg) ||
      /CONNECTION_REFUSED/i.test(rawMsg)
    ) {
      return "无法连接前端/代理服务（连接被拒绝）。请确认已执行 npm run dev（端口 8888）且 Agent 在 5092；生产请打开 nginx 的 /ai/，不要用 localhost:8888";
    }
    if (code === "ECONNABORTED" || /timeout/i.test(rawMsg)) {
      return "请求超时，请检查网络或后端是否正常";
    }
    if (rawMsg && !/Network Error/i.test(rawMsg)) return rawMsg;
    return "无法连接前端/代理服务，请确认开发服务或 nginx 已启动";
  }

  if (typeof data === "object" && data !== null) {
    const obj = data as Record<string, unknown>;
    const msg = obj.msg ?? obj.Msg ?? obj.message ?? obj.Message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }

  if (typeof data === "string" && data.trim()) {
    const trimmed = data.trim();
    if (trimmed.startsWith("<")) {
      return status ? `服务器错误 (${status})` : fallback;
    }
    if (!/[\u0000-\u0008\u000e-\u001f]/.test(trimmed)) {
      return trimmed.length > 200 ? `${trimmed.slice(0, 200)}...` : trimmed;
    }
  }

  if (status === 401) return "未授权，请重新登录";
  if (status === 404) return "请求的资源未找到";
  if (status === 502 || status === 503) return "后端服务不可用，请确认 Agent/Knowledge 已启动";
  if (status && status >= 500) return `服务器错误 (${status})`;

  if (rawMsg && !/Network Error/i.test(rawMsg)) return rawMsg;
  return fallback;
}
