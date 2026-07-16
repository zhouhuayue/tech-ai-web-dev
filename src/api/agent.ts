/**
 * AgentServer API (paths match backend controllers; simplified args where possible)
 */
import service from "./http";

export const CHAT_STREAM_URL = "/api/Chat/GetResponse";
/** 可续订运行事件流端点（GET SSE，支持 fromSeq 断点续传） */
export const AGENT_RUN_STREAM_URL = "/api/AgentRun/Stream";

/** SSE / 流式 fetch 通用请求头 */
export function sseFetchHeaders(
  extra: Record<string, string> = {}
): Record<string, string> {
  return {
    Accept: "text/event-stream",
    ...extra,
  };
}

export interface ProjectListFilter {
  name?: string;
  type?: number;
}

export interface PagedListFilter {
  pageIndex?: number;
  pageSize?: number;
  sortedBy?: string;
  sortType?: string;
}

export interface ModelListFilter extends PagedListFilter {
  modelId?: string;
  type?: number;
}

export interface McpListFilter extends PagedListFilter {
  mcpId?: string;
  name?: string;
}

const defaultPage = {
  pageIndex: 1,
  pageSize: 100,
  sortedBy: "name",
  sortType: "asc",
};

// ProjectController
export const project = {
  create: (name: string, description = "", type = 1) =>
    service.post("/api/project/crate", { name, description, type }),

  list: (filter?: ProjectListFilter) =>
    service.post("/api/project/list", {
      name: filter?.name ?? "",
      type: filter?.type ?? -1,
    }),

  update: (
    projectId: string,
    name: string,
    description = "",
    type = 1
  ) =>
    service.post("/api/project/Update", {
      projectId,
      name,
      description,
      type,
    }),

  delete: (projectId: string) =>
    service.delete("/api/project/del", { params: { projectId } }),

  export: (projectId: string) =>
    service.get("/api/project/export", { params: { id: projectId } }),
};

// ModelController
export const model = {
  add: (body: Record<string, unknown>) => service.post("/api/model/add", body),

  list: (filter?: ModelListFilter) => {
    const body = { ...defaultPage, ...filter };
    if (!body.sortedBy) body.sortedBy = defaultPage.sortedBy;
    if (!body.sortType) body.sortType = defaultPage.sortType;
    return service.post("/api/model/list", body);
  },

  basic: () => service.get("/api/model/basic"),

  /** 平台基座大语言模型（工作流 AI 节点未绑定时后端亦会回退到此模型） */
  default: () => service.get("/api/model/default"),

  types: () => service.get("/api/model/types"),

  delete: (id: string) =>
    service.delete("/api/model/del", { params: { id } }),

  update: (body: Record<string, unknown>) =>
    service.put("/api/model/update", body),
};

// WorkFlowController
export const workflow = {
  getByProject: (projectId: string) =>
    service.get("/api/WorkFlow/GetWorkFlow", { params: { projectid: projectId } }),

  create: (projectId: string) =>
    service.post("/api/WorkFlow/PostWorkFlow", { projectId }),
};

// NodeController / EdgeController
export const node = {
  create: (body: Record<string, unknown>) =>
    service.post("/api/Node/PostNode", body),
  update: (body: Record<string, unknown>) =>
    service.put("/api/Node/PutNode", body),
  delete: (id: string) => service.delete(`/api/Node/DeleteNode/${id}`),
};

export const edge = {
  create: (body: Record<string, unknown>) =>
    service.post("/api/Edge/PostEdge", body),
  update: (id: string, body: Record<string, unknown>) =>
    service.put(`/api/Edge/PutEdge/${id}`, { ...body, id }),
  delete: (id: string) => service.delete(`/api/Edge/DeleteEdge/${id}`),
};

