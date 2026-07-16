<template>
  <a-layout class="chat-main">
    <!-- 头部组件 -->
    <ChatHeader
      :current-agent="currentAgent"
      :current-chat-id="chatId"
      @clear="clearMessages"
      @switch-session="switchToSession"
      @new-session="startNewSession"
      @session-deleted="handleSessionDeleted"
      @export="handleExport"
    />

    <!-- <a-button class="version-toggle-button" @click="toggleVersion">
      {{ isTestVersion ? "切换到正式版" : "切换到测试版" }}
    </a-button> -->

    <!-- 能力降级提示：网关/知识库/MCP 后端离线时告知用户，与后端注入给模型的降级说明保持一致 -->
    <a-alert
      v-if="degradeSummary"
      :type="health?.status === 'down' ? 'error' : 'warning'"
      :message="degradeSummary"
      banner
      closable
      class="degrade-banner"
    />

    <!-- 消息列表组件 -->
    <ChatMessageList
      :messages="messages"
      :plan-controls-enabled="canAmendPlan"
      @preview-image="handlePreviewImage"
      @reopen-document="handleReopenDocument"
      @start-speech="handleStartSpeech"
      @interaction-submit="handleInteractionSubmit"
      @plan-retry="handlePlanRetry"
      @plan-skip="handlePlanSkip"
      @plan-rewrite="handlePlanRewrite"
      @plan-cancel="handlePlanCancel"
      ref="messageListRef"
    />

    <ChatQuickChips :items="quickReplyItems" @pick="onQuickChipPick" />

    <!-- 输入区域组件 -->
    <ChatInputArea
      v-model:inputMessage="inputMessage"
      v-model:task-engine-mode="taskEngineMode"
      :is-ai-responding="isAiResponding"
      :is-voice-input-active="isVoiceInputActive"
      :is-voice-output-active="isVoiceOutputActive"
      :displayed-files="displayedFiles"
      :uploaded-file-ids="uploadedFileIds"
      :can-pause="canPauseTask"
      :can-resume="canResumeTask"
      @send="sendMessage"
      @stop-generate="handleStopGenerate"
      @pause-task="handlePauseTask"
      @resume-task="handleResumeTask"
      @keydown="handleKeydown"
      @remove-file="removeFile"
      @toggle-voice-input="toggleVoiceInput"
      @web-search="handleWebSearch"
      @deep-search="handleDeepSearch"
      @clear-input="clearInput"
      @preview-image="previewImageFromDisplayed"
      @upload-file="beforeUpload"
    />

    <!-- 图片预览 -->
    <a-image-preview-group
      :preview="{
        visible: previewVisible,
        onVisibleChange: (val) => {
          previewVisible = val;
        },
        current: previewCurrent,
      }"
    >
      <a-image
        v-for="(image, index) in imageList"
        :key="index"
        :src="image"
        style="display: none"
      />
    </a-image-preview-group>

    <!-- 拖拽上传覆盖层 -->
    <transition name="fade">
      <div v-if="isDragging" class="global-drag-overlay">
        <div class="drag-overlay-content">
          <InboxOutlined class="drag-icon" />
          <p>将文件拖拽到任意位置上传</p>
        </div>
      </div>
    </transition>
  </a-layout>
</template>

<script setup lang="ts">
import { ref, onUnmounted, nextTick, watch, onMounted, computed } from "vue";
import { useRoute } from "vue-router";
import { Modal, message } from "ant-design-vue";
import api from "@/api/api";
import agent, { CHAT_STREAM_URL, run, sseFetchHeaders } from "@/api/agent";
import { v4 as uuidv4 } from "uuid";
import MarkdownIt from "markdown-it";
import mermaid from "mermaid";
import container from "markdown-it-container";
import { InboxOutlined } from "@ant-design/icons-vue";

// 引入拆分后的组件
import ChatHeader from "./ChatHeader.vue";
import ChatMessageList from "./ChatMessageList.vue";
import ChatQuickChips from "./ChatQuickChips.vue";
import { useSystemHealth } from "@/composables/useSystemHealth";
import ChatInputArea from "./ChatInputArea.vue";

// 导入语音识别的 Composable
import { useSpeechRecognition } from "@/composables/useSpeechRecognition";
import { useResumableRun } from "@/composables/useResumableRun";
import { notifyKnowledgeProposalSse } from "@/utils/notifyKnowledgeProposalSse";
import {
  formatAgentSseInsightLine,
  isPlanningOrPipelineDataType,
  readPlanTraceId,
  tryParseMemoryObservabilityLine,
} from "@/utils/agentSseInsights";
import {
  readSseMediaCaption,
  readSseMediaUrl,
  readSsePresentationKind,
  splitMarkdownByPresentFences,
} from "@/utils/richPresentation";
import {
  splitMarkdownByInteractionFences,
  type InteractionCardSpec,
  mapBackendInteractionPromptToSpec,
} from "@/utils/interactionFence";
import { splitMarkdownByInferredChecklistsAndMcq } from "@/utils/interactionInfer";
import {
  exportConversationToFile,
  copyConversation,
  type ExportMessage,
} from "@/utils/exportConversation";
import {
  applyAgentFlowEvent,
  applyWorkerOutput,
  parsePlanSnapshot,
  type PlanItem,
  type PlanTimelineEntry,
  type WorkerTrace,
} from "@/utils/agentFlow";

interface ContentBlock {
  type:
    | "text"
    | "image"
    | "markdown"
    | "document"
    | "chart"
    | "think"
    | "tool_call"
    | "tool_result"
    | "question"
    | "video"
    | "audio"
    | "embed"
    | "interaction"
    | "notice"
    | "plan";
  value: string;
  markdown?: string;
  title?: string;
  documentId?: string;
  chartOptions?: any;
  contentKey?: string;
  isCollapse?: boolean;
  caption?: string;
  poster?: string;
  interactionSpec?: InteractionCardSpec;
  interactionBlockId?: string;
  interactionConsumed?: boolean;
  /** 后端 SSE interaction 帧可在整轮流式未完成前提交 */
  interactionSubmitEarly?: boolean;
  questionBlockId?: string;
  questionConsumed?: boolean;
  questionSubmitEarly?: boolean;
  /** Agent 自主规划的计划步骤（type=plan） */
  planItems?: PlanItem[];
  planVersion?: number;
  planRunStatus?: string;
  planAwaitingUser?: boolean;
  planTimeline?: PlanTimelineEntry[];
  planWorkers?: WorkerTrace[];
}

interface Message {
  role: "user" | "ai";
  content: Array<ContentBlock>;
  time: string;
  isAiCompleted: boolean;
  /** 本条 AI 消息是否在任务引擎模式下产生（控制计划面板可见性） */
  taskEngine?: boolean;
  /** 引擎事件先于主模型思考到达时，暂存计划块，待思考段出现后再插入 */
  pendingPlanBlock?: ContentBlock;
}

function inferMessageTaskEngine(msg: Message): Message {
  if (msg.role !== "ai" || msg.taskEngine != null) return msg;
  const hasPlan = msg.content?.some((b) => b.type === "plan");
  if (hasPlan) return { ...msg, taskEngine: true };
  return msg;
}

function normalizeLoadedMessages(msgs: Message[]): Message[] {
  return msgs.map(inferMessageTaskEngine);
}

interface DisplayedFile {
  id: string;
  name: string;
  type: string;
  base64?: string;
}

// Props定义
const props = defineProps<{
  currentAgent?: any;
}>();

const route = useRoute();

function parseQuickRepliesFromAgent(agent: any): { id: string; label: string }[] {
  if (!agent || typeof agent !== "object") return [];
  const q =
    agent.quickReplies ??
    agent.quick_reply ??
    agent.quickReplyLabels ??
    agent.quick_reply_labels;
  if (!q) return [];
  if (Array.isArray(q)) {
    const out: { id: string; label: string }[] = [];
    q.forEach((x, i) => {
      if (typeof x === "string") {
        const label = x.trim();
        if (label) out.push({ id: `a_${i}`, label });
      } else if (x && typeof x === "object") {
        const o = x as Record<string, unknown>;
        const label = String(o.label ?? o.text ?? "").trim();
        const id = String(o.id ?? `a_${i}`);
        if (label) out.push({ id, label });
      }
    });
    return out;
  }
  if (typeof q === "string") {
    const s = q.trim();
    if (!s) return [];
    if (s.startsWith("[")) {
      try {
        return parseQuickRepliesFromAgent({ quickReplies: JSON.parse(s) });
      } catch {
        /* fallthrough */
      }
    }
    return s
      .split(/[,，|]/)
      .map((x, i) => ({ id: `a_${i}`, label: x.trim() }))
      .filter((x) => x.label.length > 0);
  }
  return [];
}

function normalizeQuickReplyQuery(raw: unknown): { id: string; label: string }[] {
  const acc: string[] = [];
  if (typeof raw === "string") acc.push(...raw.split("|"));
  else if (Array.isArray(raw))
    raw.forEach((r) => {
      if (typeof r === "string") acc.push(...r.split("|"));
    });
  return acc
    .map((s) => s.trim())
    .filter(Boolean)
    .map((label, i) => ({ id: `u_${i}`, label }));
}

const quickReplyItems = computed(() => {
  const fromAgent = parseQuickRepliesFromAgent(props.currentAgent);
  const fromUrl = normalizeQuickReplyQuery(route.query.quickReplies);
  if (fromUrl.length === 0) return fromAgent;
  const seen = new Set(fromAgent.map((x) => x.label));
  const merged = [...fromAgent];
  fromUrl.forEach((x, i) => {
    if (seen.has(x.label)) return;
    seen.add(x.label);
    merged.push({ id: `url_${i}`, label: x.label });
  });
  return merged;
});

function onQuickChipPick(label: string) {
  const cur = inputMessage.value.trim();
  inputMessage.value = cur ? `${cur}\n\n我想：${label}` : `我想：${label}`;
  message.success("已填入输入框");
}

// 状态管理
const chatId = ref(uuidv4());
/** 当前流式响应的 RunId（仅展示/调试，不随下一条请求提交） */
const backendRunId = ref<string | null>(null);
const taskEngineMode = ref(false);
const planPanelPaused = ref(false);

const messages = ref<Message[]>([]);
const streamStatus = new Map<
  string,
  {
    isStreaming: boolean;
    accumulatedContent: string;
    messageIndex: number;
    contentBlockIndex: number;
    contentKey?: string;
  }
>();

// 处理语音
const {
  isListening: annyangIsListening,
  recognizedText: annyangRecognizedText,
  error: annyangError,
  startListening: annyangStartListening,
  stopListening: annyangStopListening,
  addCommand: annyangAddCommand,
} = useSpeechRecognition();

const inputMessage = ref("");
const displayedFiles = ref<DisplayedFile[]>([]);
const isAiResponding = ref(false);
const canPauseTask = computed(
  () => !!backendRunId.value && isAiResponding.value && !planPanelPaused.value
);
const canResumeTask = computed(
  () => !!backendRunId.value && isAiResponding.value && planPanelPaused.value
);
/** 运行进行中（含暂停）可热修补计划；仅任务引擎模式 */
const canAmendPlan = computed(
  () =>
    !!backendRunId.value &&
    isAiResponding.value &&
    taskEngineMode.value
);
const isVoiceInputActive = annyangIsListening;
const isVoiceOutputActive = ref(false);
const previewVisible = ref(false);
const previewCurrent = ref(0);
const imageList = ref<string[]>([]);
const uploadedFileIds = ref<string[]>([]);
const fileUploadSessionIds = new Map<string, string>();
const userMessageHistory = ref<string[]>([]);
const historyIndex = ref(-1);
const isDragging = ref(false);
let dragCounter = 0;
const messageListRef = ref<InstanceType<typeof ChatMessageList>>();
const { health, degradeSummary } = useSystemHealth();
const mermaidSvgCache = new Map<string, string>();
let currentController: AbortController | null = null;
let currentTimeoutId: NodeJS.Timeout | null = null;

const resumableRun = useResumableRun();

const handleStopGenerate = () => {
  if (currentController) {
    currentController.abort();
  }
  const rid = backendRunId.value;
  if (rid) {
    void run.cancel(rid).catch(() => {});
    clearRunMeta(chatId.value);
  }
  stopResumableAttach();
  isAiResponding.value = false;
  planPanelPaused.value = false;
  message.info("已停止生成");
};

const handlePauseTask = () => {
  const rid = backendRunId.value;
  if (!rid) return;
  void run
    .pause(rid)
    .then(() => {
      planPanelPaused.value = true;
      message.info("已请求暂停（当前步收尾后停派）");
    })
    .catch(() => message.error("暂停失败"));
};

