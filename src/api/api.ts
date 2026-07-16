import service from "./http";
import agent, { CHAT_STREAM_URL } from "./agent";

export { CHAT_STREAM_URL };
export { agent };

/** POST /api/knowledge/hybrid-search */
export interface HybridSearchRequestBody {
  query: string;
  knowledgeBaseName: string;
  vectorTopK?: number;
  graphHops?: number;
  graphParagraphBudget?: number;
  matchEntitiesInQuery?: boolean;
  enableKeywordFusion?: boolean;
  vectorFusionWeight?: number;
  keywordFusionWeight?: number;
}

export interface HybridSearchHit {
  paragraphId: string;
  content: string;
  score: number;
  source: string;
  paragraphTitle?: string;
  /** 图片段落的原图 URL（图片以图片存储回显，content 里的 OCR 文字只是检索信号） */
  imageUrl?: string | null;
  /** 来源文档名（引用出处） */
  documentName?: string | null;
  /** 章节路径（配合文档名构成完整出处） */
  sectionBreadcrumb?: string | null;
}

export interface HybridSearchResultData {
  hits: HybridSearchHit[];
  graphExpansionApplied: boolean;
  knowledgeGraphEnabled: boolean;
  elapsedMs: number;
  diagnostics?: string | null;
}

/** POST /api/Vector/Retrieval */
export interface VectorRetrievalBody {
  content: string;
  knowledgeBaseName: string;
  limit?: number;
}