// ChatController
export const chat = {
  /** 拉取会话历史（以数据库为准，仅首轮进行中回落内存）。后端是 [HttpPost]，必须 POST */
  getHistory: (sessionId: string) =>
    service.post("/api/Chat/GetHistory", null, { params: { sessionId } }),

  /** 当前登录用户的会话列表（按最后活跃时间倒序），跨设备同步入口 */
  getUserSessions: (userId: string, limit = 50) =>
    service.get("/api/Chat/GetUserSessions", { params: { userId, limit } }),

  /** 删除会话（内存 + 数据库） */
  deleteSession: (sessionId: string) =>
    service.get("/api/Chat/DeleteSession", { params: { sessionId } }),
};

// AgentRunController — 可持久化 / 可续跑的 Agent 运行
export interface CreateRunBody {
  chatId: string;
  projectId?: string;
  userId?: string;
  content?: string;
  images?: string[];
}

export const run = {
  /** 创建运行并入队后台执行，返回 { runId } */
  create: (body: CreateRunBody) => service.post("/api/AgentRun/Create", body),

  /** 取消正在执行的运行 */
  cancel: (runId: string) =>
    service.post("/api/AgentRun/Cancel", null, { params: { runId } }),

  /** 协作式暂停（波边界停派） */
  pause: (runId: string) =>
    service.post("/api/AgentRun/Pause", null, { params: { runId } }),

  /** 继续被暂停的运行 */
  resume: (runId: string) =>
    service.post("/api/AgentRun/Resume", null, { params: { runId } }),

  /** 运行中临时补充任务 */
  appendSteps: (
    runId: string,
    body: {
      step?: string;
      steps?: string[];
      dependsOn?: number[];
      dependsOnLast?: boolean;
      reason?: string;
    }
  ) => service.post("/api/AgentRun/AppendSteps", body, { params: { runId } }),

  /** 重试失败步骤 */
  retrySteps: (runId: string, body: { stepIds: number[]; reason?: string }) =>
    service.post("/api/AgentRun/RetrySteps", body, { params: { runId } }),

  /** 跳过步骤 */
  skipSteps: (runId: string, body: { stepIds: number[]; reason?: string }) =>
    service.post("/api/AgentRun/SkipSteps", body, { params: { runId } }),

  /** 取消步骤 */
  cancelSteps: (runId: string, body: { stepIds: number[]; reason?: string }) =>
    service.post("/api/AgentRun/CancelSteps", body, { params: { runId } }),

  /** 改写步骤文案 / 依赖 */
  rewriteStep: (
    runId: string,
    body: { stepId: number; step?: string; dependsOn?: number[]; reason?: string }
  ) => service.post("/api/AgentRun/RewriteStep", body, { params: { runId } }),

  /** 基于原运行重新执行（相同会话与输入） */
  rerun: (runId: string) =>
    service.post("/api/AgentRun/Rerun", null, { params: { runId } }),

  /** 查询运行状态与元数据 */
  status: (runId: string) =>
    service.get("/api/AgentRun/Status", { params: { runId } }),

  /** 拼接可续订事件流 URL（供 EventSource / fetch 直连；fromSeq 为已收到的最大序号） */
  streamUrl: (runId: string, fromSeq = 0) =>
    `${AGENT_RUN_STREAM_URL}?runId=${encodeURIComponent(runId)}&fromSeq=${fromSeq}`,
};

// SystemHealthController — 全链路健康快照（网关/知识库/各 MCP/工具总数）
export interface SystemHealthMcp {
  mcpId: string;
  name: string;
  alive: boolean;
  toolCount: number;
  error?: string | null;
}

export interface SystemHealth {
  /** healthy / degraded / down */
  status: "healthy" | "degraded" | "down";
  gatewayAlive: boolean;
  knowledgeAlive: boolean;
  mcpTotal: number;
  mcpAlive: number;
  toolTotal: number;
  mcps: SystemHealthMcp[];
  checkedAt: string;
}

