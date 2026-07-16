/**
 * 从普通 Markdown 正文<strong>推断</strong>交互选项（无需模型输出 interaction-json）：
 * - GFM 任务列表：`- [ ] 文案` / `* [ ] 文案`
 * - Unicode：行首 `□` / `☐` + 文案
 * - <strong>选择题</strong>：题干后以连续 `A.` / `B、` / `C)` 等形式列选项（字母选项），用于页面单选卡片
 *
 * 连续若干选项会被收成一块卡片；中间的空白行保留在块内扫描中跳过；
 * 「其他需求」类行触发 allowOther，不作为固定选项。
 */

import type { InteractionCardSpec } from "./interactionFence";

export type MarkdownOrInteractionInferPiece =
  | { kind: "markdown"; text: string }
  | { kind: "interaction"; spec: InteractionCardSpec };

/** `- [ ]` / `- [x]` */
const TASK_ITEM_RE =
  /^\s*[-*]\s+\[\s*([ xX])\s*\]\s*(.+)$/;
/** `□ xxx` */
const UNICODE_BOX_RE = /^\s*[☐□]\s*(.+)$/;

type ParsedLine =
  | { kind: "task"; label: string }
  | { kind: "box"; label: string };

function parseCheckboxLine(line: string): ParsedLine | null {
  const m1 = line.match(TASK_ITEM_RE);
  if (m1) return { kind: "task", label: m1[2].trim() };
  const m2 = line.match(UNICODE_BOX_RE);
  if (m2) return { kind: "box", label: m2[1].trim() };
  return null;
}

function isOtherCueLine(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  if (/^(其他|其它)\s*([需求：:]|[—\-_])\s*$/.test(t)) return true;
  if (/^(其他|其它)\s*需求\s*[:：]?\s*[_…\.]+$/.test(t)) return true;
  if (/^\s*[☐□]\s*(其他|其它)/.test(line)) return true;
  if (/^\s*[-*]\s+\[\s*([ xX])\s*\]\s*(其他|其它)/.test(line)) return true;
  return false;
}

/**
 * 从整段 Markdown 中提取<strong>第一段</strong>满足条件的清单；找不到返回 null。
 */
export function extractOneInferredInteractionBlock(full: string): {
  before: string;
  spec: InteractionCardSpec;
  after: string;
} | null {
  const lines = full.split(/\r?\n/);

  for (let start = 0; start < lines.length; start++) {
    const firstParsed = parseCheckboxLine(lines[start]);
    if (!firstParsed) continue;
    if (isOtherCueLine(lines[start])) continue;

    let mode: "task" | "box" = firstParsed.kind;
    const options: { id: string; label: string }[] = [];
    let allowOther = false;
    let j = start;

    while (j < lines.length) {
      const L = lines[j];
      const trimmed = L.trim();
      if (!trimmed) {
        j++;
        continue;
      }

      if (isOtherCueLine(L)) {
        allowOther = true;
        j++;
        continue;
      }

      const p = parseCheckboxLine(L);
      if (!p) break;
      if (p.kind !== mode) break;

      const lab = p.label.trim();
      if (!lab || /^_{3,}$/.test(lab)) {
        j++;
        continue;
      }
      if (/^(其他|其它)/.test(lab)) {
        allowOther = true;
        j++;
        continue;
      }

      options.push({
        id: `infer_${options.length}`,
        label: lab,
      });
      j++;
    }

    if (options.length < 2) continue;

    const before = lines.slice(0, start).join("\n").trimEnd();
    const after = lines.slice(j).join("\n").trimStart();

    const multiSelect = true;

    const spec: InteractionCardSpec = {
      multiSelect,
      submitLabel: "确认选择",
      options,
      allowOther,
      otherPlaceholder: "其他需求说明…",
      otherLabel: "其他需求",
    };

    return { before, spec, after };
  }

  return null;
}

/**
 * 反复抽取清单块，直到无法再推断；剩余文本作为 markdown 段。
 */