const handleResumeTask = () => {
  const rid = backendRunId.value;
  if (!rid) return;
  void run
    .resume(rid)
    .then(() => {
      planPanelPaused.value = false;
      message.info("已继续执行");
    })
    .catch(() => message.error("继续失败"));
};

const handlePlanRetry = (payload: { stepId: number }) => {
  const rid = backendRunId.value;
  if (!rid) return;
  void run
    .retrySteps(rid, { stepIds: [payload.stepId], reason: "ui_retry" })
    .then((res: any) => {
      if (res?.code === 200 && res?.data) {
        message.success(res.msg || "已提交重试");
        if (planPanelPaused.value) {
          void run.resume(rid).then(() => {
            planPanelPaused.value = false;
          });
        }
      } else {
        message.warning(res?.msg || "重试失败");
      }
    })
    .catch(() => message.error("重试失败"));
};

const handlePlanSkip = (payload: { stepId: number }) => {
  const rid = backendRunId.value;
  if (!rid) return;
  void run
    .skipSteps(rid, { stepIds: [payload.stepId], reason: "ui_skip" })
    .then((res: any) => {
      if (res?.code === 200 && res?.data) {
        message.success(res.msg || "已提交跳过");
      } else {
        message.warning(res?.msg || "跳过失败");
      }
    })
    .catch(() => message.error("跳过失败"));
};

const amendAndMaybeResume = (rid: string, ok: boolean, msg?: string) => {
  if (ok) {
    message.success(msg || "已提交");
    if (planPanelPaused.value) {
      void run.resume(rid).then(() => {
        planPanelPaused.value = false;
      });
    }
  } else {
    message.warning(msg || "操作失败");
  }
};

const handlePlanRewrite = (payload: {
  stepId: number;
  step: string;
  dependsOn?: number[];
}) => {
  const rid = backendRunId.value;
  if (!rid) return;
  void run
    .rewriteStep(rid, {
      stepId: payload.stepId,
      step: payload.step,
      dependsOn: payload.dependsOn,
      reason: "ui_rewrite",
    })
    .then((res: any) => {
      amendAndMaybeResume(rid, res?.code === 200 && res?.data, res?.msg);
    })
    .catch(() => message.error("改写失败"));
};

const handlePlanCancel = (payload: { stepId: number }) => {
  const rid = backendRunId.value;
  if (!rid) return;
  void run
    .cancelSteps(rid, { stepIds: [payload.stepId], reason: "ui_cancel_step" })
    .then((res: any) => {
      amendAndMaybeResume(rid, res?.code === 200 && res?.data, res?.msg);
    })
    .catch(() => message.error("取消失败"));
};

const emit = defineEmits(["document-ready", "reopen-document"]);

// 用于切换版本的状态
const isTestVersion = ref(false);
const documents = ref<any[]>([]);

// 切换版本的方法
const toggleVersion = () => {
  isTestVersion.value = !isTestVersion.value;
  message.success(
    isTestVersion.value ? "已切换到测试版本" : "已切换到正式版本"
  );
};

// Markdown配置
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
});

md.enable("table", true);

// Mermaid容器配置
md.use(container, "mermaid", {
  validate: function (params: string) {
    return params.trim().match(/^mermaid\s*(\{.*})?$/);
  },
  render: function (tokens: any[], idx: number) {
    const token = tokens[idx];
    if (token.nesting === 1) {
      const code = tokens[idx + 1].content.trim();
      return `<div class="mermaid-diagram-container" data-mermaid-code="${encodeURIComponent(
        code
      )}">正在生成图表...</div>`;
    } else {
      return "</div>";
    }
  },
});

// 重写fence规则处理mermaid
const defaultRender = md.renderer.rules.fence;
md.renderer.rules.fence = (
  tokens: any[],
  idx: number,
  options: any,
  env: any,
  self: any
) => {
  const token = tokens[idx];
  if (token.info.trim() === "mermaid") {
    const code = token.content.trim();
    return `<div class="mermaid-diagram-container" data-mermaid-code="${encodeURIComponent(
      code
    )}">正在生成图表...</div>`;
  }
  return defaultRender!(tokens, idx, options, env, self);
};

function readWorkflowStreamPhase(evt: Record<string, unknown>): string {
  const raw =
    evt.WorkflowStreamPhase ??
    evt.workflowStreamPhase ??
    evt.workflow_stream_phase ??
    "";
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function readWorkflowAiNodeId(evt: Record<string, unknown>): string | null {
  const raw = evt.WorkflowAiNodeId ?? evt.workflowAiNodeId;
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}

/** 流水线日志 / 预览 / 知识提议 / 多模型分段标题等 — 不参与主答复合并与围栏拆分 */
function contentBlockIsAuxMarkdown(b: ContentBlock): boolean {
  if (b.type !== "markdown") return false;
  const k = b.contentKey;
  return (
    k === "__pipeline_insights__" ||
    k === "__workflow_preview__" ||
    (typeof k === "string" && k.startsWith("__workflow_preview__:")) ||
    k === "__knowledge_proposals__" ||
    k === "__segment_break__"
  );
}

const THINKING_PLACEHOLDER_TEXT = "AI正在思考...";

function isThinkingPlaceholder(blocks: ContentBlock[]): boolean {
  return (
    blocks.length === 1 && blocks[0]?.value === THINKING_PLACEHOLDER_TEXT
  );
}

function hasThinkBlock(blocks: ContentBlock[]): boolean {
  return blocks.some((b) => b.type === "think");
}

/** 计划面板排在主模型思考段之后，符合「先想 → 再拆任务 → 再执行」的阅读顺序 */
function findPlanBlockInsertIndex(blocks: ContentBlock[]): number {
  if (isThinkingPlaceholder(blocks)) return 0;
  let lastThink = -1;
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].type === "think") lastThink = i;
  }
  if (lastThink >= 0) return lastThink + 1;
  const bodyIdx = blocks.findIndex(
    (b) =>
      b.type === "markdown" ||
      b.type === "text" ||
      b.type === "question" ||
      b.type === "interaction"
  );
  if (bodyIdx >= 0) return bodyIdx;
  return blocks.length;
}

function createEmptyPlanBlock(): ContentBlock {
  return {
    type: "plan",
    value: "",
    planItems: [],
    planVersion: 0,
    planTimeline: [],
    planWorkers: [],
  } as ContentBlock;
}

function planBlockHasVisibleContent(block: ContentBlock): boolean {
  return (
    (block.planItems?.length ?? 0) > 0 ||
    (block.planTimeline?.length ?? 0) > 0 ||
    (block.planWorkers?.length ?? 0) > 0
  );
}

function canRevealPlanBlock(aiMsg: Message, block: ContentBlock): boolean {
  if (planBlockHasVisibleContent(block)) return true;
  if (hasThinkBlock(aiMsg.content)) return true;
  if (aiMsg.isAiCompleted) return true;
  return false;
}

function reorderPlanBlockAfterThink(aiMsg: Message) {
  const blocks = aiMsg.content;
  const planIdx = blocks.findIndex((b) => b.type === "plan");
  if (planIdx < 0) return;
  const withoutPlan = blocks.filter((b) => b.type !== "plan");
  let targetIdx = findPlanBlockInsertIndex(withoutPlan);
  if (planIdx !== targetIdx) {
    const [plan] = blocks.splice(planIdx, 1);
    if (targetIdx > planIdx) targetIdx--;
    blocks.splice(targetIdx, 0, plan);
  }
}

/** 将计划块插入内容流（或暂存），并保证不在思考段之前 */
function ensurePlanBlockInContent(aiMsg: Message, block: ContentBlock) {
  const existing = aiMsg.content.find((b) => b.type === "plan");
  if (existing && existing !== block) {
    Object.assign(existing, block);
    aiMsg.pendingPlanBlock = undefined;
    reorderPlanBlockAfterThink(aiMsg);
    return;
  }
  if (existing) {
    aiMsg.pendingPlanBlock = undefined;
    reorderPlanBlockAfterThink(aiMsg);
    return;
  }
  if (!canRevealPlanBlock(aiMsg, block)) {
    aiMsg.pendingPlanBlock = block;
    return;
  }
  aiMsg.pendingPlanBlock = undefined;
  if (isThinkingPlaceholder(aiMsg.content)) {
    aiMsg.content.splice(0, 1, block);
  } else {
    const idx = findPlanBlockInsertIndex(aiMsg.content);
    aiMsg.content.splice(idx, 0, block);
  }
  reorderPlanBlockAfterThink(aiMsg);
}

function flushPendingPlanBlock(aiMsg: Message | undefined) {
  if (!aiMsg?.pendingPlanBlock) {
    if (aiMsg) reorderPlanBlockAfterThink(aiMsg);
    return;
  }
  ensurePlanBlockInContent(aiMsg, aiMsg.pendingPlanBlock);
}

function resolvePlanBlock(aiMsg: Message): ContentBlock {
  return (
    aiMsg.content.find((b) => b.type === "plan") ??
    aiMsg.pendingPlanBlock ??
    createEmptyPlanBlock()
  );
}

/** 解析并 upsert 计划面板块（type=plan）。仅在版本不回退时更新，保证进度单调推进。 */
function upsertPlanBlock(aiMsg: Message | undefined, payload: unknown) {
  if (!aiMsg?.taskEngine) return;
  const parsed = parsePlanSnapshot(payload);
  if (!parsed) return;
  const { planItems: norm, planVersion: version, runStatus, awaitingUser } =
    parsed;

  const block = resolvePlanBlock(aiMsg);
  if (!block.planTimeline) block.planTimeline = [];
  if (version >= (block.planVersion ?? 0)) {
    block.planItems = norm;
    block.planVersion = version;
    if (runStatus) block.planRunStatus = runStatus;
    block.planAwaitingUser = awaitingUser;
  }
  ensurePlanBlockInContent(aiMsg, block);
}

/** 消费 agent_flow：即时改步骤状态 + 追加时间线（不落独立气泡）。 */
function upsertAgentFlow(aiMsg: Message | undefined, payload: unknown) {
  if (!aiMsg?.taskEngine) return;
  const block = resolvePlanBlock(aiMsg);
  applyAgentFlowEvent(block, payload);
  ensurePlanBlockInContent(aiMsg, block);
  const ev =
    typeof payload === "string"
      ? (() => {
          try {
            return JSON.parse(payload);
          } catch {
            return null;
          }
        })()
      : payload;
  if (ev && typeof ev === "object") {
    const name = String((ev as any).event ?? "");
    if (name === "drain.paused") planPanelPaused.value = true;
    if (name === "drain.resumed" || name === "drain.cancelled" || name === "drain.completed") {
      planPanelPaused.value = false;
    }
  }
}

/** 工人旁路输出：挂到计划面板对应步骤下。 */
function upsertWorkerOutput(aiMsg: Message | undefined, payload: unknown) {
  if (!aiMsg?.taskEngine) return;
  const block = resolvePlanBlock(aiMsg);
  if (!block.planWorkers) block.planWorkers = [];
  applyWorkerOutput(block, payload);
  ensurePlanBlockInContent(aiMsg, block);
}

async function renderMarkdownWithMermaid(textBlock: {
  value: string;
  markdown?: string;
}) {
  const mermaidRegex = /```mermaid\n([\s\S]*?)```/g;
  let tempHtml = textBlock.value;
  const replacementQueue: { original: string; replacement: string }[] = [];
  let match: RegExpExecArray | null;
  mermaidRegex.lastIndex = 0;
  while ((match = mermaidRegex.exec(textBlock.value)) !== null) {
    const originalBlock = match[0];
    const code = match[1].trim();
    let svg: string | null = null;

    if (!mermaidSvgCache.has(code)) {
      try {
        const { svg: newSvg } = await mermaid.render(
          `mermaid-${uuidv4()}`,
          code
        );
        svg = newSvg;
        mermaidSvgCache.set(code, newSvg);
      } catch (e: any) {
        console.error("Mermaid rendering failed:", e);
        svg = `<pre>Mermaid rendering failed: ${e.message}</pre>`;
      }
    } else {
      svg = mermaidSvgCache.get(code)!;
    }
    replacementQueue.push({
      original: originalBlock,
      replacement: svg,
    });
  }
  replacementQueue.forEach((item) => {
    tempHtml = tempHtml.replace(item.original, item.replacement);
  });

  textBlock.markdown = md.render(tempHtml);
}

