/**
 * AgentServer：Memory.KnowledgeProposal 管理接口（ManageApiKey 保护）
 * 需配置 VITE_KNOWLEDGE_PROPOSAL_MANAGE_KEY，与后端 ManageApiHeaderName 一致。
 */

export interface ProposalListItem {
  proposalId: string;
  runId?: string | null;
  sessionKey?: string | null;
  category: string;
  contentPreview: string;
  status: string;
  createdUtc: string;
}

export interface ProposalDetail extends ProposalListItem {
  content: string;
  sourceRefJson?: string | null;
  resolvedContent?: string | null;
  conflictDetail?: string | null;
}

function manageKey(): string {
  return (import.meta.env.VITE_KNOWLEDGE_PROPOSAL_MANAGE_KEY as string)?.trim?.() ?? "";
}

function manageHeaderName(): string {
  const v = import.meta.env.VITE_KNOWLEDGE_PROPOSAL_HEADER_NAME as string | undefined;
  return (v?.trim?.() || "X-Knowledge-Proposal-Key") as string;
}

function authHeaders(): HeadersInit {
  return {
    [manageHeaderName()]: manageKey(),
  };
}

export function isKnowledgeProposalReviewConfigured(): boolean {
  return manageKey().length > 0;
}

export async function fetchProposalList(params: {
  status?: string;
  skip?: number;
  take?: number;
  previewChars?: number;
}): Promise<{ ok: boolean; items: ProposalListItem[]; count: number }> {
  const sp = new URLSearchParams();
  if (params.status) sp.set("status", params.status);
  sp.set("skip", String(params.skip ?? 0));
  sp.set("take", String(params.take ?? 50));
  sp.set("previewChars", String(params.previewChars ?? 240));
  const url = `/api/KnowledgeProposal/List?${sp.toString()}`;
  const res = await fetch(url, { headers: authHeaders(), credentials: "include" });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`List ${res.status}: ${t.slice(0, 200)}`);
  }
  return res.json();
}

export async function fetchProposalDetail(proposalId: string): Promise<ProposalDetail> {
  const url = `/api/KnowledgeProposal/Detail?proposalId=${encodeURIComponent(proposalId)}`;
  const res = await fetch(url, { headers: authHeaders(), credentials: "include" });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Detail ${res.status}: ${t.slice(0, 200)}`);
  }
  return res.json();
}

export async function confirmProposal(body: {
  proposalId: string;
  action: "accept" | "reject" | "edit";
  editedContent?: string;
}): Promise<string> {
  const res = await fetch("/api/KnowledgeProposal/Confirm", {
    method: "POST",
    headers: {
      ...Object.fromEntries(
        Object.entries(authHeaders()).map(([k, v]) => [k, String(v)])
      ),
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Confirm ${res.status}: ${text.slice(0, 200)}`);
  }
  return text;
}
