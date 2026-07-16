import { message } from "ant-design-vue";

/**
 * AgentServer SSE：帧为 DataFlowDTO，Type = knowledge_update_proposed，
 * Content 为 JSON 字符串：{ proposalId, status }
 */
export function notifyKnowledgeProposalSse(payload: unknown): void {
  if (payload == null || payload === "") {
    message.info({
      content:
        "模型已提议将内容写入 curated 知识库，需在管理端确认后才会入库。",
      duration: 8,
    });
    return;
  }
  try {
    const raw =
      typeof payload === "string" ? payload.trim() : String(payload ?? "");
    if (!raw) {
      message.info({
        content:
          "模型已提议将内容写入 curated 知识库，需在管理端确认后才会入库。",
        duration: 8,
      });
      return;
    }
    const meta = JSON.parse(raw) as Record<string, unknown>;
    const proposalId =
      typeof meta.proposalId === "string"
        ? meta.proposalId
        : typeof meta.ProposalId === "string"
          ? meta.ProposalId
          : "";
    const status =
      typeof meta.status === "string"
        ? meta.status
        : typeof meta.Status === "string"
          ? meta.Status
          : "awaiting_confirmation";

    message.info({
      content:
        `已记录知识更新提议（${status}）` +
        (proposalId ? `，编号：${proposalId}` : "") +
        " — 请到管理后台或 KnowledgeProposal API 审核确认。",
      duration: 10,
    });
  } catch {
    message.info({
      content:
        "模型已提议将内容写入 curated 知识库，需在管理端确认后才会入库。",
      duration: 8,
    });
  }
}