/** 流结束后解析正文中的 present-json 围栏，拆成 markdown / 图片 / 音视频 / iframe 块。 */
async function finalizeRichPresentationForAiMessage(aiIdx: number) {
  const msg = messages.value[aiIdx];
  if (!msg?.content?.length) return;

  for (let i = 0; i < msg.content.length; i++) {
    const b = msg.content[i];
    if (b.type !== "markdown" || contentBlockIsAuxMarkdown(b)) continue;

    const pieces = splitMarkdownByPresentFences(b.value);
    const unchanged =
      pieces.length === 1 &&
      pieces[0].kind === "markdown" &&
      pieces[0].text === b.value;
    if (unchanged) continue;

    const replacements: ContentBlock[] = [];
    for (const p of pieces) {
      if (p.kind === "markdown") {
        if (!p.text.trim()) continue;
        replacements.push({
          type: "markdown",
          value: p.text,
          markdown: "",
        });
      } else if (p.kind === "image") {
        replacements.push({
          type: "image",
          value: p.src,
          caption: p.caption,
        });
      } else if (p.kind === "video") {
        replacements.push({
          type: "video",
          value: p.src,
          caption: p.caption,
          poster: p.poster,
        });
      } else if (p.kind === "audio") {
        replacements.push({
          type: "audio",
          value: p.src,
          caption: p.caption,
        });
      } else if (p.kind === "embed") {
        replacements.push({
          type: "embed",
          value: p.src,
          caption: p.caption,
        });
      }
    }

    if (replacements.length === 0) continue;

    for (const nb of replacements) {
      if (nb.type === "markdown") await renderMarkdownWithMermaid(nb);
    }

    msg.content.splice(i, 1, ...replacements);
    i += replacements.length - 1;
  }
}

/** 流结束后解析正文中的 interaction-json 围栏，渲染可勾选/单选卡片。 */
async function finalizeInteractionCardsForAiMessage(aiIdx: number) {
  const msg = messages.value[aiIdx];
  if (!msg?.content?.length) return;

  for (let i = 0; i < msg.content.length; i++) {
    const b = msg.content[i];
    if (b.type !== "markdown" || contentBlockIsAuxMarkdown(b)) continue;

    const pieces = splitMarkdownByInteractionFences(b.value);
    const unchanged =
      pieces.length === 1 &&
      pieces[0].kind === "markdown" &&
      pieces[0].text === b.value;
    if (unchanged) continue;

    const replacements: ContentBlock[] = [];
    for (const p of pieces) {
      if (p.kind === "markdown") {
        if (!p.text.trim()) continue;
        replacements.push({
          type: "markdown",
          value: p.text,
          markdown: "",
        });
      } else {
        replacements.push({
          type: "interaction",
          value: "",
          markdown: "",
          interactionSpec: p.spec,
          interactionBlockId: uuidv4(),
          interactionConsumed: false,
        });
      }
    }

    if (replacements.length === 0) continue;

    for (const nb of replacements) {
      if (nb.type === "markdown") await renderMarkdownWithMermaid(nb);
      if (
        nb.type === "interaction" &&
        nb.interactionSpec?.intro?.trim()
      ) {
        nb.markdown = md.render(nb.interactionSpec.intro);
      }
    }

    msg.content.splice(i, 1, ...replacements);
    i += replacements.length - 1;
  }
}

/**
 * 从正文里的 `- [ ]` / `□` 清单<strong>自动推断</strong>交互卡片（无需 interaction-json）。
 */
async function finalizeInferredInteractionsForAiMessage(aiIdx: number) {
  const msg = messages.value[aiIdx];
  if (!msg?.content?.length) return;

  for (let i = 0; i < msg.content.length; i++) {
    const b = msg.content[i];
    if (b.type !== "markdown" || contentBlockIsAuxMarkdown(b)) continue;

    const pieces = splitMarkdownByInferredChecklistsAndMcq(b.value);
    const unchanged =
      pieces.length === 1 &&
      pieces[0].kind === "markdown" &&
      pieces[0].text === b.value;
    if (unchanged) continue;

    const replacements: ContentBlock[] = [];
    for (const p of pieces) {
      if (p.kind === "markdown") {
        if (!p.text.trim()) continue;
        replacements.push({
          type: "markdown",
          value: p.text,
          markdown: "",
        });
      } else {
        replacements.push({
          type: "interaction",
          value: "",
          markdown: "",
          interactionSpec: p.spec,
          interactionBlockId: uuidv4(),
          interactionConsumed: false,
        });
      }
    }

    if (replacements.length === 0) continue;

    for (const nb of replacements) {
      if (nb.type === "markdown") await renderMarkdownWithMermaid(nb);
      if (
        nb.type === "interaction" &&
        nb.interactionSpec?.intro?.trim()
      ) {
        nb.markdown = md.render(nb.interactionSpec.intro);
      }
    }

    msg.content.splice(i, 1, ...replacements);
    i += replacements.length - 1;
  }
}

function handleInteractionSubmit(payload: {
  blockId: string;
  summaryText: string;
}) {
  for (const m of messages.value) {
    if (m.role !== "ai") continue;
    const b = m.content.find(
      (x) =>
        (x.type === "interaction" &&
          x.interactionBlockId === payload.blockId) ||
        (x.type === "question" && x.questionBlockId === payload.blockId)
    );
    if (b) {
      if (b.type === "interaction") b.interactionConsumed = true;
      if (b.type === "question") b.questionConsumed = true;
      break;
    }
  }
  inputMessage.value = payload.summaryText.trim();
  message.success("已填入输入框，可修改后发送");
  nextTick(() => messageListRef.value?.scrollToBottom());
}

// ===== 会话持久化：按 Agent 保存 / 恢复对话，刷新后不丢失 =====
const SESSION_PREFIX = "chat:session:";
const RUN_META_PREFIX = "chat:run:";

const persistRunMeta = (sessionId: string, runId: string, lastSeq = 0) => {
  if (!sessionId || !runId) return;
  try {
    localStorage.setItem(
      RUN_META_PREFIX + sessionId,
      JSON.stringify({ runId, lastSeq })
    );
  } catch {
    /* ignore */
  }
};

const loadRunMeta = (sessionId: string): { runId: string; lastSeq: number } | null => {
  if (!sessionId) return null;
  try {
    const raw = localStorage.getItem(RUN_META_PREFIX + sessionId);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o?.runId) return null;
    return { runId: String(o.runId), lastSeq: Number(o.lastSeq) || 0 };
  } catch {
    return null;
  }
};

const clearRunMeta = (sessionId: string) => {
  if (!sessionId) return;
  try {
    localStorage.removeItem(RUN_META_PREFIX + sessionId);
  } catch {
    /* ignore */
  }
};

const getAgentId = (a: any): string =>
  String(a?.projectId ?? a?.id ?? a?.agentId ?? a?.name ?? "");
const sessionKey = (a: any) => `${SESSION_PREFIX}${getAgentId(a)}`;

const buildWelcomeMessage = (): any => ({
  role: "ai",
  content: [
    {
      type: "text",
      value: `你好！我是${props.currentAgent?.name}，有什么可以帮你的吗？`,
    },
  ],
  time: new Date().toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  }),
  isAiCompleted: true,
});

const resetTransientState = () => {
  stopResumableAttach();
  isAiResponding.value = false;
  uploadedFileIds.value = [];
  imageList.value = [];
  fileUploadSessionIds.clear();
  userMessageHistory.value = [];
  historyIndex.value = -1;
  displayedFiles.value = [];
  backendRunId.value = null;
};

const persistSession = () => {
  const a = props.currentAgent;
  if (!a || !getAgentId(a)) return;
  try {
    localStorage.setItem(
      sessionKey(a),
      JSON.stringify({ chatId: chatId.value, messages: messages.value })
    );
  } catch (e) {
    // 存储不可用 / 超出配额时忽略
  }
};

/** 后端 OpenAIMessage（{role, content}）→ 前端消息块；system/工具消息不展示 */
const convertBackendHistory = (msgs: any[]): any[] => {
  const out: any[] = [];
  for (const m of msgs || []) {
    const role = String(m?.role ?? m?.Role ?? "").toLowerCase();
    const content = m?.content ?? m?.Content ?? "";
    if (!content || (role !== "user" && role !== "assistant")) continue;
    const text = String(content);
    out.push({
      role: role === "assistant" ? "ai" : "user",
      content:
        role === "assistant"
          ? [{ type: "markdown", value: text, markdown: md.render(text) }]
          : [{ type: "text", value: text }],
      time: "",
      isAiCompleted: true,
    });
  }
  return out;
};

/** 云端恢复：按 userId+projectId 找该 Agent 最近会话并拉回历史（换设备/清缓存场景） */
const restoreFromBackend = async (a: any): Promise<boolean> => {
  const userId = localStorage.getItem("userId");
  const projectId = a?.projectId;
  if (!userId || !projectId) return false;
  try {
    const listRes: any = await agent.chat.getUserSessions(userId);
    const sessions: any[] = listRes?.data || [];
    const target = sessions.find((s) => s.projectId === projectId);
    if (!target?.chatId) return false;

    const histRes: any = await agent.chat.getHistory(target.chatId);
    const restored = convertBackendHistory(histRes?.data || []);
    if (restored.length === 0) return false;

    chatId.value = target.chatId;
    messages.value = normalizeLoadedMessages(restored);
    persistSession(); // 回写 localStorage，下次走快路径
    nextTick(() => messageListRef.value?.scrollToBottom());
    return true;
  } catch (e) {
    console.warn("云端会话恢复失败（回退新会话）:", e);
    return false;
  }
};

/**
 * 会话内容以后台数据库为准同步；localStorage 只承担两个角色：
 *   ① 秒开——先渲染缓存避免白屏；② 断网兜底——后台不可达时仍能看到上次内容。
 * 流程：渲染缓存（若有）→ 接续在跑任务 → 无任务在跑则拉后台权威历史覆盖缓存。
 * 这样换设备/多端修改/后台落库的最终稿都会同步到页面，不再被旧缓存挡住。
 */
const restoreOrInitForAgent = async (a: any) => {
  resetTransientState();

  // ① 秒开：本地缓存先上屏（不作为最终事实）
  let cachedChatId: string | null = null;
  let renderedFromCache = false;
  try {
    const raw = a ? localStorage.getItem(sessionKey(a)) : null;
    if (raw) {
      const data = JSON.parse(raw);
      if (data && Array.isArray(data.messages) && data.messages.length > 0) {
        // 把可能被中断的流式消息标记为已完成，避免刷新后卡在“生成中”
        data.messages.forEach((m: any) => {
          if (m && m.role === "ai") m.isAiCompleted = true;
        });
        cachedChatId = data.chatId || null;
        chatId.value = data.chatId || uuidv4();
        messages.value = normalizeLoadedMessages(data.messages);
        renderedFromCache = true;
        nextTick(() => messageListRef.value?.scrollToBottom());
      }
    }
  } catch (e) {
    // 缓存解析失败则当无缓存处理
  }

  if (renderedFromCache && cachedChatId) {
    // ② 后台可能有任务在跑（切走时没断执行）：优先接续直播帧
    await maybeResumeRunningTask();
    // ③ 无任务在跑：从后台拉权威历史覆盖本地缓存（多端同步的关键一步）
    if (!isAiResponding.value) {
      await refreshSessionFromBackend(cachedChatId);
    }
    return;
  }

  // 无缓存（换设备/清缓存）：从后端按用户找回最近会话
  if (await restoreFromBackend(a)) {
    await maybeResumeRunningTask();
    return;
  }
  // 都没有：全新会话（新 chatId 不可能有在跑任务，无需接续检查）
  chatId.value = uuidv4();
  messages.value = a && a.name ? [buildWelcomeMessage()] : [];
};

/**
 * 用后台数据库中的会话历史刷新当前页面（缓存可能过时：另一台设备聊过 / 后端落库了最终稿）。
 * 后台为空时不动本地内容（可能是尚未产生 DB 记录的全新会话；也避免误清用户可见内容）。
 */
const refreshSessionFromBackend = async (sessionId: string) => {
  try {
    const histRes: any = await agent.chat.getHistory(sessionId);
    const restored = convertBackendHistory(histRes?.data || []);
    if (restored.length === 0) return;

    // 只在「条数变化」时覆盖（另一端聊出了新内容 / 内容被删）：
    // 条数相同不动本地——DB 里图片只存文本锚点，同数量覆盖会把本地图片块降级成文字。
    const current = messages.value.filter(
      (m: any) => m?.role === "user" || (m?.role === "ai" && !isWelcomeMessage(m))
    );
    if (restored.length === current.length) return;

    messages.value = normalizeLoadedMessages(restored);
    persistSession();
    nextTick(() => messageListRef.value?.scrollToBottom());
  } catch (e) {
    // 后台不可达：保留缓存内容（断网兜底），不打扰用户
  }
};

