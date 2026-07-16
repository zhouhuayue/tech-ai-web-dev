/**
 * 将文档 storedPath / 后端 MediaPath / 已签名 URL 转为浏览器可加载的静态资源地址。
 *
 * 正确形态（同源 + HMAC）：`/files/{rel}?exp=...&sig=...`
 * 错误形态示例：`http://localhost:5093/xxx`（缺 /files、无签名、直连上游）
 */
export function resolveKnowledgeStaticUrl(storedPath: string): string {
  if (!storedPath) return "";

  const raw = storedPath.trim();
  // 拆 path / query：只 decode path，严禁丢掉 ?exp=&sig=
  const qIdx = raw.indexOf("?");
  const pathRaw = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
  const query = qIdx >= 0 ? raw.slice(qIdx) : "";
  let pathDecoded = pathRaw;
  try {
    pathDecoded = decodeURIComponent(pathRaw);
  } catch {
    /* 保持原值 */
  }

  // 已是绝对/协议相对 URL：抽出 /files/... 与 query（保留签名）
  if (/^https?:\/\//i.test(raw) || raw.startsWith("//")) {
    try {
      const u = new URL(raw, typeof window !== "undefined" ? window.location.origin : "http://localhost");
      const normalized = normalizeFilesPath(u.pathname) + u.search;
      if (normalized.startsWith("/files/")) return normalized;
    } catch {
      /* fall through */
    }
  }

  // 已是相对 /files/...（可能带 query）
  if (pathDecoded.startsWith("/files/") || pathDecoded.startsWith("files/")) {
    const path = pathDecoded.startsWith("/") ? pathDecoded : `/${pathDecoded}`;
    return path + query;
  }

  // 误带 /ai/files 前缀（保留原 query）
  const aiFiles = (pathDecoded + query).match(/^\/?ai(\/files\/.*)$/i);
  if (aiFiles) return aiFiles[1];

  // 磁盘/wwwroot 绝对路径 → /files/{相对路径}（无签名时需后端已签名的 URL；此处仅做路径纠正）
  let path = pathDecoded;
  const marker = "wwwroot";
  const idx = path.toLowerCase().indexOf(marker);
  if (idx >= 0) {
    path = path.slice(idx + marker.length);
  }
  path = path.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!path) return "";
  if (path.toLowerCase().startsWith("files/")) {
    return `/${path}${query}`;
  }
  return `/files/${path}${query}`;
}

function normalizeFilesPath(pathname: string): string {
  const lower = pathname.toLowerCase();
  // /ai/files/... → /files/...
  const aiIdx = lower.indexOf("/ai/files/");
  if (aiIdx >= 0) {
    return pathname.slice(aiIdx + 3);
  }
  const filesIdx = lower.indexOf("/files/");
  if (filesIdx >= 0) {
    return pathname.slice(filesIdx);
  }
  return pathname;
}
