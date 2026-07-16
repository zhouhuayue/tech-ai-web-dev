/**
 * 富呈现约定（初版扩展）：
 *
 * 1) SSE：后端可在任意 text 帧附带 PresentationKind / MediaUrl / MediaCaption（见 DataFlowDTO）。
 * 2) Markdown：模型可在答复中嵌入围栏块（流结束后解析）：
 *
 * ```present-json
 * {"kind":"video","src":"https://example.com/a.mp4","poster":"","caption":"可选说明"}
 * ```
 *
 * kind：markdown | image | video | audio | embed（iframe，仅限 http/https）。
 */

export type RichPresentationKind =
  | "markdown"
  | "plain"
  | "image"
  | "video"
  | "audio"
  | "embed";

export interface ParsedPresentFence {
  kind: Exclude<RichPresentationKind, "plain"> | "markdown";
  src?: string;
  caption?: string;
  poster?: string;
  /** embed 场景下的正文 HTML（慎用；默认仅用 src 作为 iframe URL） */
  html?: string;
  /** kind=markdown 时的正文 */
  body?: string;
}

/** 从 SSE JSON 读取 PresentationKind（兼容 Pascal/camel）。 */
export function readSsePresentationKind(
  evt: Record<string, unknown>
): RichPresentationKind | "" {
  const raw =
    evt.PresentationKind ?? evt.presentationKind ?? evt.Presentation ?? "";
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (
    s === "markdown" ||
    s === "plain" ||
    s === "image" ||
    s === "video" ||
    s === "audio" ||
    s === "embed"
  )
    return s as RichPresentationKind;
  return "";
}

export function readSseMediaUrl(evt: Record<string, unknown>): string {
  const u =
    evt.MediaUrl ??
    evt.mediaUrl ??
    evt.Url ??
    evt.url ??
    evt.Src ??
    evt.src ??
    "";
  return typeof u === "string" ? u.trim() : "";
}

export function readSseMediaCaption(evt: Record<string, unknown>): string {
  const c =
    evt.MediaCaption ??
    evt.mediaCaption ??
    evt.Caption ??
    evt.caption ??
    "";
  return typeof c === "string" ? c.trim() : "";
}

const PRESENT_FENCE_RE =
  /```present-json\s*\r?\n([\s\S]*?)```/gi;

function parsePresentPayload(raw: string): ParsedPresentFence | null {
  const t = raw.trim();
  if (!t) return null;
  try {
    const o = JSON.parse(t) as Record<string, unknown>;
    const kindRaw = String(o.kind ?? o.Kind ?? "markdown").toLowerCase();
    if (
      kindRaw !== "markdown" &&
      kindRaw !== "image" &&
      kindRaw !== "video" &&
      kindRaw !== "audio" &&
      kindRaw !== "embed"
    )
      return null;
    const src = String(o.src ?? o.Src ?? o.url ?? o.Url ?? "").trim();
    const caption = String(o.caption ?? o.Caption ?? "").trim();
    const poster = String(o.poster ?? o.Poster ?? "").trim();
    const body = String(o.body ?? o.Body ?? o.text ?? o.Text ?? "").trim();
    const html = String(o.html ?? o.Html ?? "").trim();
    return {
      kind: kindRaw as ParsedPresentFence["kind"],
      src: src || undefined,
      caption: caption || undefined,
      poster: poster || undefined,
      html: html || undefined,
      body: body || undefined,
    };
  } catch {
    return null;
  }
}

export type MarkdownOrPresentPiece =
  | { kind: "markdown"; text: string }
  | { kind: "image"; src: string; caption?: string }
  | { kind: "video"; src: string; caption?: string; poster?: string }
  | { kind: "audio"; src: string; caption?: string }
  | { kind: "embed"; src: string; caption?: string };

/** 仅拆分<strong>完整</strong>的 present-json 围栏；未完成围栏保留在首尾 markdown 段中。 */
export function splitMarkdownByPresentFences(raw: string): MarkdownOrPresentPiece[] {
  const out: MarkdownOrPresentPiece[] = [];
  if (!raw) return out;

  let last = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(PRESENT_FENCE_RE.source, PRESENT_FENCE_RE.flags);
  while ((m = re.exec(raw)) !== null) {
    const before = raw.slice(last, m.index);
    if (before.trim()) out.push({ kind: "markdown", text: before });

    const parsed = parsePresentPayload(m[1]);
    if (!parsed) {
      out.push({ kind: "markdown", text: m[0] });
    } else if (parsed.kind === "markdown") {
      const inner = parsed.body ?? "";
      if (inner.trim()) out.push({ kind: "markdown", text: inner });
    } else {
      const src = parsed.src ?? "";
      if (!src) {
        out.push({ kind: "markdown", text: m[0] });
      } else if (parsed.kind === "image") {
        out.push({
          kind: "image",
          src,
          caption: parsed.caption,
        });
      } else if (parsed.kind === "video") {
        out.push({
          kind: "video",
          src,
          caption: parsed.caption,
          poster: parsed.poster,
        });
      } else if (parsed.kind === "audio") {
        out.push({
          kind: "audio",
          src,
          caption: parsed.caption,
        });
      } else if (parsed.kind === "embed") {
        out.push({
          kind: "embed",
          src,
          caption: parsed.caption,
        });
      }
    }
    last = re.lastIndex;
  }

  const tail = raw.slice(last);
  if (tail.trim()) out.push({ kind: "markdown", text: tail });

  return out.length > 0 ? out : [{ kind: "markdown", text: raw }];
}

/** 供系统提示复制：简述围栏用法（不写文档文件，仅导出字符串）。 */
export const MODEL_PRESENT_JSON_SNIPPET =
  "你可以在答复中与 Markdown 混用下列围栏声明呈现类型（流结束后由前端拆分）：\n\n" +
  "```present-json\n" +
  '{"kind":"video","src":"https://...","caption":"可选说明"}\n' +
  "```\n\n" +
  "kind 取值：markdown | image | video | audio | embed（embed 的 src 为 iframe 页面地址，限 http/https）。";