/** 是否为本地生成的欢迎语消息（后台历史里没有它，比对时要剔除） */
const isWelcomeMessage = (m: any) =>
  Array.isArray(m?.content) &&
  m.content.length === 1 &&
  typeof m.content[0]?.value === "string" &&
  m.content[0].value.startsWith("你好！我是");

// 对话内容变化时（防抖）持久化当前会话
let sessionSaveTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  messages,
  () => {
    if (sessionSaveTimer) clearTimeout(sessionSaveTimer);
    sessionSaveTimer = setTimeout(persistSession, 500);
  },
  { deep: true }
);

// ===== 常驻订阅通道 + 无损续看协议 =====
// 与对话流（POST+SSE，请求级）分开：订阅是 GET 长连接，进入会话即建立、常驻。
// 后端执行与连接已解耦：用户切走后任务照跑，每一帧都写入服务端「运行帧日志」并分配单调序号。
//
// 页面重进的无损续看流程：
//   ① 建立订阅通道，期间到达的带序号直播帧先入队（不渲染，防止乱序）；
//   ② 调 ReplayRun 取回该任务已产出的全部历史帧，按序号渲染——补上"错过的前半段"；
//   ③ 放行队列并衔接后续直播帧，凭"只渲染序号更大的帧"去重，不重不漏；
//   ④ 序号跳跃 / 日志截断说明有缺帧，终稿帧（proactive）到达时用权威内容替换正文兜底。
//
// EventSource 断线自动重连，服务端重启后也能自动恢复。
let proactiveSource: EventSource | null = null;
/** 续看模式下正在被帧填充的 AI 消息下标；null = 非续看模式 */
let liveAttachIndex: number | null = null;
/** 已渲染的最大帧序号：重放与直播两条通路共用，保证同一帧只渲染一次 */
let lastRenderedSeq = 0;
/** 是否检测到缺帧（序号跳跃 / 日志截断）：true 时终稿到达后替换正文兜底 */
let frameGapDetected = false;
/** 重放请求是否进行中：进行中到达的直播帧入队，重放完成后按序放行 */
let replayInFlight = false;
/** 重放期间暂存的直播帧队列 */
let queuedLiveFrames: { seq: number; data: string }[] = [];

const THINKING_PLACEHOLDER = "AI正在思考...";

const isStalePlaceholderMessage = (m: any) =>
  m &&
  m.role === "ai" &&
  Array.isArray(m.content) &&
  m.content.length === 1 &&
  m.content[0]?.value === THINKING_PLACEHOLDER;

/** 退出续看模式并复位协议状态（任务收尾 / 切换会话时调用） */
const resetLiveAttachState = () => {
  liveAttachIndex = null;
  lastRenderedSeq = 0;
  frameGapDetected = false;
  replayInFlight = false;
  queuedLiveFrames = [];
};

/**
 * 找到（或补建）续看模式的目标气泡：
 * 末尾若是刷新残留的"AI正在思考..."占位气泡则直接接管，否则新建一个。
 */
const ensureLiveAttachTarget = () => {
  const last = messages.value[messages.value.length - 1];
  if (isStalePlaceholderMessage(last)) {
    last.isAiCompleted = false;
  } else {
    messages.value.push({
      role: "ai",
      content: [{ type: "text", value: THINKING_PLACEHOLDER }],
      time: new Date().toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      isAiCompleted: false,
      taskEngine: taskEngineMode.value,
    });
  }
  liveAttachIndex = messages.value.length - 1;
  isAiResponding.value = true;
};

/**
 * 把一帧执行产出（DataFlowDTO 的 JSON 原文）渲染进续看目标气泡。
 * 重放帧与直播帧共用本函数，保证两条通路渲染结果完全一致。
 */
const renderRunFrameData = (frameJson: string) => {
  if (liveAttachIndex == null) return;
  const m = messages.value[liveAttachIndex];
  if (!m) return;

  let frame: any = null;
  try {
    frame = JSON.parse(frameJson);
  } catch {
    return;
  }
  const type = frame?.Type;
  const content = String(frame?.Content ?? "");
  if (!type) return;

  const blocks = m.content;
  const pushOrReplacePlaceholder = (b: any) => {
    if (blocks.length === 1 && blocks[0].value === THINKING_PLACEHOLDER) {
      blocks.splice(0, 1, b);
    } else {
      blocks.push(b);
    }
  };

  if (type === "plan") {
    upsertPlanBlock(m, content);
  } else if (type === "agent_flow") {
    upsertAgentFlow(m, content);
  } else if (type === "worker_output") {
    upsertWorkerOutput(m, content);
  } else if (type === "run_status") {
    const st = content.toLowerCase();
    if (st === "failed" || st === "canceled" || st === "interrupted") {
      const tip =
        st === "failed"
          ? "任务执行失败，请检查模型服务是否可达后重试。"
          : st === "canceled"
            ? "任务已取消。"
            : "任务被中断。";
      if (blocks.length === 1 && blocks[0].value === THINKING_PLACEHOLDER) {
        pushOrReplacePlaceholder({
          type: "markdown",
          value: tip,
          markdown: md.render(tip),
        });
      }
      m.isAiCompleted = true;
    }
  } else if (type === "think") {
    const last = blocks[blocks.length - 1];
    if (last?.type === "think" && !last.isCollapse) {
      last.value += content;
    } else {
      pushOrReplacePlaceholder({
        type: "think",
        value: content,
        isCollapse: false,
        contentKey: uuidv4(),
      });
    }
    flushPendingPlanBlock(m);
  } else if (type === "text") {
    const last = blocks[blocks.length - 1];
    if (last?.type === "markdown") {
      last.value += content;
      last.markdown = md.render(last.value);
    } else {
      pushOrReplacePlaceholder({
        type: "markdown",
        value: content,
        markdown: md.render(content),
      });
    }
  } else if (type === "question") {
    pushOrReplacePlaceholder({
      type: "question",
      value: content.trim(),
      questionBlockId: uuidv4(),
      questionConsumed: false,
      questionSubmitEarly: true,
    });
  } else if (type === "Error" || type === "error") {
    let errText = content || "执行错误";
    if (/Insufficient Balance/i.test(errText)) {
      errText = "模型服务余额不足，请充值或更换 API Key 后重试。";
    } else if (/没有正确答复|连接尝试失败|10060|ECONNREFUSED/i.test(errText)) {
      errText = "无法连接基座模型服务，请确认模型地址可达后重试。";
    }
    pushOrReplacePlaceholder({
      type: "markdown",
      value: errText,
      markdown: md.render(errText),
    });
    m.isAiCompleted = true;
    resetLiveAttachState();
    isAiResponding.value = false;
  }
};

/**
 * 按序号渲染一帧：只渲染比已渲染序号更大的帧（重放与直播重叠时天然去重）；
 * 序号出现跳跃说明中间有帧没拿到，标记缺帧，等终稿兜底。
 */
const renderSequencedFrame = (seq: number, data: string) => {
  if (!Number.isFinite(seq) || seq <= lastRenderedSeq) return;
  if (lastRenderedSeq > 0 && seq > lastRenderedSeq + 1) {
    frameGapDetected = true;
  }
  lastRenderedSeq = seq;
  renderRunFrameData(data);
};

/** 从后端记忆全量同步消息列表（定时唤醒等场景：订阅帧丢失时的兜底） */
const syncHistoryFromBackend = async () => {
  if (!chatId.value) return;
  try {
    const histRes: any = await agent.chat.getHistory(chatId.value);
    const restored = convertBackendHistory(histRes?.data || []);
    if (restored.length > 0) {
      messages.value = normalizeLoadedMessages(restored);
      persistSession();
      nextTick(() => messageListRef.value?.scrollToBottom());
    }
  } catch {
    // 同步失败静默，不影响主流程
  }
};

/**
 * 外部触发的后台执行（定时 WakeUp 等）到达订阅通道时：
 * 立即创建/接管气泡，不等待 ReplayRun 返回（避免任务已结束导致帧被丢弃）。
 */
const beginExternalRunAttach = () => {
  if (isAiResponding.value || liveAttachIndex != null) return;
  ensureLiveAttachTarget();
};

const handleSubscriptionFrame = (raw: string) => {
  let frame: any = null;
  try {
    frame = JSON.parse(raw);
  } catch {
    return;
  }
  const type = frame?.Type ?? frame?.type;
  if (!type) return;

  // —— 带序号的直播帧（观察窗口不在时后端回落到订阅通道）——
  if (type === "run_frame" || type === "Run_Frame") {
    const seq = Number(frame?.Seq ?? frame?.seq ?? 0);
    const data = String(frame?.Data ?? frame?.data ?? "");
    if (!data) return;

    if (replayInFlight) {
      // 重放进行中：先入队，重放完成后按序放行，避免新旧帧交错
      queuedLiveFrames.push({ seq, data });
    } else if (liveAttachIndex == null) {
      queuedLiveFrames.push({ seq, data });
      // 定时唤醒等外部执行：先建气泡再接帧，避免 ReplayRun 时任务已结束丢帧
      beginExternalRunAttach();
      void maybeResumeRunningTask();
    } else {
      renderSequencedFrame(seq, data);
      nextTick(() => messageListRef.value?.scrollToBottom());
    }
    return;
  }

  // —— 收尾帧：任务在后台执行完毕，Content 是权威终稿 ——
  if (type === "proactive" || type === "Proactive") {
    const content = String(frame?.Content ?? frame?.content ?? "");
    if (liveAttachIndex != null && messages.value[liveAttachIndex]) {
      const m = messages.value[liveAttachIndex];
      if (frameGapDetected || !content) {
        // 缺帧或终稿为空：从记忆层拉权威结果
        if (content) {
          const thinkBlocks = m.content.filter((b: any) => b.type === "think");
          thinkBlocks.forEach((b: any) => (b.isCollapse = true));
          m.content = [
            ...thinkBlocks,
            { type: "markdown", value: content, markdown: md.render(content) },
          ];
        } else {
          void syncHistoryFromBackend();
        }
      }
      m.isAiCompleted = true;
      resetLiveAttachState();
      isAiResponding.value = false;
    } else if (content) {
      // 非续看（定时任务产出等主动消息）：渲染为新的完整 AI 消息
      messages.value.push({
        role: "ai",
        content: [{ type: "markdown", value: content, markdown: md.render(content) }],
        time: new Date().toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isAiCompleted: true,
      });
      persistSession();
    } else {
      // 终稿帧为空（极端情况）：从记忆同步
      void syncHistoryFromBackend();
    }
    nextTick(() => messageListRef.value?.scrollToBottom());
    return;
  }
};

/** 回退后端无 Subscribe 接口：不再建立常驻 EventSource */
const openProactiveSubscription = () => {
  if (proactiveSource) {
    proactiveSource.close();
    proactiveSource = null;
  }
  resetLiveAttachState();
};

/**
 * 页面重进 / 切换会话后的任务接续：若存在未完成的 AgentRun，经 AgentRun/Stream 续订。
 */
const attachResumableRun = (runId: string, fromSeq = 0, targetIndex?: number) => {
  stopResumableAttach();
  if (targetIndex != null && messages.value[targetIndex]) {
    liveAttachIndex = targetIndex;
    messages.value[targetIndex].isAiCompleted = false;
    isAiResponding.value = true;
  } else {
    ensureLiveAttachTarget();
  }
  lastRenderedSeq = fromSeq;
  backendRunId.value = runId;

  void resumableRun.start(
    runId,
    {
      onFrame: (frameJson, seq) => {
        persistRunMeta(chatId.value, runId, seq);
        renderSequencedFrame(seq, frameJson);
        nextTick(() => messageListRef.value?.scrollToBottom());
      },
      onStatus: (status) => {
        if (liveAttachIndex != null && messages.value[liveAttachIndex]) {
          const m = messages.value[liveAttachIndex];
          m.isAiCompleted = true;
          const st = status.toLowerCase();
          if (st === "failed" || st === "interrupted" || st === "canceled") {
            const tip =
              st === "failed"
                ? "任务执行失败，请检查模型服务是否可达后重试。"
                : st === "canceled"
                  ? "任务已取消。"
                  : "任务被中断，可刷新后继续或重试。";
            const hasBody = m.content.some(
              (b) =>
                (b.type === "markdown" || b.type === "text") &&
                b.value &&
                b.value !== THINKING_PLACEHOLDER
            );
            if (!hasBody) {
              m.content = [
                { type: "markdown", value: tip, markdown: md.render(tip) },
              ];
            }
          }
        }
        isAiResponding.value = false;
        resetLiveAttachState();
        clearRunMeta(chatId.value);
        backendRunId.value = null;
        stopResumableAttach();
        persistSession();
        const st = status.toLowerCase();
        if (st === "failed" || st === "interrupted" || st === "canceled") {
          void syncHistoryFromBackend();
        }
      },
      onError: (err) => console.warn("AgentRun 续订重连:", err),
    },
    fromSeq
  );
};