export const system = {
  /** 取系统健康快照，Chat 页服务状态指示 / 降级提示条数据源 */
  health: () => service.get("/api/SystemHealth/Snapshot"),
};

// UserMemoryController — 用户长期记忆（跨会话生效，模型经 update_memory 工具维护）
export interface UserMemoryItem {
  id: string;
  userId: string;
  content: string;
  /** profile / preference / project / other */
  category: string;
  sourceChatId?: string | null;
  createTime: string;
  updateTime: string;
}

export const memory = {
  /** 当前用户的全部长期记忆（按更新时间倒序） */
  list: (userId: string) =>
    service.get("/api/UserMemory/List", { params: { userId } }),

  /** 删除一条记忆 */
  delete: (userId: string, memoryId: string) =>
    service.delete("/api/UserMemory/Delete", { params: { userId, memoryId } }),

  /** 手动补充一条记忆 */
  add: (userId: string, content: string, category = "other") =>
    service.post("/api/UserMemory/Add", { userId, content, category }),
};

// AccountController
export const account = {
  register: (body: Record<string, unknown>) =>
    service.post("/api/Account/RegisterUser", body),
  login: (body: Record<string, unknown>) =>
    service.post("/api/Account/Login", body),
  retrievePassword: (body: Record<string, unknown>) =>
    service.post("/api/Account/RetrievePassword", body),
  resetPassword: (body: Record<string, unknown>) =>
    service.post("/api/Account/VerifyAndResetPassword", body),
};

// MCPController
export const mcp = {
  add: (body: Record<string, unknown>) => service.post("/api/MCP/Add", body),

  list: (filter?: McpListFilter) => {
    const body = { ...defaultPage, ...filter };
    if (!body.sortedBy) body.sortedBy = defaultPage.sortedBy;
    if (!body.sortType) body.sortType = defaultPage.sortType;
    return service.post("/api/MCP/List", body);
  },

  delete: (mcpId: string) =>
    service.delete("/api/MCP/Del", { params: { mcpId, MCPId: mcpId } }),

  /** 更新一条 MCP 配置（改名称/备注/连接参数）；body 为 Cursor 风格 JSON（含 remark） */
  update: (mcpId: string, body: Record<string, unknown>) =>
    service.post("/api/MCP/Update", body, { params: { MCPId: mcpId } }),

  /** 查询所有 MCP 的存活状态与其提供的工具（按需探活，供维护页展示） */
  tools: () => service.get("/api/MCP/Tools"),

  /** 触发网关立即重新检测所有 MCP 连接，返回最新状态（维护页“重新检测”） */
  reload: () => service.post("/api/MCP/Reload"),

  /** 探测 MCP 网关是否在线（区分“网关未运行”与“单个 MCP 离线”） */
  gatewayHealth: () => service.get("/api/MCP/GatewayHealth"),

  /** 预建 MCP 连接；进入工作流/对话前调用可省去首条消息等待 */
  warmup: (opts?: {
    mcpIds?: string[];
    projectId?: string;
    warmupAll?: boolean;
  }) =>
    service.post("/api/MCP/Warmup", {
      mcpIds: opts?.mcpIds,
      projectId: opts?.projectId,
      warmupAll: opts?.warmupAll ?? false,
    }),
};

export const uploadChatDocument = (
  extension: string,
  fileId: string,
  chunkIndex: number,
  totalChunks: number,
  file: File
) => {
  const formData = new FormData();
  formData.append("File", file);
  return service.post("/api/FileSystem/UploadDocument", formData, {
    params: {
      Extension: extension,
      fileId,
      ChunkIndex: chunkIndex,
      TotalChunks: totalChunks,
    },
  });
};

export default {
  project,
  model,
  workflow,
  node,
  edge,
  chat,
  run,
  account,
  mcp,
  system,
  memory,
  uploadChatDocument,
  CHAT_STREAM_URL,
  AGENT_RUN_STREAM_URL,
};
