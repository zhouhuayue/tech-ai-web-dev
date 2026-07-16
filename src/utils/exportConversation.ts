/**
 * 会话导出：把前端消息列表转换为可下载/可复制的文本。
 *
 * 设计原则：
 * - 纯函数，无副作用（除 downloadText/copyText 显式触发浏览器行为），便于复用与测试。
 * - 对消息块类型做「尽力而为」的降级：能取文本的取文本，媒体块转为链接/占位，
 *   未知块跳过，保证导出永不抛错、不阻塞主流程。
 */

export type ExportFormat = "markdown" | "text";

/** 与 chat/main.vue 中的 ContentBlock 保持结构兼容（此处仅声明用到的字段） */
export interface ExportContentBlock {
  type: string;
  value?: string;
  markdown?: string;
  title?: string;
  caption?: string;
}

export interface ExportMessage {
  role: "user" | "ai";
  content: ExportContentBlock[];
  time?: string;
}

export interface ExportOptions {
  /** Agent / 助手名称，用于标题与 AI 角色显示 */
  agentName?: string;
  format: ExportFormat;
}

const roleLabel = (role: string, agentName?: string): string => {
  if (role === "user") return "我";
  return agentName?.trim() || "AI 助手";
};

/** 从单个消息块提取纯文本（用于纯文本导出） */
const blockToPlainText = (b: ExportContentBlock): string => {
  const v = (b.value ?? "").trim();
  switch (b.type) {
    case "text":
    case "markdown":
    case "think":
      return v;
    case "image":
      return v ? `[图片] ${v}` : "[图片]";
    case "video":
      return v ? `[视频] ${v}` : "[视频]";
    case "audio":
      return v ? `[音频] ${v}` : "[音频]";
    case "document":
      return b.title ? `[文档] ${b.title}` : "[文档]";
    case "chart":
      return "[图表]";
    case "tool_call":
      return v ? `[工具调用] ${v}` : "[工具调用]";
    default:
      return v;
  }
};

/** 从单个消息块提取 Markdown（用于 Markdown 导出） */
const blockToMarkdown = (b: ExportContentBlock): string => {
  const v = (b.value ?? "").trim();
  switch (b.type) {
    case "markdown":
    case "text":
      return v;
    case "think":
      return v ? `> 💭 ${v.replace(/\n/g, "\n> ")}` : "";
    case "image":
      return v ? `![${b.caption || "图片"}](${v})` : "";
    case "video":
      return v ? `🎬 [视频](${v})` : "";
    case "audio":
      return v ? `🔊 [音频](${v})` : "";
    case "document":
      return b.title ? `📄 **文档：${b.title}**` : "";
    case "chart":
      return "_[图表]_";
    case "tool_call":
      return v ? "```\n" + v + "\n```" : "";
    default:
      return v;
  }
};

const joinBlocks = (
  blocks: ExportContentBlock[],
  fn: (b: ExportContentBlock) => string
): string =>
  (blocks || [])
    .map(fn)
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n\n");

/** 把消息列表序列化为字符串（Markdown 或纯文本） */
export function serializeConversation(
  messages: ExportMessage[],
  options: ExportOptions
): string {
  const { agentName, format } = options;
  const isMd = format === "markdown";
  const now = new Date();
  const stamp = now.toLocaleString("zh-CN");

  const parts: string[] = [];
  if (isMd) {
    parts.push(`# ${agentName?.trim() || "AI"} 对话记录`);
    parts.push(`> 导出时间：${stamp}`);
    parts.push("---");
  } else {
    parts.push(`${agentName?.trim() || "AI"} 对话记录`);
    parts.push(`导出时间：${stamp}`);
    parts.push("========================================");
  }

  for (const m of messages || []) {
    const who = roleLabel(m.role, agentName);
    const body = isMd
      ? joinBlocks(m.content, blockToMarkdown)
      : joinBlocks(m.content, blockToPlainText);
    if (!body) continue;
    const timeSuffix = m.time ? `（${m.time}）` : "";
    if (isMd) {
      parts.push(`## ${who}${timeSuffix}\n\n${body}`);
    } else {
      parts.push(`【${who}】${timeSuffix}\n${body}`);
    }
  }

  return parts.join("\n\n") + "\n";
}

const sanitizeFileName = (name: string): string =>
  (name || "conversation").replace(/[\\/:*?"<>|]/g, "_").slice(0, 60);

/** 触发浏览器下载一段文本 */
export function downloadText(
  content: string,
  fileName: string,
  mime = "text/plain;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // 延迟释放，规避个别浏览器过早回收导致下载中断
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 导出并下载整段会话 */
export function exportConversationToFile(
  messages: ExportMessage[],
  options: ExportOptions
): void {
  const text = serializeConversation(messages, options);
  const date = new Date().toISOString().slice(0, 10);
  const base = sanitizeFileName(options.agentName || "对话");
  const ext = options.format === "markdown" ? "md" : "txt";
  const mime =
    options.format === "markdown"
      ? "text/markdown;charset=utf-8"
      : "text/plain;charset=utf-8";
  downloadText(text, `${base}_${date}.${ext}`, mime);
}

/** 复制会话到剪贴板；返回是否成功 */
export async function copyConversation(
  messages: ExportMessage[],
  options: ExportOptions
): Promise<boolean> {
  const text = serializeConversation(messages, options);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 回退到 execCommand */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