const stopResumableAttach = () => {
  resumableRun.stop();
  resetLiveAttachState();
};

const maybeResumeRunningTask = async () => {
  if (!chatId.value) return;

  const meta = loadRunMeta(chatId.value);
  if (meta?.runId) {
    try {
      const res: any = await run.status(meta.runId);
      const st = String(res?.data?.status ?? res?.data?.Status ?? "").toLowerCase();
      if (st === "running" || st === "pending") {
        attachResumableRun(meta.runId, meta.lastSeq ?? 0);
        return;
      }
      if (st === "completed") {
        clearRunMeta(chatId.value);
        await syncHistoryFromBackend();
        return;
      }
      clearRunMeta(chatId.value);
    } catch (e) {
      console.warn("查询运行状态失败:", e);
    }
  }

  resetLiveAttachState();
  const last = messages.value[messages.value.length - 1];
  if (isStalePlaceholderMessage(last)) {
    last.isAiCompleted = true;
    isAiResponding.value = false;
  }
};

// 生命周期
onMounted(() => {
  const pid = props.currentAgent?.projectId;
  if (pid) {
    agent.mcp.warmup({ projectId: pid }).catch((err) => {
      console.warn("MCP 预热（可忽略）:", err);
    });
  }

  // 进入页面时若已选中 Agent，恢复其历史会话
  if (props.currentAgent) {
    restoreOrInitForAgent(props.currentAgent);
  }
  // 初始化mermaid
  mermaid.initialize({
    startOnLoad: false,
    theme: "default",
    securityLevel: "loose",
    fontFamily: "sans-serif",
  });

  // 拖拽事件监听
  document.addEventListener("dragenter", handleDragEnter);
  document.addEventListener("dragleave", handleDragLeave);
  document.addEventListener("dragover", handleDragOver);
  document.addEventListener("drop", handleDrop);
});

onUnmounted(() => {
  // 离开页面前保存当前会话
  if (sessionSaveTimer) clearTimeout(sessionSaveTimer);
  persistSession();

  // 清理定时器和控制器
  if (currentTimeoutId) clearTimeout(currentTimeoutId);
  if (currentController) currentController.abort();
  stopResumableAttach();

  // 关闭主动消息订阅
  if (proactiveSource) {
    proactiveSource.close();
    proactiveSource = null;
  }

  // 移除拖拽事件监听
  document.removeEventListener("dragenter", handleDragEnter);
  document.removeEventListener("dragleave", handleDragLeave);
  document.removeEventListener("dragover", handleDragOver);
  document.removeEventListener("drop", handleDrop);
});

const handleReopenDocument = (docId: string) => {
  const docToOpen = documents.value.find((doc) => doc.id === docId);
  if (docToOpen) {
    console.log("重新打开文档-main:", docToOpen);
    emit("reopen-document", docToOpen);
  }
};

const handleStartSpeech = (textToSpeak: string) => {
  if ("speechSynthesis" in window) {
    // 确保在开始新的播报前停止所有正在进行的播报
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(textToSpeak);

    utterance.lang = "zh-CN";

    // 设置语速和音调
    utterance.rate = 1.6; // 语速 (0.1 到 10)
    utterance.pitch = 0.8; // 音调 (0 到 2)

    window.speechSynthesis.speak(utterance);
  } else {
    message.error("当前浏览器不支持语音播报功能。");
    console.error("当前浏览器不支持 Web Speech Synthesis API.");
  }
};

// 监听Agent变化：切换到新 Agent 时恢复其历史会话（无历史则新建）
watch(
  () => props.currentAgent,
  (newValue, oldValue) => {
    if (newValue && getAgentId(newValue) !== getAgentId(oldValue)) {
      restoreOrInitForAgent(newValue);
    }
  }
);

// 消息相关方法
const scrollToBottom = () => {
  messageListRef.value?.scrollToBottom();
};

const clearMessages = () => {
  Modal.confirm({
    title: "确认清空",
    content: "确定要清空当前对话吗？",
    okText: "确定",
    cancelText: "取消",
    onOk: () => {
      // 同步删除后端持久化会话，避免换设备时把已清空的会话又恢复回来
      const oldChatId = chatId.value;
      if (oldChatId) {
        agent.chat.deleteSession(oldChatId).catch(() => {
          /* 删除失败不阻塞清空操作 */
        });
      }
      messages.value = [];
      // 清空时，重新创建初始消息，注意其新的数据结构
      messages.value.push({
        role: "ai",
        content: [
          {
            type: "text",
            value: `你好！我是${props.currentAgent.name}，有什么可以帮你的吗？`,
          },
        ],
        time: new Date().toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isAiCompleted: true,
      });
      uploadedFileIds.value = [];
      imageList.value = [];
      fileUploadSessionIds.clear();
      userMessageHistory.value = [];
      displayedFiles.value = [];
      chatId.value = uuidv4();
      backendRunId.value = null;
      clearRunMeta(oldChatId);
      scrollToBottom();
    },
  });
};

/** 切换到某条历史会话：以数据库历史为准重建当前对话 */
const switchToSession = async (sessionId: string) => {
  if (!sessionId || sessionId === chatId.value) return;
  if (isAiResponding.value) {
    message.warning("请等待当前回复结束后再切换会话");
    return;
  }
  try {
    const histRes: any = await agent.chat.getHistory(sessionId);
    const restored = convertBackendHistory(histRes?.data || []);
    resetTransientState();
    chatId.value = sessionId;
    messages.value = restored.length > 0 ? normalizeLoadedMessages(restored) : [buildWelcomeMessage()];
    persistSession();
    await maybeResumeRunningTask();
    nextTick(() => messageListRef.value?.scrollToBottom());
    message.success("已切换会话");
  } catch (e) {
    message.error("加载会话失败");
  }
};

/** 新建会话：保留旧会话（不删库），仅开一个新的对话上下文 */
const startNewSession = () => {
  if (isAiResponding.value) {
    message.warning("请等待当前回复结束后再新建会话");
    return;
  }
  resetTransientState();
  chatId.value = uuidv4();
  messages.value = [buildWelcomeMessage()];
  persistSession();
  nextTick(() => messageListRef.value?.scrollToBottom());
};

/** 历史抽屉里删除了某会话：若删的是当前会话，则本地一并重置为新会话 */
const handleSessionDeleted = (deletedId: string) => {
  if (deletedId === chatId.value) {
    resetTransientState();
    chatId.value = uuidv4();
    messages.value = [buildWelcomeMessage()];
    persistSession();
  }
};

/** 导出/复制当前对话（跳过欢迎语等空内容由序列化层自行降级处理） */
const handleExport = async (format: "markdown" | "text" | "copy") => {
  const payload = messages.value as unknown as ExportMessage[];
  const agentName = props.currentAgent?.name;
  if (!payload || payload.length === 0) {
    message.warning("当前没有可导出的对话");
    return;
  }
  if (format === "copy") {
    const ok = await copyConversation(payload, { agentName, format: "markdown" });
    ok ? message.success("已复制到剪贴板") : message.error("复制失败");
    return;
  }
  try {
    exportConversationToFile(payload, { agentName, format });
    message.success("已开始下载");
  } catch (e) {
    message.error("导出失败");
  }
};

// 发送消息
const sendMessage = async () => {
  if (!inputMessage.value.trim() && uploadedFileIds.value.length === 0) {
    message.warn("请输入消息或上传文件。");
    return;
  }
  const userContent = inputMessage.value;
  await runChatStream(userContent);
};

