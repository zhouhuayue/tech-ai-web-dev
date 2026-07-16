/**
 * 交互选项卡片（与 Markdown 混排）：
 *
 * ```interaction-json
 * { "intro": "…", "multiSelect": false, "options": [ { "id": "a", "label": "…" } ], … }
 * ```
 *
 * 流结束后由前端解析并渲染；用户提交后文本填入输入框。
 */

export interface InteractionOption {
  id: string;
  label: string;
}

export interface InteractionCardSpec {
  version?: number;
  /** 卡片顶部说明，支持 Markdown */
  intro?: string;
  /** false（默认）：单选；true：多选 */
  multiSelect?: boolean;
  /** 提交按钮文案 */
  submitLabel?: string;
  options: InteractionOption[];
  /** 是否展示「其他」补充输入 */
  allowOther?: boolean;
  /** 「其他」输入框占位符 */
  otherPlaceholder?: string;
  /** 「其他」前置标签 */
  otherLabel?: string;
}

/** 后端 SSE 字段 InteractionPrompt（Pascal/camel）→ InteractionCardSpec */
export function mapBackendInteractionPromptToSpec(
  evt: Record<string, unknown>
): InteractionCardSpec | null {
  const raw = evt.InteractionPrompt ?? evt.interactionPrompt;
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const optsIn = o.Options ?? o.options;
  if (!Array.isArray(optsIn) || optsIn.length < 2) return null;
  const options: InteractionOption[] = [];
  for (let i = 0; i < optsIn.length; i++) {
    const row = optsIn[i];
    if (!row || typeof row !== "object") return null;
    const r = row as Record<string, unknown>;
    const id = String(r.Id ?? r.id ?? `opt_${i}`).trim();
    const label = String(r.Label ?? r.label ?? "").trim();
    if (!label) return null;
    options.push({ id: id || `opt_${i}`, label });
  }

  const intro = String(o.Intro ?? o.intro ?? "").trim();
  const submitLabel = String(o.SubmitLabel ?? o.submitLabel ?? "").trim();
  const otherPlaceholder = String(
    o.OtherPlaceholder ?? o.otherPlaceholder ?? ""
  ).trim();
  const otherLabel = String(o.OtherLabel ?? o.otherLabel ?? "").trim();
  const multiSelect = Boolean(o.MultiSelect ?? o.multiSelect ?? true);
  const allowOther = Boolean(o.AllowOther ?? o.allowOther ?? false);

  return {
    intro: intro || undefined,
    multiSelect,
    submitLabel: submitLabel || undefined,
    options,
    allowOther,
    otherPlaceholder: otherPlaceholder || undefined,
    otherLabel: otherLabel || undefined,
  };
}

export type MarkdownOrInteractionPiece =
  | { kind: "markdown"; text: string }
  | { kind: "interaction"; spec: InteractionCardSpec };

const INTERACTION_FENCE_RE =
  /```interaction-json\s*\r?\n([\s\S]*?)```/gi;

function normalizeOptions(raw: unknown): InteractionOption[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: InteractionOption[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") return null;
    const o = row as Record<string, unknown>;
    const id = String(o.id ?? o.Id ?? "").trim();
    const label = String(o.label ?? o.Label ?? "").trim();
    if (!id || !label) return null;
    out.push({ id, label });
  }
  return out;
}

export function parseInteractionPayload(raw: string): InteractionCardSpec | null {
  const t = raw.trim();
  if (!t) return null;
  try {
    const o = JSON.parse(t) as Record<string, unknown>;
    const options = normalizeOptions(o.options ?? o.Options);
    if (!options) return null;

    const intro =
      typeof o.intro === "string"
        ? o.intro
        : typeof o.Intro === "string"
          ? o.Intro
          : "";

    const submitLabel =
      typeof o.submitLabel === "string"
        ? o.submitLabel.trim()
        : typeof o.SubmitLabel === "string"
          ? String(o.SubmitLabel).trim()
          : "";

    const otherPlaceholder =
      typeof o.otherPlaceholder === "string"
        ? o.otherPlaceholder
        : typeof o.OtherPlaceholder === "string"
          ? String(o.OtherPlaceholder)
          : "";

    const otherLabel =
      typeof o.otherLabel === "string"
        ? o.otherLabel.trim()
        : typeof o.OtherLabel === "string"
          ? String(o.OtherLabel).trim()
          : "";

    const multiSelect = Boolean(o.multiSelect ?? o.MultiSelect ?? false);
    const allowOther = Boolean(o.allowOther ?? o.AllowOther ?? false);

    return {
      version:
        typeof o.version === "number"
          ? o.version
          : typeof o.Version === "number"
            ? (o.Version as number)
            : undefined,
      intro: intro.trim() || undefined,
      multiSelect,
      submitLabel: submitLabel || undefined,
      options,
      allowOther,
      otherPlaceholder: otherPlaceholder || undefined,
      otherLabel: otherLabel || undefined,
    };
  } catch {
    return null;
  }
}

/** 仅拆分<strong>完整</strong>的 interaction-json 围栏；不完整则保留在 markdown 段内。 */
export function splitMarkdownByInteractionFences(
  raw: string
): MarkdownOrInteractionPiece[] {
  const out: MarkdownOrInteractionPiece[] = [];
  if (!raw) return out;

  let last = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(INTERACTION_FENCE_RE.source, INTERACTION_FENCE_RE.flags);
  while ((m = re.exec(raw)) !== null) {
    const before = raw.slice(last, m.index);
    if (before.trim()) out.push({ kind: "markdown", text: before });

    const parsed = parseInteractionPayload(m[1]);
    if (!parsed) {
      out.push({ kind: "markdown", text: m[0] });
    } else {
      out.push({ kind: "interaction", spec: parsed });
    }
    last = re.lastIndex;
  }

  const tail = raw.slice(last);
  if (tail.trim()) out.push({ kind: "markdown", text: tail });

  return out.length > 0 ? out : [{ kind: "markdown", text: raw }];
}

/** 供系统提示复制（可选）：模型若能输出围栏可直接解析；多数场景无需使用——前端会从 `- [ ]` / `□` 清单自动推断交互卡片，或使用快捷 chips / URL 参数。 */
export const MODEL_INTERACTION_JSON_SNIPPET =
  "你可以在答复中与 Markdown 混用下列围栏生成交互选项卡片（用户点选后会把摘要填入下方输入框）：\n\n" +
  "```interaction-json\n" +
  JSON.stringify(
    {
      intro:
        "需要我帮您生成什么？请告诉我您的具体需求：（intro 支持 **Markdown**）",
      multiSelect: true,
      submitLabel: "提交我的选择",
      options: [
        { id: "ppt_md", label: "生成完整的PPT内容（Markdown格式）" },
        { id: "ppt_file", label: "生成可下载的PPT文件内容" },
        { id: "upload", label: "处理您已上传的文件" },
      ],
      allowOther: true,
      otherPlaceholder: "其他需求说明…",
      otherLabel: "其他需求",
    },
    null,
    2
  ) +
  "\n```\n\n" +
  "字段说明：options 必填；multiSelect 默认 false（单选）；allowOther 为 true 时出现补充输入框。";
