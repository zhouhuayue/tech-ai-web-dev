/**
 * AgentServer 流式响应中的「非 text」业务帧：规划/闸口/记忆观测等。
 * 与 ILogger 无关，用于前端在对话中展示后端流水线进度。
 */

const PLANNING_TYPES = new Set([
  "plan_started",
  "plan_step_start",
  "plan_step_delta",
  "plan_step_done",
  "plan_step_failed",
  "plan_failed",
  "plan_summary",
  "multi_agent_started",
  "multi_agent_routing",
  "multi_agent_handoff_done",
  "multi_agent_summary",
]);

export function isPlanningOrPipelineDataType(type: string | undefined): boolean {
  if (!type) return false;
  return (
    PLANNING_TYPES.has(type) ||
    type === "plan_status" ||
    type === "pipeline_status" ||
    type === "agent_flow" ||
    type === "worker_output" ||
    type === "plan"
  );
}

function truncate(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, max) + "...";
}

/** 从单条 `data: { ... }` JSON 生成一条 markdown 列表项，供 UI 拼成「后端流水线」块。 */
export function formatAgentSseInsightLine(eventData: Record<string, unknown>): string | null {
  const type = eventData.Type as string | undefined;
  if (!type) return null;

  if (type === "plan_status" || type === "pipeline_status") {
    const body =
      typeof eventData.Content === "string" ? eventData.Content.trim() : "";
    const phase =
      (eventData.PlanPhase as string) ||
      (eventData.PipelineGatePhase as string) ||
      "";
    const gate = eventData.PipelineDecisionAction
      ? ` decision=${String(eventData.PipelineDecisionAction)}`
      : "";
    const idx =
      eventData.PlanIndex != null && eventData.PlanTotal != null
        ? ` (${String(eventData.PlanIndex)}/${String(eventData.PlanTotal)})`
        : "";
    return `- **${type}**${phase ? ` *${phase}*` : ""}${idx}${gate}: ${truncate(body, 400)}`;
  }

  if (!PLANNING_TYPES.has(type)) return null;

  let payload: Record<string, unknown> | null = null;
  const raw = typeof eventData.Content === "string" ? eventData.Content.trim() : "";
  if (raw.startsWith("{")) {
    try {
      payload = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      payload = null;
    }
  }

  const idx =
    eventData.PlanIndex != null && eventData.PlanTotal != null
      ? `${String(eventData.PlanIndex)}/${String(eventData.PlanTotal)}`
      : payload &&
          typeof payload.Index === "number" &&
          typeof payload.Total === "number"
        ? `${payload.Index}/${payload.Total}`
        : "";

  const stepId = (payload?.StepId as string) || (eventData.PlanStepId as string) || "";
  const title = (payload?.Title as string) || "";
  const status = payload?.Status != null ? String(payload.Status) : "";

  const parts: string[] = [`\`${type}\``];
  if (idx) parts.push(`(${idx})`);
  if (stepId) parts.push(`step=\`${truncate(stepId, 64)}\``);
  if (title) parts.push(truncate(title, 120));
  if (status) parts.push(`status=${status}`);

  const err = payload?.Error != null ? String(payload.Error) : "";
  if (err) parts.push(`err=${truncate(err, 200)}`);

  const out = payload?.Output != null ? String(payload.Output) : "";
  if (out) parts.push(`out=${truncate(out, 220)}`);

  if (type === "plan_summary" && payload?.FinalSummary) {
    parts.push(`summary=${truncate(String(payload.FinalSummary), 260)}`);
  }

  return `- ${parts.join(" ")}`;
}

const MEMORY_PREFIXES = [
  "memory_compaction:",
  "memory_degraded:",
  "memory_citation:",
  "memory_artifact:",
] as const;

export function tryParseMemoryObservabilityLine(line: string): {
  kind: string;
  lineMd: string;
} | null {
  const trimmed = line.trim();
  for (const p of MEMORY_PREFIXES) {
    if (!trimmed.startsWith(p)) continue;
    const kind = p.slice(0, -1);
    const jsonStr = trimmed.slice(p.length).trim();
    let summary = jsonStr;
    try {
      const o = JSON.parse(jsonStr) as Record<string, unknown>;
      if (kind === "memory_compaction") {
        summary = `reason=${String(o.reason ?? "?")} dropped=${String(o.droppedTurns ?? "?")} retainedMsg=${String(o.retainedMessages ?? "?")}`;
        if (o.notice) summary += ` — ${truncate(String(o.notice), 200)}`;
      } else if (kind === "memory_degraded") {
        summary = Array.isArray(o.reasons) ? o.reasons.join(", ") : jsonStr.slice(0, 200);
      } else if (kind === "memory_citation") {
        const n = Array.isArray(o.citations) ? o.citations.length : 0;
        summary = `${n} citation(s) trace=${String(o.traceId ?? "")}`;
      } else if (kind === "memory_artifact") {
        const n = Array.isArray(o.artifacts) ? o.artifacts.length : 0;
        summary = `${n} artifact(s) trace=${String(o.traceId ?? "")}`;
      }
    } catch {
      summary = truncate(jsonStr, 240);
    }
    return {
      kind,
      lineMd: `- **${kind}**: ${truncate(summary, 380)}`,
    };
  }
  return null;
}

/** 可从任意 DataFlowDTO 帧上抓取 Run 级 trace，用于下一跳请求附带 `workflowRunId`。 */
export function readPlanTraceId(eventData: Record<string, unknown>): string | undefined {
  const w = eventData.WorkflowRunId ?? eventData.workflowRunId;
  if (typeof w === "string" && w.length > 0) return w;
  const id = eventData.PlanTraceId ?? eventData.planTraceId;
  return typeof id === "string" && id.length > 0 ? id : undefined;
}