const runChatStream = async (userContent: string) => {
  stopResumableAttach();
  // 每条用户消息对应一次新的工作流运行；勿复用上一轮 workflowRunId（否则审计表主键冲突）
  backendRunId.value = null;
  clearRunMeta(chatId.value);

  // 保存消息历史
  if (userContent.trim()) {
    if (userMessageHistory.value.length >= 5) {
      userMessageHistory.value.shift();
    }
    userMessageHistory.value.push(userContent);
    historyIndex.value = userMessageHistory.value.length;
  }

  inputMessage.value = "";
  await nextTick();
  isAiResponding.value = true;

  const userMessageContent = [];

  if (displayedFiles.value.length > 0) {
    displayedFiles.value.forEach((file) => {
      // 图片和文档类型的处理
      if (file.type.startsWith("image/")) {
        userMessageContent.push({
          type: "image",
          value: file.base64!,
        });
      } else {
        userMessageContent.push({
          type: "document",
          value: file.id,
          title: file.name,
        });
      }
    });
  }

  if (userContent.trim()) {
    userMessageContent.push({
      type: "text",
      value: userContent,
    });
  }

  if (userMessageContent.length > 0) {
    messages.value.push({
      role: "user",
      content: userMessageContent,
      time: new Date().toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
  }

  const aiContentBlocks: ContentBlock[] = [
    {
      type: "text",
      value: "AI正在思考...",
    },
  ];

  const isContinueIntent = (s: string) => {
    const t = s.trim();
    return t === "继续" || t.toLowerCase() === "continue";
  };

  let aiMessageIndex: number;
  if (isContinueIntent(userContent)) {
    const lastAiIdx = messages.value.findLastIndex((m) => m.role === "ai");
    if (lastAiIdx >= 0) {
      aiMessageIndex = lastAiIdx;
      const lastAi = messages.value[lastAiIdx];
      lastAi.isAiCompleted = false;
      lastAi.content = lastAi.content.filter((b) => b.type !== "notice");
    } else {
      aiMessageIndex =
        messages.value.push({
          role: "ai",
          content: aiContentBlocks,
          time: new Date().toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          isAiCompleted: false,
          taskEngine: taskEngineMode.value,
        }) - 1;
    }
  } else {
    aiMessageIndex =
      messages.value.push({
        role: "ai",
        content: aiContentBlocks,
        time: new Date().toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isAiCompleted: false,
        taskEngine: taskEngineMode.value,
      }) - 1;
  }

  scrollToBottom();

  // 发送请求
  // const postUrl = isTestVersion.value
  //   ? "/mock/ai-stream"
  //   : "/api/Chat/GetResponse";
  const postUrl = CHAT_STREAM_URL;
  // 多模态：图片附件以 base64 data URL 直传后端，作为 vision 分片发给具备视觉能力的模型
  const chatImages = displayedFiles.value
    .filter((f: any) => f.type?.startsWith("image/") && f.base64)
    .map((f: any) => f.base64 as string);
  const requestBody: Record<string, unknown> = {
    projectId: props.currentAgent?.projectId,
    chatId: chatId.value,
    // 会话按用户归档（跨设备同步的依据）；未登录为空，后端兼容
    userId: localStorage.getItem("userId") || undefined,
    content: userContent,
    fileIds: uploadedFileIds.value,
    images: chatImages,
    stream: true,
    resumable: true,
    taskEngine: taskEngineMode.value,
  };

  // 清空上传文件
  uploadedFileIds.value = [];
  displayedFiles.value = [];
  fileUploadSessionIds.clear();
  let isCompleted = false;
  streamStatus.clear();

  // 清理之前的请求
  if (currentController) {
    currentController.abort();
    currentController = null;
  }
  if (currentTimeoutId) {
    clearTimeout(currentTimeoutId);
    currentTimeoutId = null;
  }

  currentController = new AbortController();
  const signal = currentController.signal;

    let accumulatedText = "";

    try {
    const response = await fetch(postUrl, {
      method: "POST",
      headers: sseFetchHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(requestBody),
      signal: signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `HTTP error! status: ${response.status}, message: ${errorText}`
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error("Failed to get readable stream from response.");
    }
    const decoder = new TextDecoder("utf-8");

    // 设置超时：长任务不断开后台；超时后切到 AgentRun 续订
    currentTimeoutId = setTimeout(async () => {
      if (isCompleted || messages.value[aiMessageIndex]?.isAiCompleted) return;
      const rid = backendRunId.value;
      console.log("Chat SSE 等待超时，尝试 AgentRun 续订", rid);
      currentController?.abort();
      if (rid) {
        const meta = loadRunMeta(chatId.value);
        attachResumableRun(rid, meta?.lastSeq ?? 0, aiMessageIndex);
        return;
      }
      isCompleted = true;
      let textBlock = messages.value[aiMessageIndex].content.find(
        (block) => block.type === "markdown"
      );
      if (!textBlock) {
        textBlock = {
          type: "markdown",
          value: "",
          markdown: "",
        };
        messages.value[aiMessageIndex].content.push(textBlock);
      }
      if (textBlock.value.trim() === "AI正在思考...") {
        textBlock.value = "AI助手回复超时。请尝试更简单的问题或稍后重试。";
      } else {
        textBlock.value += "\n\n(回复超时结束)";
      }
      textBlock.markdown = md.render(textBlock.value);
      messages.value[aiMessageIndex].isAiCompleted = true;
      scrollToBottom();
    }, 600000); // 10分钟

    const appendPipelineInsightLine = (lineMd: string) => {
      const currentAiMessage = messages.value[aiMessageIndex];
      let block = currentAiMessage.content.find(
        (b) => b.type === "markdown" && b.contentKey === "__pipeline_insights__"
      );
      const line = lineMd.endsWith("\n") ? lineMd : lineMd + "\n";
      if (!block) {
        block = {
          type: "markdown",
          value: "**后端流水线**\n\n" + line,
          markdown: "",
          contentKey: "__pipeline_insights__",
        };
        currentAiMessage.content.splice(1, 0, block);
      } else {
        block.value += line;
      }
      block.markdown = md.render(block.value);
      scrollToBottom();
    };

    const handleStreamData = async (eventData: any) => {
      const ev = eventData as Record<string, unknown>;
      const contentType = eventData.Type ?? eventData.type;
      const contentPayload =
        (eventData.Content ?? eventData.content ?? eventData.Text ?? eventData.text ?? "") ||
        "";

      if (contentType === "run_meta") {
        const rid = String(contentPayload || "").trim();
        if (rid) {
          backendRunId.value = rid;
          persistRunMeta(chatId.value, rid, 0);
        }
        return;
      }

      const planRunId = readPlanTraceId(ev);
      if (planRunId) backendRunId.value = planRunId;

      const currentAiMessage = messages.value[aiMessageIndex];

      // Agent 自主规划：计划快照帧 → 渲染/更新任务计划面板
      if (contentType === "plan") {
        upsertPlanBlock(currentAiMessage, contentPayload);
        scrollToBottom();
        return;
      }
      if (contentType === "agent_flow") {
        upsertAgentFlow(currentAiMessage, contentPayload);
        scrollToBottom();
        return;
      }
      if (contentType === "worker_output") {
        upsertWorkerOutput(currentAiMessage, contentPayload);
        scrollToBottom();
        return;
      }
      if (contentType === "run_status") {
        const st = String(contentPayload || "").toLowerCase();
        if (st === "failed" || st === "canceled" || st === "interrupted") {
          const tip =
            st === "failed"
              ? "任务执行失败，请检查模型服务是否可达后重试。"
              : st === "canceled"
                ? "任务已取消。"
                : "任务被中断。";
          const thinkingOnly =
            currentAiMessage.content.length === 1 &&
            currentAiMessage.content[0]?.value === "AI正在思考...";
          if (thinkingOnly) {
            currentAiMessage.content.splice(0, 1, {
              type: "markdown",
              value: tip,
              markdown: md.render(tip),
            });
          }
          currentAiMessage.isAiCompleted = true;
          isCompleted = true;
          clearRunMeta(chatId.value);
          backendRunId.value = null;
        }
        scrollToBottom();
        return;
      }

      if (typeof contentType === "string" && contentType.startsWith("plan_")) {
        scrollToBottom();
        return;
      }
      if (
        contentType === "workflow_node_start" ||
        contentType === "workflow_node_end"
      ) {
        scrollToBottom();
        return;
      }
      if (contentType === "tool_start" || contentType === "tool_end") {
        scrollToBottom();
        return;
      }

      if (contentType === "knowledge_update_proposed") {
        notifyKnowledgeProposalSse(contentPayload);
        appendKnowledgeProposalLogBlock(contentPayload);
        scrollToBottom();
        return;
      }

      if (
        typeof contentType === "string" &&
        contentType.toLowerCase() === "interaction"
      ) {
        const spec = mapBackendInteractionPromptToSpec(
          eventData as Record<string, unknown>
        );
        if (spec) {
          const introMd =
            String(
              (eventData as Record<string, unknown>).Content ??
                (eventData as Record<string, unknown>).content ??
                ""
            ).trim() ||
            (spec.intro?.trim() ?? "");
          const block: ContentBlock = {
            type: "interaction",
            value: "",
            markdown: introMd ? md.render(introMd) : "",
            interactionSpec: spec,
            interactionBlockId: uuidv4(),
            interactionConsumed: false,
            interactionSubmitEarly: true,
          };
          if (
            currentAiMessage.content.length === 1 &&
            currentAiMessage.content[0].value === "AI正在思考..."
          ) {
            currentAiMessage.content.splice(0, 1, block);
          } else {
            currentAiMessage.content.push(block);
          }
        }
        scrollToBottom();
        return;
      }

      if (contentType === "question") {
        const questionText = String(contentPayload || "").trim();
        if (!questionText) {
          scrollToBottom();
          return;
        }

        // 标签切换：question 出现时收口前面未折叠的 think 段
        const tailBlk =
          currentAiMessage.content[currentAiMessage.content.length - 1];
        if (tailBlk?.type === "think" && !tailBlk.isCollapse) {
          tailBlk.isCollapse = true;
          if (!String(tailBlk.value || "").trim()) {
            tailBlk.value = "(无内容)";
          }
        }

        let questionBlock = currentAiMessage.content.find(
          (b) => b.type === "question" && !b.questionConsumed
        );

        if (questionBlock) {
          questionBlock.value = questionText;
        } else {
          questionBlock = {
            type: "question",
            value: questionText,
            questionBlockId: uuidv4(),
            questionConsumed: false,
            questionSubmitEarly: true,
          };
          if (
            currentAiMessage.content.length === 1 &&
            currentAiMessage.content[0].value === "AI正在思考..."
          ) {
            currentAiMessage.content.splice(0, 1, questionBlock);
          } else {
            currentAiMessage.content.push(questionBlock);
          }
        }

        scrollToBottom();
        return;
      }

      if (contentType === "notice") {
        const noticeText = String(contentPayload || "").trim();
        if (!noticeText) {
          scrollToBottom();
          return;
        }
        let noticeBlock = currentAiMessage.content.find(
          (b) => b.type === "notice"
        );
        if (!noticeBlock) {
          noticeBlock = { type: "notice", value: noticeText };
          currentAiMessage.content.push(noticeBlock);
        } else {
          noticeBlock.value = noticeText;
        }
        scrollToBottom();
        return;
      }

      // 工具完整结果：后端对模型做了截断，但把完整数据单独推来供前端完整展示（可折叠/复制/下载）
      if (contentType === "tool_result") {
        const full = String(contentPayload || "");
        if (!full) {
          scrollToBottom();
          return;
        }
        const toolName = String((ev.Name ?? ev.name ?? "") || "").trim();
        currentAiMessage.content.push({
          type: "tool_result",
          value: full,
          title: toolName || "工具返回",
        });
        scrollToBottom();
        return;
      }

      if (contentType === "Error" || contentType === "error") {
        let errText = String(contentPayload || "执行错误");
        // 上游常见错误转成可读提示
        if (/Insufficient Balance/i.test(errText)) {
          errText = "模型服务余额不足，请充值或更换 API Key 后重试。";
        } else if (/没有正确答复|连接尝试失败|Connection refused|ECONNREFUSED|10060/i.test(errText)) {
          errText = "无法连接基座模型服务，请确认模型地址可达后重试。";
        } else if (errText.length > 280) {
          try {
            const j = JSON.parse(errText);
            errText = String(j?.error?.message ?? j?.message ?? errText).slice(0, 280);
          } catch {
            errText = errText.slice(0, 280) + "…";
          }
        }
        let textBlock = currentAiMessage.content.find(
          (b) => b.type === "text" || b.type === "markdown"
        );
        if (!textBlock) {
          textBlock = { type: "markdown", value: errText, markdown: "" };
          currentAiMessage.content.push(textBlock);
        } else {
          textBlock.type = "markdown";
          textBlock.value =
            textBlock.value === "AI正在思考..."
              ? errText
              : `${textBlock.value}\n\n${errText}`;
        }
        textBlock.markdown = md.render(textBlock.value);
        currentAiMessage.isAiCompleted = true;
        isCompleted = true;
        clearRunMeta(chatId.value);
        backendRunId.value = null;
        scrollToBottom();
        return;
      }

      if (contentType && isPlanningOrPipelineDataType(contentType as string)) {
        const line = formatAgentSseInsightLine(ev);
        if (line) appendPipelineInsightLine(line);
        scrollToBottom();
        return;
      }

      const ssePk = readSsePresentationKind(eventData as Record<string, unknown>);
      if (
        contentType === "text" &&
        (ssePk === "image" ||
          ssePk === "video" ||
          ssePk === "audio" ||
          ssePk === "embed")
      ) {
        const url =
          readSseMediaUrl(eventData as Record<string, unknown>) ||
          contentPayload;
        const caption = readSseMediaCaption(eventData as Record<string, unknown>);
        if (!url) {
          scrollToBottom();
          return;
        }
        const mediaBlock: ContentBlock = {
          type: ssePk,
          value: url,
          caption: caption || undefined,
        };
        if (
          currentAiMessage.content.length === 1 &&
          currentAiMessage.content[0].value === "AI正在思考..."
        ) {
          currentAiMessage.content.splice(0, 1, mediaBlock);
        } else {
          currentAiMessage.content.push(mediaBlock);
        }
        scrollToBottom();
        return;
      }

      // ===== think：按“标签切换即分段”处理 =====
      // 规则：只看消息内容数组的最后一个块。
      //  - 最后一个块是未折叠的 think → 同段，继续追加；
      //  - 否则（中间被 text/工具等隔断，或上一段已折叠）→ 新建一个 think 块。
      if (contentType === "think") {
        const blocks = currentAiMessage.content;
        const lastBlock = blocks[blocks.length - 1];

        if (contentPayload === "START") {
          // 显式开新段：先结束上一个 think（若有）
          if (lastBlock?.type === "think") lastBlock.isCollapse = true;
          scrollToBottom();
          return;
        }
        if (contentPayload === "END") {
          if (lastBlock?.type === "think") {
            lastBlock.isCollapse = true;
            if (!String(lastBlock.value || "").trim()) {
              lastBlock.value = "(无内容)";
            }
          }
          scrollToBottom();
          return;
        }
        if (!contentPayload) {
          scrollToBottom();
          return;
        }

        if (lastBlock?.type === "think" && !lastBlock.isCollapse) {
          lastBlock.value += contentPayload;
        } else {
          const newThinkBlock = {
            type: "think",
            value: contentPayload,
            isCollapse: false,
            contentKey: uuidv4(),
          } as ContentBlock;
          if (blocks.length === 1 && blocks[0].value === THINKING_PLACEHOLDER_TEXT) {
            blocks.splice(0, 1, newThinkBlock);
          } else {
            blocks.push(newThinkBlock);
          }
        }
        flushPendingPlanBlock(currentAiMessage);
        scrollToBottom();
        return;
      }

      const isSpecialType =
        contentType === "chart" ||
        contentType === "document" ||
        contentType === "tool_call";

      if (isSpecialType) {
        let streamKey: string;
        let activeBlock: ContentBlock | null = null;

        if (contentType === "tool_call" && contentPayload === "START") {
          streamKey = `${aiMessageIndex}-${contentType}-${uuidv4()}`;
          activeBlock = null;
          // 移除所有旧的 tool_call streamStatus，防止状态泄露
          Array.from(streamStatus.keys())
            .filter((key) => key.startsWith(`${aiMessageIndex}-${contentType}`))
            .forEach((key) => streamStatus.delete(key));
        } else {
          // 2. 尝试查找已存在的 streamStatus (tool_call 优先匹配唯一 key，chart/document 匹配默认 key)
          const uniqueKeyMatch = Array.from(streamStatus.entries()).find(
            ([key, s]) =>
              s.messageIndex === aiMessageIndex &&
              key.startsWith(`${aiMessageIndex}-${contentType}-`)
          );

          if (uniqueKeyMatch) {
            streamKey = uniqueKeyMatch[0];
          } else {
            streamKey = `${aiMessageIndex}-${contentType}`;
          }
        }

        let status = streamStatus.get(streamKey);

        if (status) {
          activeBlock = currentAiMessage.content[status.contentBlockIndex];
        }

        if (!activeBlock || contentPayload === "START") {
          if (!status) {
            status = {
              isStreaming: true,
              accumulatedContent: "",
              messageIndex: aiMessageIndex,
              contentBlockIndex: -1,
              contentKey:
                contentType === "tool_call"
                  ? streamKey.split("-").pop()
                  : undefined, // 保存唯一 key
            };
            streamStatus.set(streamKey, status);
          } else if (contentPayload === "START") {
            status.accumulatedContent = "";
            status.isStreaming = true;
          }

          activeBlock = currentAiMessage.content.find(
            (block) =>
              block.type === contentType &&
              (block.documentId === undefined || block.chartOptions === null)
          );

          // 如果是 tool_call START，强制创建新块
          if (
            contentType === "tool_call" &&
            contentPayload === "START" &&
            activeBlock &&
            activeBlock.contentKey !== status?.contentKey
          ) {
            activeBlock = null;
          }

          if (!activeBlock) {
            const newId = contentType === "document" ? uuidv4() : undefined;
            const contentKey = status?.contentKey;
            activeBlock = {
              type: contentType as "chart" | "document",
              value: "", // 初始为空，数据累积到 status
              markdown: contentType === "document" ? "" : undefined,
              title: contentType === "document" ? "正在生成文档..." : undefined,
              documentId: newId,
              chartOptions: contentType === "chart" ? null : undefined,
              contentKey: contentKey,
            } as ContentBlock;

            if (
              currentAiMessage.content.length === 1 &&
              currentAiMessage.content[0].value === "AI正在思考..."
            ) {
              currentAiMessage.content.splice(0, 1, activeBlock);
            } else {
              currentAiMessage.content.push(activeBlock);
            }

            if (contentType === "document" && newId) {
              documents.value.push({
                id: newId,
                title: activeBlock.title,
                content: "",
              });
              emit(
                "document-ready",
                documents.value[documents.value.length - 1]
              );
            }
          }
          status.contentBlockIndex =
            currentAiMessage.content.indexOf(activeBlock);

          if (contentPayload === "START") {
            scrollToBottom();
            return;
          }
        }

        if (contentPayload === "END") {
          if (status && activeBlock) {
            status.isStreaming = false;
            streamStatus.delete(streamKey);

            if (contentType === "document") {
              // 最终文档处理
              const docToUpdate = documents.value.find(
                (doc) => doc.id === activeBlock.documentId
              );
              if (docToUpdate) {
                docToUpdate.content = status.accumulatedContent;
                if (activeBlock.title === "正在生成文档...") {
                  activeBlock.title =
                    docToUpdate.content.trim().slice(0, 10) + "...";
                  docToUpdate.title = activeBlock.title;
                }
                emit("document-ready", docToUpdate);
              }
            } else if (contentType === "chart") {
              try {
                // 移除 accumulatedContent 中的所有空格（\s）和换行符（\n、\r）
                const cleanContent = status.accumulatedContent
                  .replace(/\s/g, "")
                  .replace(/\n/g, "")
                  .replace(/\r/g, "");
                
                console.log("Cleaned Chart Content:", cleanContent);
                // 或者使用更简洁的 [\s\n\r] 匹配所有空白字符（包括空格、制表符、换行符等）
                // const cleanContent = status.accumulatedContent.replace(/[\s\n\r]/g, '');

                const completeChartOptions = JSON.parse(cleanContent);
                activeBlock.chartOptions = completeChartOptions;
                activeBlock.value = "";
              } catch (e) {
                console.error(
                  "图表数据在 END 时解析失败，请检查后端输出的 JSON 格式是否完整。"
                );
                activeBlock.chartOptions = {
                  error: "图表数据流中断或格式错误",
                };
              }
            } else if (contentType === "tool_call") {
              activeBlock.isCollapse = true;
              if (activeBlock.value.trim() === "") {
                activeBlock.value = "(无内容)";
              }
            }

            scrollToBottom();
            return;
          }
          return;
        }

        if (activeBlock && status) {
          status.accumulatedContent += contentPayload;
          activeBlock.value = status.accumulatedContent;
          //console.log("累积内容:", status.accumulatedContent);

          if (contentType === "document") {
            const docToUpdate = documents.value.find(
              (doc) => doc.id === activeBlock.documentId
            );

            if (docToUpdate) {
              docToUpdate.content = status.accumulatedContent;
              if (activeBlock.title === "正在生成文档...") {
                activeBlock.title =
                  docToUpdate.content.trim().slice(0, 10) + "...";
                docToUpdate.title = activeBlock.title;
              }
              emit("document-ready", docToUpdate);
            }
          }

          scrollToBottom();
          return;
        }
        return;
      }

      if (contentType === "text") {
        const wfPhase = readWorkflowStreamPhase(
          eventData as Record<string, unknown>
        );

        if (wfPhase === "final") {
          const finalText = contentPayload;
          const isAuxMarkdown = (b: ContentBlock) =>
            b.type === "markdown" &&
            (b.contentKey === "__pipeline_insights__" ||
              b.contentKey === "__workflow_preview__" ||
              (typeof b.contentKey === "string" &&
                b.contentKey.startsWith("__workflow_preview__:")));

          let mainBlock = currentAiMessage.content.find(
            (b) => b.type === "markdown" && !isAuxMarkdown(b)
          );

          if (!mainBlock) {
            const placeholder = currentAiMessage.content[0];
            if (
              currentAiMessage.content.length === 1 &&
              placeholder &&
              placeholder.value === "AI正在思考..."
            ) {
              placeholder.type = "markdown";
              mainBlock = placeholder;
            } else {
              mainBlock = {
                type: "markdown",
                value: "",
              };
              currentAiMessage.content.push(mainBlock);
            }
          }

          mainBlock.value = finalText;
          await renderMarkdownWithMermaid(mainBlock);
          scrollToBottom();
          return;
        }

        if (wfPhase === "preview") {
          if (!contentPayload) {
            scrollToBottom();
            return;
          }
          const wfAiId = readWorkflowAiNodeId(
            eventData as Record<string, unknown>
          );
          const previewContentKey = wfAiId
            ? `__workflow_preview__:${wfAiId}`
            : "__workflow_preview__";
          let previewBlock = currentAiMessage.content.find(
            (b) =>
              b.type === "markdown" && b.contentKey === previewContentKey
          );
          if (!previewBlock) {
            previewBlock = {
              type: "markdown",
              value: "**生成预览（可能非最终结果）**\n\n",
              markdown: "",
              contentKey: previewContentKey,
            };
            currentAiMessage.content.push(previewBlock);
          }
          previewBlock.value += contentPayload;
          await renderMarkdownWithMermaid(previewBlock);
          scrollToBottom();
          return;
        }

        if (!contentPayload) {
          scrollToBottom();
          return;
        }

        let content = contentPayload;
        let textBlock: ContentBlock | undefined;
        const isAuxMarkdown = (b: ContentBlock) =>
          b.type === "markdown" &&
          (b.contentKey === "__pipeline_insights__" ||
            b.contentKey === "__workflow_preview__" ||
            (typeof b.contentKey === "string" &&
              b.contentKey.startsWith("__workflow_preview__:")));

        // 标签切换：正文开始时收口前面未折叠的 think 段
        const tailBlock =
          currentAiMessage.content[currentAiMessage.content.length - 1];
        if (tailBlock?.type === "think" && !tailBlock.isCollapse) {
          tailBlock.isCollapse = true;
          if (!String(tailBlock.value || "").trim()) {
            tailBlock.value = "(无内容)";
          }
        }

        // 只有末尾块是主 markdown 才追加；
        // 中间被 think/chart/question 等隔断时新起一块，保证按流式顺序分段展示
        if (
          tailBlock &&
          tailBlock.type === "markdown" &&
          !isAuxMarkdown(tailBlock)
        ) {
          tailBlock.value += content;
          textBlock = tailBlock;
        } else {
          if (
            currentAiMessage.content.length === 1 &&
            currentAiMessage.content[0].value === "AI正在思考..."
          ) {
            currentAiMessage.content[0].type = "markdown";
            currentAiMessage.content[0].value = content;
            textBlock = currentAiMessage.content[0];
          } else {
            textBlock = {
              type: "markdown",
              value: content,
            };
            currentAiMessage.content.push(textBlock);
          }
        }

        if (
          typeof eventData.MemoryNotice === "string" &&
          eventData.MemoryNotice.trim().length > 0
        ) {
          appendPipelineInsightLine(
            `- **memory_notice**: ${eventData.MemoryNotice.trim().slice(0, 400)}`
          );
        }

        if (textBlock) {
          await renderMarkdownWithMermaid(textBlock);
        }
      }

      scrollToBottom();
    };

    const appendKnowledgeProposalLogBlock = (rawContent: unknown) => {
      const cur = messages.value[aiMessageIndex];
      let proposalId = "?";
      let status = "awaiting_confirmation";
      try {
        const raw =
          typeof rawContent === "string" ? rawContent.trim() : "";
        if (raw) {
          const meta = JSON.parse(raw) as Record<string, unknown>;
          if (typeof meta.proposalId === "string") proposalId = meta.proposalId;
          else if (typeof meta.ProposalId === "string")
            proposalId = meta.ProposalId;
          if (typeof meta.status === "string") status = meta.status;
          else if (typeof meta.Status === "string") status = meta.Status;
        }
      } catch {
        //
      }
      let block = cur.content.find(
        (b) => b.type === "markdown" && b.contentKey === "__knowledge_proposals__"
      );
      const line = `- proposal \`${proposalId}\`，状态 **${status}**\n`;
      if (!block) {
        block = {
          type: "markdown",
          value: "**知识更新提议（待人工确认）**\n\n" + line,
          markdown: "",
          contentKey: "__knowledge_proposals__",
        };
        cur.content.splice(1, 0, block);
      } else {
        block.value += line;
      }
      block.markdown = md.render(block.value);
    };

    // 读取流数据
    while (true) {
      if (isCompleted) {
        console.log("检测到已完成，提前退出读取循环。");
        reader.releaseLock();
        break;
      }
      const { done, value } = await reader.read();
      if (done) {
        console.log("流已结束 (done)。");
        const aiMsg = messages.value[aiMessageIndex];
        const rid = backendRunId.value;

        // Chat SSE 结束后若后台 run 仍在跑，切到 AgentRun/Stream 续订（勿误标完成）
        if (rid && !aiMsg.isAiCompleted) {
          try {
            const res: any = await run.status(rid);
            const st = String(
              res?.data?.status ?? res?.data?.Status ?? ""
            ).toLowerCase();
            if (st === "running" || st === "pending") {
              const meta = loadRunMeta(chatId.value);
              attachResumableRun(rid, meta?.lastSeq ?? 0, aiMessageIndex);
              isCompleted = true;
              reader.releaseLock();
              break;
            }
            if (st === "failed" || st === "canceled" || st === "interrupted") {
              const tip =
                st === "failed"
                  ? "任务执行失败，请检查模型服务是否可达后重试。"
                  : st === "canceled"
                    ? "任务已取消。"
                    : "任务被中断。";
              if (
                aiMsg.content.length === 1 &&
                aiMsg.content[0]?.value === "AI正在思考..."
              ) {
                aiMsg.content.splice(0, 1, {
                  type: "markdown",
                  value: tip,
                  markdown: md.render(tip),
                });
              }
              clearRunMeta(chatId.value);
              backendRunId.value = null;
            }
          } catch (e) {
            console.warn("流结束后查询 run 状态失败，尝试续订:", e);
            const meta = loadRunMeta(chatId.value);
            attachResumableRun(rid, meta?.lastSeq ?? 0, aiMessageIndex);
            isCompleted = true;
            reader.releaseLock();
            break;
          }
        }

        const isAuxMd = (b: ContentBlock) =>
          b.type === "markdown" &&
          (b.contentKey === "__pipeline_insights__" ||
            b.contentKey === "__workflow_preview__" ||
            (typeof b.contentKey === "string" &&
              b.contentKey.startsWith("__workflow_preview__:")));
        const mainMd = aiMsg.content.find(
          (b) => b.type === "markdown" && !isAuxMd(b)
        );
        const stillThinking =
          aiMsg.content.length === 1 &&
          aiMsg.content[0]?.value === "AI正在思考...";
        if (stillThinking) {
          aiMsg.content.splice(0, 1);
        } else if (mainMd?.value === "AI正在思考...") {
          mainMd.value = "";
          mainMd.markdown = "";
        }
        aiMsg.isAiCompleted = true;
        isCompleted = true;
        break;
      }

      accumulatedText += decoder.decode(value, { stream: true });
      const lines = accumulatedText.split("\n");
      const linesToProcess = lines.slice(0, -1);
      accumulatedText = lines[lines.length - 1];

      for (const line of linesToProcess) {
        if (line.startsWith("data: ")) {
          const eventDataString = line.slice(5).trim();
          try {
            const eventData = JSON.parse(eventDataString);
            const evtTypeRaw = eventData.Type ?? eventData.type;
            const isDoneEvt =
              typeof evtTypeRaw === "string" &&
              evtTypeRaw.trim().toUpperCase() === "DONE";
            /** DONE 仅为会话轮次标记；工作流可能在 DONE 之后继续下发 trace / output 正文，不能以 DONE 关闭读取循环。 */
            if (isDoneEvt) {
              continue;
            }
            await handleStreamData(eventData);
          } catch (parseError: any) {
            console.error(
              "解析流式消息失败:",
              parseError,
              "原始数据:",
              eventDataString
            );
            let textBlock = messages.value[aiMessageIndex].content.find(
              (block) => block.type === "markdown"
            );
            if (!textBlock) {
              textBlock = {
                type: "markdown",
                value: "AI助手回复异常，请稍后重试。",
              };
              messages.value[aiMessageIndex].content.push(textBlock);
            } else if (textBlock.value === "AI正在思考...") {
              textBlock.value = "AI助手回复异常，请稍后重试。";
            }
            textBlock.markdown = md.render(textBlock.value);
            isCompleted = true;
            messages.value[aiMessageIndex].isAiCompleted = true;
            break;
          }
        } else {
          const mem = tryParseMemoryObservabilityLine(line);
          if (mem) {
            appendPipelineInsightLine(mem.lineMd);
          } else if (line.trim() !== "") {
            console.warn("收到非SSE格式的流数据:", line);
          }
        }
        if (isCompleted) break;
      }

      if (isCompleted) {
        reader.releaseLock();
        break;
      }
    }
  } catch (error: any) {
    if (error.name === "AbortError") {
      // 用户停止：handleStopGenerate 已 cancel；超时 abort 可能已切到续订
    } else {
      console.error("请求失败:", error);
      const rid = backendRunId.value;
      if (rid && !messages.value[aiMessageIndex]?.isAiCompleted) {
        const meta = loadRunMeta(chatId.value);
        attachResumableRun(rid, meta?.lastSeq ?? 0, aiMessageIndex);
      } else {
        let textBlock = messages.value[aiMessageIndex].content.find(
          (block) => block.type === "markdown" || block.type === "text"
        );
        let tip =
          "AI助手未能成功连接或获取完整回复。请检查网络或稍后重试。";
        const msg = String(error?.message ?? "");
        if (/Insufficient Balance/i.test(msg)) {
          tip = "模型服务余额不足，请充值或更换 API Key 后重试。";
        } else if (/没有正确答复|连接尝试失败|10060|ECONNREFUSED/i.test(msg)) {
          tip = "无法连接基座模型服务，请确认模型地址可达后重试。";
        }
        if (!textBlock) {
          textBlock = {
            type: "markdown",
            value: tip,
          };
          messages.value[aiMessageIndex].content.push(textBlock);
        } else if (textBlock.value === "AI正在思考...") {
          textBlock.value = tip;
        } else {
          textBlock.value += `\n\n(连接异常: ${error.message})`;
        }
        textBlock.markdown = md.render(textBlock.value);
        messages.value[aiMessageIndex].isAiCompleted = true;
        scrollToBottom();
      }
    }
  } finally {
    void finalizeRichPresentationForAiMessage(aiMessageIndex)
      .then(() => finalizeInteractionCardsForAiMessage(aiMessageIndex))
      .then(() => finalizeInferredInteractionsForAiMessage(aiMessageIndex))
      .catch((e) =>
        console.warn("present-json / interaction / 清单推断 收尾失败:", e)
      );

    if (currentTimeoutId) {
      clearTimeout(currentTimeoutId);
      currentTimeoutId = null;
    }
    currentController = null;

    const stillLive =
      !!backendRunId.value && !messages.value[aiMessageIndex]?.isAiCompleted;

    if (messages.value[aiMessageIndex]?.isAiCompleted) {
      clearRunMeta(chatId.value);
      backendRunId.value = null;
    }

    // 最终收尾检查：确保最后一个 chart 块也被解析
    const finalActiveChartBlock = messages.value[aiMessageIndex].content.find(
      (block) => block.type === "chart" && block.chartOptions === null
    );

    if (finalActiveChartBlock) {
      try {
        const completeChartOptions = JSON.parse(finalActiveChartBlock.value);
        finalActiveChartBlock.chartOptions = completeChartOptions;
        finalActiveChartBlock.value = "";
      } catch (e) {
        console.error("图表数据在流结束时解析失败:", e);
        finalActiveChartBlock.chartOptions = {
          error: "图表数据流未完整传输或格式错误",
        };
      }
    }
    streamStatus.clear();
    // 已挂到 AgentRun 续订时保持「生成中」
    if (!stillLive) {
      isAiResponding.value = false;
    }
  }
};

// 辅助函数：用于转义正则表达式中的特殊字符
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // $& means the whole matched string
}

// 键盘事件处理
const handleKeydown = (event: KeyboardEvent) => {
  // 上下箭头切换历史消息
  if (event.key === "ArrowUp") {
    event.preventDefault();
    if (userMessageHistory.value.length === 0) return;

    if (historyIndex.value === -1) {
      historyIndex.value = userMessageHistory.value.length - 1;
    } else if (historyIndex.value > 0) {
      historyIndex.value--;
    }

    inputMessage.value = userMessageHistory.value[historyIndex.value];
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    if (historyIndex.value === -1) return;

    historyIndex.value++;
    if (historyIndex.value >= userMessageHistory.value.length) {
      historyIndex.value = -1;
      inputMessage.value = "";
    } else {
      inputMessage.value = userMessageHistory.value[historyIndex.value];
    }
  } else if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (
      (inputMessage.value.trim() || uploadedFileIds.value.length !== 0) &&
      !isAiResponding.value
    ) {
      sendMessage();
    }
  }
};

// 文件上传相关
const beforeUpload = async (file: File) => {
  // 文件大小限制 5MB
  // const isLt5M = file.size / 1024 / 1024 < 5;
  // if (!isLt5M) {
  //   message.error("文件大小不能超过 5MB！");
  //   return false; // 文件过大，阻止上传
  // }

  const loadingKey = `upload_${file.uid}`;
  message.loading({
    content: `文件 ${file.name} 正在上传...`,
    key: loadingKey,
    duration: 0,
  });

  try {
    let currentFileId = fileUploadSessionIds.get(file.uid);
    if (!currentFileId) {
      currentFileId = uuidv4();
      fileUploadSessionIds.set(file.uid, currentFileId);
    }

    const fileNameParts = file.name.split(".");
    const fileExtension =
      fileNameParts.length > 1 ? `.${fileNameParts.pop()}` : "";

    const chunkSize = 0.5 * 1024 * 1024;
    const totalChunks = Math.ceil(file.size / chunkSize);

    let backendDocumentId: string | undefined;
    let fileBase64: string | undefined;
    // 预处理图片文件以获取 Base64
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      await new Promise<void>((resolve) => {
        reader.onload = () => {
          fileBase64 = reader.result as string;
          imageList.value.push(fileBase64);
          resolve();
        };
      });
    }

    // 循环分片上传
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const start = chunkIndex * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunk = file.slice(start, end);

      const chunkFile = new File([chunk], file.name, { type: file.type });

      // 调用分片上传 API
      const response = await api.UploadAIconverDocument(
        fileExtension || "",
        currentFileId,
        chunkIndex,
        totalChunks,
        chunkFile
      );

      // 如果是最后一个分片，并且后端返回了 documentId，则捕获它
      if (chunkIndex === totalChunks - 1 && response && response.documentId) {
        backendDocumentId = response.documentId;
      }
    }

    if (backendDocumentId) {
      uploadedFileIds.value.push(backendDocumentId);
      displayedFiles.value.push({
        id: backendDocumentId,
        name: file.name,
        type: file.type,
        base64: fileBase64,
      });
      message.success({
        content: `文件 ${file.name} 上传成功！`,
        key: loadingKey,
      });
    } else {
      message.error({
        content: `文件 ${file.name} 上传成功但未获取到有效文档ID！`,
        key: loadingKey,
      });
      console.error(
        "Backend did not return a valid documentId for file:",
        file.name
      );
    }

    return false; // 阻止 Ant Design Upload 的默认上传行为
  } catch (error) {
    console.error("文件上传失败:", error);
    message.error({ content: `文件 ${file.name} 上传失败！`, key: loadingKey });
    fileUploadSessionIds.delete(file.uid);
    if (file.type.startsWith("image/") && fileBase64) {
      const idx = imageList.value.indexOf(fileBase64);
      if (idx > -1) {
        imageList.value.splice(idx, 1);
      }
    }
    return false;
  }
};

