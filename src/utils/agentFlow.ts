/**
 * Agent 任务引擎 agent_flow/v1 帧：驱动计划面板状态与时间线。
 */

export interface PlanItem {
  id: number;
  step: string;
  status: string;
  attempt?: number;
  lastError?: string;
  dependsOn?: number[];
  durationMs?: number;
  startedAt?: string;
  kind?: string;
}

export interface PlanTimelineEntry {
  ts: string;
  phase: string;
  event: string;
  summary: string;
  stepId?: number;
  ok?: boolean;
  from?: string;
  to?: string;
  attempt?: number;
  reason?: string;
  durationMs?: number;
  wave?: number;
  parallel?: number;
}

/** 工人旁路输出（Cursor 式：在任务下观看另一个工作模型） */
export interface WorkerTraceLine {
  kind: string;
  text: string;
  ts?: string;
}

export interface WorkerTrace {
  workerKey: string;
  stepId?: number;
  attempt: number;
  status: "running" | "done" | "failed";
  taskPreview?: string;
  lines: WorkerTraceLine[];
  /** 流式拼起来的正文 */
  text: string;
  expanded?: boolean;
}

export interface PlanPanelState {
  planItems: PlanItem[];
  planVersion: number;
  runStatus?: string;
  awaitingUser?: boolean;
  timeline: PlanTimelineEntry[];
}

const MAX_TIMELINE = 40;
const MAX_WORKER_LINES = 80;
const MAX_WORKER_TEXT = 8000;