export function splitMarkdownByInferredChecklists(
  raw: string
): MarkdownOrInteractionInferPiece[] {
  const out: MarkdownOrInteractionInferPiece[] = [];
  let remaining = raw;

  while (remaining.trim()) {
    const hit = extractOneInferredInteractionBlock(remaining);
    if (!hit) {
      out.push({ kind: "markdown", text: remaining });
      break;
    }

    if (hit.before.trim()) {
      out.push({ kind: "markdown", text: hit.before });
    }
    out.push({ kind: "interaction", spec: hit.spec });

    remaining = hit.after;
    if (!remaining.trim()) break;
  }

  return out.length > 0 ? out : [{ kind: "markdown", text: raw }];
}

/** 选择题：`A. xxx`、`B、`、`C．`、`D)`（单行首字母，减少与普通有序列表冲突）。 */
const MCQ_OPTION_LINE_RE =
  /^\s*([A-Za-z])[\.\、．\)]\s*(.+)$/;

function parseMcqOptionLine(line: string): { letter: string; text: string } | null {
  const trimmed = line.trim();
  const m = trimmed.match(MCQ_OPTION_LINE_RE);
  if (!m) return null;
  const text = m[2].trim();
  if (!text) return null;
  return { letter: m[1], text };
}

function introLooksLikeMcqQuestion(introTrimmed: string): boolean {
  if (!introTrimmed) return false;
  return (
    introTrimmed.includes("？") ||
    introTrimmed.includes("?") ||
    /题目|选择题|单项|多项|请选择|下列|^#\s*\*\*/.test(introTrimmed)
  );
}

/**
 * 提取第一段「题干 + A/B/C…选项」结构的选择题并转成交互卡片规格。
 */
export function extractOneMcqInteractionBlock(full: string): {
  before: string;
  spec: InteractionCardSpec;
  after: string;
} | null {
  const lines = full.split(/\r?\n/);

  for (let optStart = 0; optStart < lines.length; optStart++) {
    const first = parseMcqOptionLine(lines[optStart]);
    if (!first) continue;

    const options: { id: string; label: string }[] = [];
    let j = optStart;
    while (j < lines.length) {
      const L = lines[j];
      const trimmed = L.trim();
      if (!trimmed) {
        j++;
        continue;
      }
      const p = parseMcqOptionLine(L);
      if (!p) break;
      const letter = p.letter.toUpperCase();
      options.push({
        id: `mcq_${letter.toLowerCase()}`,
        label: `${letter}. ${p.text}`,
      });
      j++;
    }

    if (options.length < 2) continue;

    const before = lines.slice(0, optStart).join("\n").trimEnd();
    const introTrimmed = before.trim();
    if (!introLooksLikeMcqQuestion(introTrimmed)) continue;

    const after = lines.slice(j).join("\n").trimStart();

    const spec: InteractionCardSpec = {
      multiSelect: false,
      submitLabel: "提交答案",
      options,
      intro: introTrimmed || undefined,
    };

    return { before, spec, after };
  }

  return null;
}

/**
 * 反复抽取选择题块；剩余文本作为 markdown 段。
 */
export function splitMarkdownByInferredMcq(raw: string): MarkdownOrInteractionInferPiece[] {
  const out: MarkdownOrInteractionInferPiece[] = [];
  let remaining = raw;

  while (remaining.trim()) {
    const hit = extractOneMcqInteractionBlock(remaining);
    if (!hit) {
      out.push({ kind: "markdown", text: remaining });
      break;
    }

    if (hit.before.trim()) {
      out.push({ kind: "markdown", text: hit.before });
    }
    out.push({ kind: "interaction", spec: hit.spec });

    remaining = hit.after;
    if (!remaining.trim()) break;
  }

  return out.length > 0 ? out : [{ kind: "markdown", text: raw }];
}

/**
 * 先推断勾选清单，再对剩余 markdown 推断选择题（无需模型输出围栏）。
 */
export function splitMarkdownByInferredChecklistsAndMcq(
  raw: string
): MarkdownOrInteractionInferPiece[] {
  const checklistPieces = splitMarkdownByInferredChecklists(raw);
  const out: MarkdownOrInteractionInferPiece[] = [];
  for (const p of checklistPieces) {
    if (p.kind === "interaction") {
      out.push(p);
      continue;
    }
    out.push(...splitMarkdownByInferredMcq(p.text));
  }
  return out;
}