const removeFile = (id: string) => {
  // 从显示列表移除
  displayedFiles.value = displayedFiles.value.filter((file) => file.id !== id);
  // 从上传ID列表移除
  uploadedFileIds.value = uploadedFileIds.value.filter(
    (fileId) => fileId !== id
  );
  // 从图片预览列表移除
  const file = displayedFiles.value.find((f) => f.id === id);
  if (file?.type.startsWith("image/") && file.base64) {
    imageList.value = imageList.value.filter((img) => img !== file.base64);
  }
};

// 图片预览
const handlePreviewImage = (url: string) => {
  previewCurrent.value = imageList.value.indexOf(url);
  previewVisible.value = true;
};

const previewImageFromDisplayed = (id: string) => {
  const file = displayedFiles.value.find((f) => f.id === id);
  if (file?.base64) {
    previewCurrent.value = imageList.value.indexOf(file.base64);
    previewVisible.value = true;
  }
};

const toggleVoiceInput = () => {
  if (!isVoiceInputActive.value) {
    //console.log("toggleVoiceInput: 当前为停止状态，调用 annyangStartListening()");
    annyangStartListening();
  } else {
    //console.log("toggleVoiceInput: 当前为监听状态，调用 annyangStopListening()");
    annyangStopListening();
  }
};