function asObj(payload: unknown): Record<string, unknown> | null {
  if (payload == null) return null;
  if (typeof payload === "object" && !Array.isArray(payload)) {
    return payload as Record<string, unknown>;
  }
  if (typeof payload === "string") {
    try {
      const p = JSON.parse(payload);
      return p && typeof p === "object" ? (p as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return null;
}

/** 从 type=plan 快照解析面板状态（含 run_status / last_error）。 */
export function parsePlanSnapshot(payload: unknown): PlanPanelState | null {
  const p = asObj(payload);
  if (!p) return null;
  const rawItems = (p.items ?? p.Items ?? []) as unknown[];
  if (!Array.isArray(rawItems)) return null;
  const planItems: PlanItem[] = rawItems
    .map((it: any, i: number) => ({
      id: Number(it?.id ?? it?.Id ?? i + 1),
      step: String(it?.step ?? it?.Step ?? "").trim(),
      status: String(it?.status ?? it?.Status ?? "pending").toLowerCase(),
      attempt: Number(it?.attempt ?? it?.Attempt ?? 0) || undefined,
      lastError:
        it?.last_error != null || it?.LastError != null
          ? String(it.last_error ?? it.LastError)
          : undefined,
      dependsOn: Array.isArray(it?.depends_on ?? it?.DependsOn)
        ? (it.depends_on ?? it.DependsOn).map(Number)
        : undefined,
      durationMs:
        it?.duration_ms != null || it?.DurationMs != null
          ? Number(it.duration_ms ?? it.DurationMs)
          : undefined,
      startedAt:
        it?.started_at != null || it?.StartedAt != null
          ? String(it.started_at ?? it.StartedAt)
          : undefined,
      kind:
        it?.kind != null || it?.Kind != null || it?.step_kind != null
          ? String(it.kind ?? it.Kind ?? it.step_kind).toLowerCase()
          : undefined,
    }))
    .filter((it) => it.step);
  if (planItems.length === 0) return null;
  return {
    planItems,
    planVersion: Number(p.version ?? p.Version ?? 0),
    runStatus: String(p.run_status ?? p.RunStatus ?? "").toLowerCase() || undefined,
    awaitingUser: Boolean(p.awaiting_user ?? p.AwaitingUser ?? false),
    timeline: [],
  };
}

function parseFlowMetrics(
  flow: Record<string, unknown>
): { parallel?: number; stepIds?: number[] } {
  let raw = flow.metrics;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  const m = asObj(raw);
  if (!m) return {};
  const parallel =
    m.parallel != null && Number.isFinite(Number(m.parallel))
      ? Number(m.parallel)
      : undefined;
  const stepIds = Array.isArray(m.stepIds)
    ? m.stepIds.map((id) => Number(id)).filter((id) => id > 0)
    : undefined;
  return { parallel, stepIds };
}

function timelineLine(flow: Record<string, unknown>): PlanTimelineEntry | null {
  const event = String(flow.event ?? "");
  if (!event) return null;
  const wave = flow.wave != null ? Number(flow.wave) : undefined;
  const { parallel } = parseFlowMetrics(flow);
  const rawSummary =
    String(flow.summary ?? "").trim() ||
    (flow.from && flow.to
      ? `#${flow.stepId ?? "?"} ${flow.from}→${flow.to}`
      : event);

  let summary = rawSummary;
  if (
    (event === "wave.started" || event === "wave.finished") &&
    wave != null &&
    Number.isFinite(wave)
  ) {
    if (parallel != null && parallel > 1) {
      summary = `第 ${wave} 波 · 并行 ${parallel} 步`;
    } else {
      summary = `第 ${wave} 波 · ${parallel === 1 ? "1 步" : "派工"}`;
    }
  }

  return {
    ts: String(flow.ts ?? new Date().toISOString()),
    phase: String(flow.phase ?? ""),
    event,
    summary,
    stepId: flow.stepId != null ? Number(flow.stepId) : undefined,
    ok: typeof flow.ok === "boolean" ? flow.ok : undefined,
    from: flow.from != null ? String(flow.from) : undefined,
    to: flow.to != null ? String(flow.to) : undefined,
    attempt: flow.attempt != null ? Number(flow.attempt) : undefined,
    reason:
      flow.reason != null
        ? String(flow.reason)
        : summary !== rawSummary
          ? rawSummary
          : undefined,
    durationMs: flow.durationMs != null ? Number(flow.durationMs) : undefined,
    wave,
    parallel,
  };
}

export function formatDurationMs(ms?: number): string | null {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return null;
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const min = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${min}m${rem}s`;
}

export type AgentFlowApplyTarget = {
  planItems?: PlanItem[];
  planVersion?: number;
  planRunStatus?: string;
  planAwaitingUser?: boolean;
  planTimeline?: PlanTimelineEntry[];
  planWorkers?: WorkerTrace[];
};

/**
 * 将 agent_flow 帧合并进计划块：step.transition 改状态；drain/wave 写入时间线。
 * 返回是否产生了可见更新。
 */
export function applyAgentFlowEvent(
  target: AgentFlowApplyTarget,
  payload: unknown
): boolean {
  const flow = asObj(payload);
  if (!flow) return false;
  const schema = String(flow.schema ?? "");
  if (schema && schema !== "agent_flow/v1") return false;

  let changed = false;
  const event = String(flow.event ?? "");

  if (
    (event === "step.transition" || event === "step.transition_rejected") &&
    flow.stepId != null &&
    target.planItems
  ) {
    const id = Number(flow.stepId);
    const item = target.planItems.find((i) => i.id === id);
    if (item && event === "step.transition" && flow.to) {
      const to = String(flow.to).toLowerCase();
      if (item.status !== to) {
        item.status = to;
        changed = true;
      }
      if (flow.attempt != null) item.attempt = Number(flow.attempt);
      if (flow.durationMs != null) item.durationMs = Number(flow.durationMs);
      if (flow.reason && to === "failed") item.lastError = String(flow.reason);
    }
  }

  if (event === "plan.restored" && target.planItems) {
    changed = true;
  }

  if (flow.runStatus) {
    const rs = String(flow.runStatus).toLowerCase();
    if (target.planRunStatus !== rs) {
      target.planRunStatus = rs;
      changed = true;
    }
  }

  if (event === "awaiting_user" || event === "await_user") {
    if (!target.planAwaitingUser) {
      target.planAwaitingUser = true;
      changed = true;
    }
  }
  if (event === "drain.paused") {
    target.planRunStatus = "paused";
    changed = true;
  }
  if (event === "drain.resumed") {
    target.planRunStatus = "running";
    target.planAwaitingUser = false;
    changed = true;
  }
  if (event === "drain.cancelled" || event === "drain.completed") {
    if (target.planAwaitingUser) {
      target.planAwaitingUser = false;
      changed = true;
    }
  }

  const line = timelineLine(flow);
  if (line) {
    if (!target.planTimeline) target.planTimeline = [];
    target.planTimeline.push(line);
    if (target.planTimeline.length > MAX_TIMELINE) {
      target.planTimeline.splice(0, target.planTimeline.length - MAX_TIMELINE);
    }
    changed = true;
  }

  return changed;
}

/**
 * 合并 worker_output 帧到计划块的 planWorkers（按 workerKey 聚合流式正文）。
 */
export function applyWorkerOutput(
  target: AgentFlowApplyTarget,
  payload: unknown
): boolean {
  const p = asObj(payload);
  if (!p) return false;
  const schema = String(p.schema ?? "");
  if (schema && schema !== "worker_output/v1") return false;

  const workerKey = String(p.workerKey ?? "").trim();
  if (!workerKey) return false;

  if (!target.planWorkers) target.planWorkers = [];
  let w = target.planWorkers.find((x) => x.workerKey === workerKey);
  if (!w) {
    w = {
      workerKey,
      stepId: p.stepId != null ? Number(p.stepId) : undefined,
      attempt: Number(p.attempt ?? 1) || 1,
      status: "running",
      lines: [],
      text: "",
      expanded: true,
    };
    target.planWorkers.push(w);
  }

  const phase = String(p.phase ?? "");
  const kind = String(p.kind ?? "text");
  const text = p.text != null ? String(p.text) : "";

  if (p.stepId != null) w.stepId = Number(p.stepId);
  if (p.attempt != null) w.attempt = Number(p.attempt);

  if (phase === "start") {
    w.status = "running";
    w.taskPreview = text || w.taskPreview;
    w.expanded = true;
    if (text) {
      w.lines.push({ kind: "status", text: `开始：${text}`, ts: String(p.ts ?? "") });
    }
  } else if (phase === "end") {
    w.status = p.ok === false ? "failed" : "done";
    if (text && kind === "status") {
      w.lines.push({
        kind: "status",
        text: w.status === "failed" ? text : `交工：${text}`,
        ts: String(p.ts ?? ""),
      });
    }
  } else if (phase === "delta" && text) {
    if (kind === "text") {
      w.text = (w.text + text).slice(-MAX_WORKER_TEXT);
    } else {
      w.lines.push({ kind, text, ts: String(p.ts ?? "") });
      if (w.lines.length > MAX_WORKER_LINES) {
        w.lines.splice(0, w.lines.length - MAX_WORKER_LINES);
      }
    }
  }

  return true;
}

export function workersForStep(
  workers: WorkerTrace[] | undefined,
  stepId: number
): WorkerTrace[] {
  if (!workers?.length) return [];
  return workers.filter((w) => w.stepId === stepId);
}

export function planDoneCount(items: PlanItem[] | undefined): number {
  if (!items?.length) return 0;
  return items.filter(
    (i) => i.status === "completed" || i.status === "skipped"
  ).length;
}

export function planStatusLabel(status: string): string {
  switch (status) {
    case "completed":
      return "已完成";
    case "in_progress":
      return "进行中";
    case "queued":
      return "排队";
    case "verifying":
      return "验收中";
    case "failed":
      return "失败";
    case "cancelled":
    case "canceled":
      return "已取消";
    case "skipped":
      return "跳过";
    case "pending":
    default:
      return "待办";
  }
}

export function planKindLabel(kind?: string): string | null {
  switch ((kind || "").toLowerCase()) {
    case "research":
      return "调研";
    case "generate":
      return "生成";
    case "review":
      return "验收";
    case "integrate":
      return "整合";
    case "work":
      return "执行";
    default:
      return null;
  }
}

export function runStatusBadge(
  runStatus?: string,
  awaitingUser?: boolean
): string | null {
  if (awaitingUser) return "等待回答";
  switch ((runStatus || "").toLowerCase()) {
    case "running":
      return "执行中";
    case "paused":
      return "已暂停";
    case "awaiting_user":
      return "等待回答";
    case "completed":
      return "已完成";
    case "failed":
      return "失败";
    case "cancelled":
    case "canceled":
      return "已取消";
    default:
      return null;
  }
}