const api = {
  /*=============知识库操作=================*/
  // 获取知识库列表
  getKnowledgeBaseDocumentList() {
    return service.post("/api/knowledgebase/list");
  },
  // 创建知识库
  createKnowledgeBase(body) {
    return service.post("/api/knowledgebase/crate", body);
  },
  // 上传知识库内容（上传文件）
  uploadKnowledgeBaseDocument(
    KnowledgeBaseId,
    Extension,
    fileId,
    ChunkIndex,
    TotalChunks,
    file
  ) {
    if (!KnowledgeBaseId || typeof KnowledgeBaseId !== "string") {
      throw new Error("KnowledgeBaseId 必须是一个字符串");
    }
    if (!Extension || typeof Extension !== "string") {
      throw new Error("Extension 必须是一个字符串");
    }
    if (!fileId || typeof fileId !== "string") {
      throw new Error("FileId 必须是一个字符串");
    }
    if (
      typeof ChunkIndex !== "number" ||
      ChunkIndex < -2147483648 ||
      ChunkIndex > 2147483647
    ) {
      throw new Error("ChunkIndex 必须是一个有效的 int32 类型数字");
    }
    if (
      typeof TotalChunks !== "number" ||
      TotalChunks < -2147483648 ||
      TotalChunks > 2147483647
    ) {
      throw new Error("TotalChunks 必须是一个有效的 int32 类型数字");
    }
    if (!file) {
      throw new Error("必须选择一个文件");
    }

    const formData = new FormData();
    formData.append("File", file);

    const config = {
      params: {
        KnowledgeBaseId,
        Extension,
        fileId,
        ChunkIndex,
        TotalChunks,
      },
    };

    return service.post("/api/documents/upload", formData, config);
  },
  // 删除知识库
  deleteKnowledgeBase(KnowledgeBaseId) {
    return service.delete("/api/knowledgebase/del", {
      params: {
        KnowledgeBaseId,
      },
    });
  },
  // 修改知识库
  updateKnowledgeBase(body) {
    return service.put("/api/knowledgebase/upload", body);
  },
  /*=============文件操作=================*/
  // 获取知识库中文件列表
  getKnowledgeBaseFiles(body) {
    return service.post("/api/documents/list", body);
  },
  // URL 录入：抓取网页存为知识库文档（后端自动去重），返回 documentId
  ingestUrl(knowledgeBaseId: string, url: string) {
    return service.post("/api/documents/ingest-url", { knowledgeBaseId, url });
  },
  // 生成文档知识摘要（摘要+关键词+主题标签），需文档已分段入库
  generateDigest(documentIds: string[]) {
    return service.post("/api/documents/digest/generate", documentIds);
  },
  // 取知识库全部文档摘要
  listDigest(knowledgeBaseId: string) {
    return service.get("/api/documents/digest/list", { params: { knowledgeBaseId } });
  },
  // 知识库统计概览（文档/段落/向量化/摘要覆盖）
  getKnowledgeBaseStats(knowledgeBaseId: string) {
    return service.get("/api/knowledgebase/stats", { params: { knowledgeBaseId } });
  },
  // 知识问答：检索 + 引用合成答案
  askKnowledge(knowledgeBaseName: string, question: string) {
    return service.post("/api/knowledge/ask", { knowledgeBaseName, question });
  },
  // 检索评测：用例增删查 + 跑批
  evalAddCase(body: { knowledgeBaseId: string; question: string; expectedKeywords: string; note?: string }) {
    return service.post("/api/knowledge/eval/case", body);
  },
  evalListCases(knowledgeBaseId: string) {
    return service.get("/api/knowledge/eval/cases", { params: { knowledgeBaseId } });
  },
  evalDeleteCase(id: string) {
    return service.delete("/api/knowledge/eval/case", { params: { id } });
  },
  evalRun(knowledgeBaseId: string) {
    return service.post("/api/knowledge/eval/run", null, { params: { knowledgeBaseId } });
  },
  // 一键入库：服务端自动「解析分块 → 逐段嵌入落库」，免去预览+逐段提交
  autoIngestDocuments(documentIds: string[], maxLength = 0, dataCleansing = true) {
    return service.post("/api/paragraph/auto-ingest", {
      documentId: documentIds,
      paragraphType: 0,
      tag: [],
      max_length: maxLength,
      dataCleansing,
    });
  },
  // 修改知识库中文件信息
  updateKnowledgeBaseDocument(body) {
    return service.post("/api/documents/update", body);
  },
  // 获取知识库文件的分段
  getKnowledgeBaseFileSplit(DocumentId) {
    return service.post(
      "/api/documents/split",
      {},
      {
        params: {
          documentId: DocumentId,
        },
      }
    );
  },
  // 删除知识库中文件
  deleteKnowledgeBaseFiles(DocumentIds: string[]) {
    const headers = {
      "Content-Type": "application/json",
    };
    return service.delete("/api/documents/Del", {
      data: DocumentIds,
      headers: headers,
    });
  },
  /** 向量 + 图谱混合检索（Milvus + Neo4j + MySQL 拼装） */
  hybridKnowledgeSearch(body: HybridSearchRequestBody) {
    return service.post("/api/knowledge/hybrid-search", body);
  },
  /** 纯向量检索（与混合检索对照） */
  vectorRetrieval(body: VectorRetrievalBody) {
    return service.post("/api/Vector/Retrieval", body);
  },
  /** 知识服务健康检查（需 vite 代理 /health → 后端） */
  getKnowledgeServiceHealth() {
    return service.get("/health");
  },
  /*=============问题操作=================*/
  // 创建问题
  createQuestion(body) {
    return service.post("/api/questions/create", body);
  },
  /** 根据文档段落 LLM 生成问题（需文档已分段入库） */
  generateQuestions(documentIds: string[]) {
    return service.post("/api/questions/generate", documentIds);
  },
  //编辑问题
  updateQuestion(body) {
    return service.put("/api/questions/update", body);
  },
  // 批量删除问题
  deleteQuestionsBatch(questionIds) {
    return service.delete("/api/questions/batch", { data: questionIds });
  },
  // 问题列表
  getQuestionList(body) {
    return service.post("/api/questions/list", body);
  },
  //获取关联
  getassociations(questionsId) {
    return service.get("/api/questions/getassociations", {
      params: {
        questionsId,
      },
    });
  },
  // 确认关联
  confirmAssociation(body) {
    return service.post("/api/questions/association", body);
  },
  /*=============段落操作=================*/
  // 修改段落
  updateParagraph(body) {
    return service.put("/api/paragraph/update", body);
  },
  // 获取段落（段落管理界面）
  getParagraphList(body) {
    return service.post("/api/paragraph/list", body);
  },
  // 获取段落（段落预览界面）
  getSegments(body) {
    return service.post("/api/paragraph/preview", body);
  },
  //删除段落
  batchDeleteParagraphs(paragraphIds) {
    return service.delete("/api/paragraph/del", { data: paragraphIds });
  },
  // 创建段落
  createParagraph(body) {
    return service.post("/api/paragraph/crate", body);
  },
  /** 对已落库段落写入 Milvus 向量 */
  createParagraphVector(body: {
    paragraphId: string;
    documentId: string;
    embeddingModality?: string;
    sourceImageBase64?: string;
    sourceVideoPath?: string;
  }) {
    return service.post("/api/paragraph/create-vector", body);
  },
  /*============= Agent（见 api/agent.ts，路径与后端一致） =============*/
  getHistory: (sessionId: string) => agent.chat.getHistory(sessionId),
  addmodel: agent.model.add,
  getmodellist: (body?: Record<string, unknown>) => agent.model.list(body),
  getbasemodels: agent.model.basic,
  deletemodel: agent.model.delete,
  updateModel: agent.model.update,
  addproject: (body: { name: string; description?: string; type?: number }) =>
    agent.project.create(body.name, body.description ?? "", body.type ?? 1),
  getprolist: (body?: { name?: string; type?: number }) => agent.project.list(body),
  updateprolist: (body: {
    projectId: string;
    name: string;
    description?: string;
    type?: number;
  }) =>
    agent.project.update(
      body.projectId,
      body.name,
      body.description ?? "",
      body.type ?? 1
    ),
  deletepro: agent.project.delete,
  exportPro: agent.project.export,
  getworkflow: agent.workflow.getByProject,
  createNode: agent.node.create,
  getWorkID: (body: { projectId: string }) => agent.workflow.create(body.projectId),
  createEdge: agent.edge.create,
  deleteNode: agent.node.delete,
  deleteEdge: agent.edge.delete,
  updateNode: agent.node.update,
  updateEdge: (body: { id: string } & Record<string, unknown>) =>
    agent.edge.update(body.id, body),
  RegisterUser: agent.account.register,
  LoginUser: agent.account.login,
  RetrievePassword: agent.account.retrievePassword,
  ResetPassword: agent.account.resetPassword,
  UploadAIconverDocument: agent.uploadChatDocument,
  addMCP: agent.mcp.add,
  deleteMCP: agent.mcp.delete,
  getMCPList: agent.mcp.list,
};

export default api;