watch(annyangRecognizedText, (newText) => {
  if (newText) {
    // 将识别到的文本添加到输入框中
    inputMessage.value = newText;
    // 可选：识别完成后自动停止语音输入 (如果 annyang.continuous=false)
    // annyangStopListening();
  }
});

// 监听 annyang 错误
watch(annyangError, (newError) => {
  if (newError) {
    message.error(`语音输入失败: ${newError}`);
    // 确保停止监听状态
    annyangStopListening();
  }
});

// const startVoiceInput = () => {
//   console.log("开始语音输入");
//   message.info("语音输入功能待实现...");
// };

// const stopVoiceInput = () => {
//   console.log("停止语音输入");
//   message.info("停止语音输入...");
// };

const startVoiceOutput = () => {
  console.log("开始语音播报");
  message.info("语音播报功能待实现...");
};

const stopVoiceOutput = () => {
  console.log("停止语音播报");
  message.info("停止语音播报...");
};

// 其他功能
const clearInput = () => {
  inputMessage.value = "";
};

const handleWebSearch = () => {
  message.info("联网搜索功能待实现...");
};

const handleDeepSearch = () => {
  message.info("深度搜索功能待实现...");
};

// 拖拽事件处理
const handleDragEnter = (e: DragEvent) => {
  e.preventDefault();
  dragCounter++;
  isDragging.value = true;
};

const handleDragLeave = (e: DragEvent) => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter === 0) {
    isDragging.value = false;
  }
};

const handleDragOver = (e: DragEvent) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
};

const handleDrop = (e: DragEvent) => {
  e.preventDefault();
  isDragging.value = false;
  dragCounter = 0;

  if (e.dataTransfer.files && e.dataTransfer.files.length) {
    const files = Array.from(e.dataTransfer.files);
    files.forEach((file) => {
      beforeUpload(file);
    });
  }
};
</script>

<style scoped>
.chat-main {
  height: 100%;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 拖拽覆盖层样式 */
.global-drag-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(10px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed #6366f1;
}

.drag-overlay-content {
  text-align: center;
  color: #6366f1;
}

.drag-icon {
  font-size: 48px;
  margin-bottom: 16px;
  animation: wave 1.5s infinite ease-in-out;
}

/* 动画效果 */
@keyframes wave {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.2);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .chat-header {
    padding: 0 16px;
    height: 60px;

    .header-title {
      font-size: 16px;
    }
  }

  .chat-messages {
    padding: 16px;

    .message-item {
      max-width: 90%;
    }

    .message-text {
      padding: 12px 16px;
      font-size: 14px;
    }
  }

  .chat-input {
    padding: 16px;
  }
}
</style>
