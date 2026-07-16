<template>
  <a-list-item :id="`message-${index}`">
    <div class="message-item" :class="{ 'user-message': item.role === 'user' }">
      <div
        class="message-avatar"
        :class="{ 'user-avatar': item.role === 'user' }"
      >
        <UserOutlined v-if="item.role === 'user'" class="avatar-icon" />
        <RobotOutlined v-else class="avatar-icon" />
      </div>

      <div class="message-body">
        <div class="message-content">
          <div class="message-text">
            <template
              v-for="(block, blockIndex) in item.content"
              :key="blockIndex"
            >
              <template v-if="block.type === 'image'">
                <div class="media-rich-block">
                  <img
                    :src="block.value"
                    class="message-image"
                    @click="onPreviewImage(block.value)"
                  />
                  <div v-if="block.caption" class="media-caption">
                    {{ block.caption }}
                  </div>
                </div>
              </template>
              <template v-else-if="block.type === 'markdown'">
                <div class="markdown-content" v-html="block.markdown"></div>
              </template>
              <template v-else-if="block.type === 'document'">
                <div
                  class="document-message"
                  @click="reopenDocument(block.documentId)"
                >
                  <FileTextOutlined class="document-icon" />
                  <span class="document-text">{{ block.title }}</span>
                  <RightCircleOutlined class="document-reopen-icon" />
                </div>
              </template>
              <template v-else-if="block.type === 'chart'">
                <div class="chart-wrapper">
                  <EChartComponent
                    :options="block.chartOptions"
                    :key="blockIndex"
                    v-if="block.chartOptions && !block.chartOptions.error"
                  />

                  <div
                    v-else-if="block.chartOptions && block.chartOptions.error"
                    class="chart-error"
                  >
                    图表数据流处理失败：{{ block.chartOptions.error }}
                  </div>

                  <div v-else class="chart-loading">
                    图表数据流正在接收或解析中...
                  </div>
                </div>
              </template>
              <template v-else-if="block.type === 'video'">
                <div class="media-rich-block">
                  <video
                    v-if="block.value"
                    class="message-video"
                    controls
                    playsinline
                    :poster="block.poster"
                  >
                    <source :src="block.value" />
                  </video>
                  <div v-if="block.caption" class="media-caption">
                    {{ block.caption }}
                  </div>
                </div>
              </template>
              <template v-else-if="block.type === 'audio'">
                <div class="media-rich-block">
                  <audio v-if="block.value" class="message-audio" controls>
                    <source :src="block.value" />
                  </audio>
                  <div v-if="block.caption" class="media-caption">
                    {{ block.caption }}
                  </div>
                </div>
              </template>
              <template v-else-if="block.type === 'embed'">
                <div class="media-rich-block">
                  <iframe
                    v-if="isSafeHttpUrl(block.value)"
                    class="message-embed"
                    :src="block.value"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                    loading="lazy"
                    referrerpolicy="no-referrer"
                  />
                  <div v-else class="embed-denied">仅允许 http/https 嵌入链接。</div>
                  <div v-if="block.caption" class="media-caption">
                    {{ block.caption }}
                  </div>
                </div>
              </template>
              <template v-else-if="block.type === 'interaction'">
                <div
                  v-if="block.interactionSpec && block.interactionBlockId"
                  class="interaction-card"
                  :class="{ consumed: block.interactionConsumed }"
                >
                  <div
                    v-if="block.markdown"
                    class="interaction-intro markdown-content"
                    v-html="block.markdown"
                  />
                  <div class="interaction-hint" v-if="!interactionInputsEnabled(block)">
                    生成完成后即可勾选并提交。
                  </div>
                  <template v-if="!block.interactionConsumed">
                    <a-radio-group
                      v-if="!block.interactionSpec.multiSelect"
                      v-model:value="interactionState(block.interactionBlockId).single"
                      class="interaction-options interaction-radio"
                      :disabled="!interactionInputsEnabled(block)"
                    >
                      <div
                        v-for="opt in block.interactionSpec.options"
                        :key="opt.id"
                        class="interaction-option-row"
                      >
                        <a-radio :value="opt.id">{{ opt.label }}</a-radio>
                      </div>
                    </a-radio-group>
                    <a-checkbox-group
                      v-else
                      v-model:value="interactionState(block.interactionBlockId).multi"
                      class="interaction-options interaction-check"
                      :disabled="!interactionInputsEnabled(block)"
                    >
                      <div
                        v-for="opt in block.interactionSpec.options"
                        :key="opt.id"
                        class="interaction-option-row"
                      >
                        <a-checkbox :value="opt.id">{{ opt.label }}</a-checkbox>
                      </div>
                    </a-checkbox-group>
                    <div v-if="block.interactionSpec.allowOther" class="interaction-other">
                      <div class="interaction-other-label">
                        {{ block.interactionSpec.otherLabel || "其他需求" }}
                      </div>
                      <a-textarea
                        v-model:value="interactionState(block.interactionBlockId).other"
                        :placeholder="
                          block.interactionSpec.otherPlaceholder || '请补充说明…'
                        "
                        :rows="2"
                        :disabled="!interactionInputsEnabled(block)"
                        allow-clear
                      />
                    </div>
                    <a-button
                      type="primary"
                      size="small"
                      class="interaction-submit"
                      :disabled="!interactionInputsEnabled(block)"
                      @click="submitInteraction(block)"
                    >
                      {{
                        block.interactionSpec.submitLabel || "确认选择"
                      }}
                    </a-button>
                  </template>
                  <div v-else class="interaction-done-tag">已提交选择</div>
                </div>
              </template>
              <template v-else-if="block.type === 'question'">
                <div
                  v-if="block.questionBlockId"
                  class="question-card"
                  :class="{ consumed: block.questionConsumed }"
                >
                  <div class="question-label">AI 向你提问</div>
                  <div
                    class="question-text"
                    v-html="renderQuestionMarkdown(block.value)"
                  ></div>
                  <template v-if="!block.questionConsumed">
                    <a-textarea
                      v-model:value="questionState(block.questionBlockId).answer"
                      :rows="3"
                      :placeholder="'请输入你的回答…'"
                      :disabled="!questionInputsEnabled(block)"
                    />
                    <a-button
                      type="primary"
                      class="question-submit"
                      :disabled="!questionInputsEnabled(block)"
                      @click="submitQuestion(block)"
                    >
                      回答
                    </a-button>
                  </template>
                  <div v-else class="question-done-tag">已填入回答</div>
                </div>
              </template>
              <template v-else-if="block.type === 'think'">
                <div
                  class="think-message"
                  :class="{ collapsed: isCollapsed(block) }"
                  @click="toggleExpand(block.contentKey)"
                  v-if="block.contentKey"
                >
                  <div class="think-content">
                    <span class="think-label">思考过程</span>
                    <span v-if="isCollapsed(block)" class="think-preview">
                      {{ thinkPreview(block.value) }}
                    </span>
                    <span v-else class="think-body">{{ block.value }}</span>
                  </div>
                  <div class="think-toggle-icon">
                    <DownOutlined v-if="isCollapsed(block)" />
                    <UpOutlined v-else />
                  </div>
                </div>
              </template>
              <template v-else-if="block.type === 'tool_call'">
                <div
                  class="tool-message"
                  :class="{ collapsed: isCollapsed(block) }"
                  @click="toggleExpand(block.contentKey)"
                  v-if="block.contentKey"
                >
                  <div class="tool-content">
                    工具调用：{{ block.value }}
                  </div>
                  <div class="tool-toggle-icon">
                    <DownOutlined v-if="isCollapsed(block)" />
                    <UpOutlined v-else />
                  </div>
                </div>
              </template>
              <template v-else-if="block.type === 'notice'">
                <div class="truncation-notice">{{ block.value }}</div>
              </template>
              <template v-else-if="block.type === 'plan' && item.taskEngine">
                <div
                  class="plan-panel"
                  v-if="
                    (block.planItems && block.planItems.length) ||
                    (block.planTimeline && block.planTimeline.length) ||
                    (block.planWorkers && block.planWorkers.length)
                  "
                >
                  <div class="plan-header">
                    <div class="plan-header-top">
                      <UnorderedListOutlined class="plan-icon" />
                      <span class="plan-title">执行计划</span>
                      <span
                        v-if="planBadge(block)"
                        class="plan-badge"
                        :class="`plan-badge-${block.planRunStatus || (block.planAwaitingUser ? 'awaiting_user' : '')}`"
                      >
                        {{ planBadge(block) }}
                      </span>
                      <span
                        class="plan-progress"
                        v-if="block.planItems && block.planItems.length"
                      >
                        {{ planDoneCount(block) }}/{{ block.planItems.length }}
                      </span>
                    </div>
                    <a-progress
                      v-if="block.planItems?.length"
                      :percent="planProgressPercent(block)"
                      :show-info="false"
                      size="small"
                      :stroke-color="planProgressColor(block)"
                      class="plan-progress-bar"
                    />
                    <div class="plan-subhint">模型规划 · 引擎派工</div>
                  </div>
                  <div class="plan-layers" v-if="block.planItems?.length">
                    <div
                      v-for="layer in planLayers(block.planItems)"
                      :key="layer.level"
                      class="plan-layer"
                    >
                      <div
                        v-if="layer.items.length > 1"
                        class="plan-layer-label"
                      >
                        可并行
                      </div>
                      <div class="plan-layer-rows">
                        <div
                          v-for="it in layer.items"
                          :key="it.id"
                          class="plan-row"
                          :class="[`plan-${it.status}`, { 'plan-row-active': isActiveStep(it) }]"
                        >
                          <span class="plan-mark">
                            <CheckCircleFilled v-if="it.status === 'completed'" />
                            <CheckCircleFilled
                              v-else-if="it.status === 'skipped'"
                              class="plan-mark-skipped"
                            />
                            <SyncOutlined
                              v-else-if="
                                it.status === 'in_progress' ||
                                it.status === 'verifying' ||
                                it.status === 'queued'
                              "
                              spin
                            />
                            <CloseCircleFilled
                              v-else-if="it.status === 'failed'"
                            />
                            <StopOutlined
                              v-else-if="
                                it.status === 'cancelled' || it.status === 'canceled'
                              "
                            />
                            <MinusCircleOutlined v-else />
                          </span>
                          <div class="plan-step-wrap">
                            <div class="plan-step-line">
                              <span class="plan-step-ordinal">
                                步骤 {{ stepOrdinalFor(block.planItems, it.id) }}
                              </span>
                              <span
                                v-if="planKindLabel(it.kind)"
                                class="plan-step-kind"
                              >
                                {{ planKindLabel(it.kind) }}
                              </span>
                              <span class="plan-step-status">{{ planStatusLabel(it.status) }}</span>
                              <span class="plan-step">{{ it.step }}</span>
                              <span
                                v-if="stepDuration(it)"
                                class="plan-step-duration"
                                :title="`耗时 ${stepDuration(it)}`"
                              >
                                {{ stepDuration(it) }}
                              </span>
                              <span
                                v-if="planControlsEnabled && item.taskEngine && stepActions(it).length"
                                class="plan-step-actions"
                              >
                                <button
                                  v-for="act in stepActions(it)"
                                  :key="act.key"
                                  type="button"
                                  class="plan-act"
                                  @click="act.onClick()"
                                >
                                  {{ act.label }}
                                </button>
                              </span>
                            </div>
                            <span
                              v-if="it.dependsOn?.length"
                              class="plan-step-deps"
                              :title="`依赖步骤 ${formatDependsLabel(block.planItems, it.dependsOn)}`"
                            >
                              依赖：{{ formatDependsLabel(block.planItems, it.dependsOn) }}
                            </span>
                            <div
                              v-if="rewriteOpen[it.id]"
                              class="plan-rewrite"
                            >
                              <a-textarea
                                v-model:value="rewriteDraft[it.id]"
                                :rows="2"
                                placeholder="改写这一步要做什么…"
                                allow-clear
                              />
                              <div class="plan-amend-row">
                                <a-button
                                  size="small"
                                  @click="closeRewrite(it.id)"
                                >
                                  取消
                                </a-button>
                                <a-button
                                  type="primary"
                                  size="small"
                                  :disabled="!rewriteDraft[it.id]?.trim()"
                                  @click="submitRewrite(it.id)"
                                >
                                  保存改写
                                </a-button>
                              </div>
                            </div>
                            <span
                              v-if="it.lastError"
                              class="plan-step-error"
                              :title="it.lastError"
                            >
                              {{ it.lastError }}
                            </span>
                            <div
                              v-for="w in workersUnderStep(block, it.id)"
                              :key="w.workerKey"
                              class="worker-panel"
                              :class="`worker-${w.status}`"
                            >
                              <button
                                type="button"
                                class="worker-header"
                                @click="toggleWorker(w)"
                              >
                                <span class="worker-title">
                                  <SyncOutlined
                                    v-if="w.status === 'running'"
                                    spin
                                    class="worker-spin"
                                  />
                                  <CheckCircleFilled
                                    v-else-if="w.status === 'done'"
                                    class="worker-ok"
                                  />
                                  <CloseCircleFilled
                                    v-else
                                    class="worker-fail"
                                  />
                                  工人 {{ shortWorker(w.workerKey) }}
                                  <span class="worker-attempt">#{{ w.attempt }}</span>
                                </span>
                                <span class="worker-toggle">{{
                                  w.expanded === false ? "展开" : "收起"
                                }}</span>
                              </button>
                              <div v-show="w.expanded !== false" class="worker-body">
                                <div
                                  v-if="w.taskPreview"
                                  class="worker-task"
                                  :title="w.taskPreview"
                                >
                                  {{ w.taskPreview }}
                                </div>
                                <div
                                  v-for="(line, li) in w.lines.slice(-8)"
                                  :key="li"
                                  class="worker-line"
                                  :class="`worker-kind-${line.kind}`"
                                >
                                  <span class="worker-kind">{{ line.kind }}</span>
                                  <span>{{ line.text }}</span>
                                </div>
                                <pre
                                  v-if="w.text"
                                  class="worker-stream"
                                >{{ w.text }}</pre>
                                <div
                                  v-if="!w.text && (!w.lines || !w.lines.length)"
                                  class="worker-empty"
                                >
                                  等待工人输出…
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div
                    v-if="orphanWorkers(block).length"
                    class="worker-orphan"
                  >
                    <div class="plan-timeline-title">工人输出</div>
                    <div
                      v-for="w in orphanWorkers(block)"
                      :key="w.workerKey"
                      class="worker-panel"
                      :class="`worker-${w.status}`"
                    >
                      <button
                        type="button"
                        class="worker-header"
                        @click="toggleWorker(w)"
                      >
                        <span class="worker-title">
                          <SyncOutlined
                            v-if="w.status === 'running'"
                            spin
                            class="worker-spin"
                          />
                          工人 {{ shortWorker(w.workerKey) }}
                        </span>
                        <span class="worker-toggle">{{
                          w.expanded === false ? "展开" : "收起"
                        }}</span>
                      </button>
                      <div v-show="w.expanded !== false" class="worker-body">
                        <pre v-if="w.text" class="worker-stream">{{ w.text }}</pre>
                      </div>
                    </div>
                  </div>
                  <div
                    class="plan-timeline"
                    v-if="block.planTimeline && block.planTimeline.length"
                  >
                    <button
                      type="button"
                      class="plan-section-toggle"
                      @click="togglePlanSection('timeline')"
                    >
                      <span>执行轨迹（{{ block.planTimeline.length }}）</span>
                      <span>{{ isPlanSectionOpen('timeline', false) ? "收起" : "展开" }}</span>
                    </button>
                    <div v-show="isPlanSectionOpen('timeline', false)">
                      <div
                        v-for="(ev, ti) in block.planTimeline.slice(-12)"
                        :key="ti"
                        class="plan-timeline-row"
                        :class="{
                          'plan-timeline-bad': ev.ok === false,
                          'plan-timeline-wave':
                            ev.event === 'wave.started' || ev.event === 'wave.finished',
                        }"
                      >
                        <span class="plan-timeline-ev">{{ ev.event }}</span>
                        <span
                          class="plan-timeline-sum"
                          :title="ev.reason || undefined"
                        >{{ ev.summary }}</span>
                        <span
                          v-if="timelineDuration(ev)"
                          class="plan-timeline-dur"
                        >
                          {{ timelineDuration(ev) }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
              <template v-else-if="block.type === 'tool_result'">
                <div class="tool-result-card">
                  <div class="tool-result-header">
                    <div class="tool-result-title">
                      <ProfileOutlined class="tool-result-icon" />
                      <span class="tool-result-name">工具返回：{{ block.title || "工具" }}</span>
                      <span class="tool-result-badge">完整</span>
                    </div>
                    <div class="tool-result-actions">
                      <a-tooltip title="复制完整内容">
                        <a-button type="text" size="small" @click="copyToolResult(block.value)">
                          <template #icon><CopyOutlined /></template>
                        </a-button>
                      </a-tooltip>
                      <a-tooltip title="下载为文件">
                        <a-button type="text" size="small" @click="downloadToolResult(block)">
                          <template #icon><DownloadOutlined /></template>
                        </a-button>
                      </a-tooltip>
                      <a-button
                        type="text"
                        size="small"
                        class="tool-result-toggle"
                        @click="toggleToolResult(blockIndex)"
                      >
                        {{ toolResultExpanded[blockIndex] ? "收起" : "展开" }}
                      </a-button>
                    </div>
                  </div>
                  <pre
                    class="tool-result-body"
                    :class="{ expanded: toolResultExpanded[blockIndex] }"
                  >{{ block.value }}</pre>
                </div>
              </template>
              <template v-else>
                <div>{{ block.value }}</div>
              </template>
            </template>
          </div>
        </div>

        <div class="message-footer" v-if="item.role === 'ai'">
          <a-tooltip title="语音播报" placement="bottom">
            <div class="speak-button" @click="onSpeech()" v-show="item.isAiCompleted">
              <SoundOutlined class="speak-icon" />
            </div>
          </a-tooltip>

          <div class="message-time">{{ item.time }}</div>
        </div>

        <div class="message-time user-message-time" v-else>
          {{ item.time }}
        </div>
      </div>
    </div>
  </a-list-item>
</template>

<script setup lang="ts">
import {
  UserOutlined,
  RobotOutlined,
  FileTextOutlined,
  RightCircleOutlined,
  SoundOutlined,
  DownOutlined,
  UpOutlined,
  ProfileOutlined,
  CopyOutlined,
  DownloadOutlined,
  UnorderedListOutlined,
  CheckCircleFilled,
  SyncOutlined,
  MinusCircleOutlined,
  CloseCircleFilled,
  StopOutlined,
} from "@ant-design/icons-vue";
import { defineProps, defineEmits, ref, computed, reactive } from "vue";
import EChartComponent from "./EChartComponent.vue";
import type { InteractionCardSpec } from "@/utils/interactionFence";
import {
  planDoneCount as countPlanDone,
  runStatusBadge,
  planStatusLabel,
  planKindLabel,
  workersForStep,
  formatDurationMs,
  type PlanItem,
  type PlanTimelineEntry,
  type WorkerTrace,
} from "@/utils/agentFlow";
import {
  computePlanLayers,
  buildStepOrdinalMap,
  stepOrdinal,
} from "@/utils/planLayout";
import MarkdownIt from "markdown-it";

const questionMd = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
});
questionMd.enable("table", true);

function renderQuestionMarkdown(text?: string): string {
  return questionMd.render(String(text || ""));
}

const expandedStates = ref<Record<string, boolean>>({});
const mermaidRegex = /```mermaid\n([\s\S]*?)```/g;
const isProcessClicked = ref<Record<string, boolean>>({});

// ContentBlock 接口定义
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
  value?: string;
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
  /** 服务端下发的 interaction 帧可在整轮流式结束前操作 */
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

const props = defineProps<{
  item: {
    role: "user" | "ai";
    time: string;
    content: Array<ContentBlock>;
    isAiCompleted: boolean;
    taskEngine?: boolean;
  };
  index: number;
  /** 运行中时可对计划做补充 / 重试 / 跳过 */
  planControlsEnabled?: boolean;
}>();

const emit = defineEmits<{
  (e: "preview-image", url: string): void;
  (e: "reopen-document", content: string): void;
  (e: "start-speech", content: string): void;
  (
    e: "interaction-submit",
    payload: { blockId: string; summaryText: string }
  ): void;
  (e: "plan-retry", payload: { stepId: number }): void;
  (e: "plan-skip", payload: { stepId: number }): void;
  (
    e: "plan-rewrite",
    payload: { stepId: number; step: string; dependsOn?: number[] }
  ): void;
  (e: "plan-cancel", payload: { stepId: number }): void;
}>();

const rewriteDraft = reactive<Record<number, string>>({});
const rewriteOpen = reactive<Record<number, boolean>>({});
const planSectionOpen = reactive<Record<string, boolean>>({
  timeline: false,
});

function planSectionKey(name: string) {
  return `plan-${props.index}-${name}`;
}

function isPlanSectionOpen(name: string, defaultOpen: boolean) {
  const key = planSectionKey(name);
  return planSectionOpen[key] ?? defaultOpen;
}

function togglePlanSection(name: string) {
  const key = planSectionKey(name);
  planSectionOpen[key] = !isPlanSectionOpen(name, false);
}

function isActiveStep(it: PlanItem) {
  const s = stepStatus(it);
  return s === "in_progress" || s === "verifying" || s === "queued";
}

function planProgressPercent(block: ContentBlock) {
  const total = block.planItems?.length ?? 0;
  if (!total) return 0;
  return Math.round((planDoneCount(block) / total) * 100);
}

function planProgressColor(block: ContentBlock) {
  const rs = String(block.planRunStatus || "").toLowerCase();
  if (rs === "failed") return "#ef4444";
  if (rs === "paused") return "#f59e0b";
  if (rs === "completed") return "#22c55e";
  return "#3b82f6";
}

function stepStatus(it: PlanItem) {
  return String(it.status || "").toLowerCase();
}

function canRetryStep(it: PlanItem) {
  const s = stepStatus(it);
  return s === "failed" || s === "cancelled" || s === "canceled" || s === "skipped";
}

function canSkipOnly(it: PlanItem) {
  const s = stepStatus(it);
  return s === "pending" || s === "queued";
}

function canRewriteStep(it: PlanItem) {
  const s = stepStatus(it);
  return (
    s === "pending" ||
    s === "failed" ||
    s === "skipped" ||
    s === "cancelled" ||
    s === "canceled"
  );
}

function canCancelStep(it: PlanItem) {
  const s = stepStatus(it);
  return s === "pending" || s === "queued" || s === "failed";
}

function stepDuration(it: PlanItem) {
  return formatDurationMs(it.durationMs);
}

function timelineDuration(ev: PlanTimelineEntry) {
  if (
    (ev.event === "wave.started" || ev.event === "wave.finished") &&
    ev.wave != null
  ) {
    if (ev.parallel != null && ev.parallel > 1) {
      return `第${ev.wave}波·${ev.parallel}并行`;
    }
    return `第${ev.wave}波`;
  }
  const d = formatDurationMs(ev.durationMs);
  if (d) return d;
  if (ev.wave != null) return `波${ev.wave}`;
  return null;
}

type StepAction = { key: string; label: string; onClick: () => void };

function stepActions(it: PlanItem): StepAction[] {
  const acts: StepAction[] = [];
  if (canRewriteStep(it)) {
    acts.push({
      key: "rewrite",
      label: "改写",
      onClick: () => openRewrite(it),
    });
  }
  if (canRetryStep(it)) {
    acts.push({
      key: "retry",
      label: "重试",
      onClick: () => emit("plan-retry", { stepId: it.id }),
    });
  }
  if (canSkipOnly(it) || canRetryStep(it)) {
    acts.push({
      key: "skip",
      label: "跳过",
      onClick: () => emit("plan-skip", { stepId: it.id }),
    });
  }
  if (canCancelStep(it)) {
    acts.push({
      key: "cancel",
      label: "取消",
      onClick: () => emit("plan-cancel", { stepId: it.id }),
    });
  }
  return acts;
}

function formatDependsLabel(items: PlanItem[], dependsOn: number[]) {
  const map = buildStepOrdinalMap(items);
  return dependsOn
    .map((id) => {
      const ord = stepOrdinal(map, id);
      return ord != null ? `步骤 ${ord}` : `#${id}`;
    })
    .join("、");
}

function openRewrite(it: PlanItem) {
  rewriteDraft[it.id] = it.step;
  rewriteOpen[it.id] = true;
}

function submitRewrite(stepId: number) {
  const step = rewriteDraft[stepId]?.trim();
  if (!step) return;
  emit("plan-rewrite", {
    stepId,
    step,
  });
  closeRewrite(stepId);
}

function closeRewrite(stepId: number) {
  rewriteOpen[stepId] = false;
}

function planLayers(items: PlanItem[]) {
  return computePlanLayers(items);
}

function stepOrdinalFor(items: PlanItem[], stepId: number) {
  return stepOrdinal(buildStepOrdinalMap(items), stepId) ?? stepId;
}

type InteractionUiRow = {
  single?: string;
  multi: string[];
  other: string;
};

const interactionUi = reactive<Record<string, InteractionUiRow>>({});
const questionUi = reactive<Record<string, { answer: string }>>({});

function interactionState(blockId: string): InteractionUiRow {
  if (!interactionUi[blockId]) {
    interactionUi[blockId] = { multi: [], other: "" };
  }
  return interactionUi[blockId];
}

function submitInteraction(block: ContentBlock) {
  const id = block.interactionBlockId;
  const spec = block.interactionSpec;
  if (!id || !spec) return;

  const st = interactionState(id);
  const lines: string[] = [];
  lines.push("【我的选择】");

  if (spec.multiSelect) {
    const hasChoice =
      (st.multi?.length ?? 0) > 0 ||
      Boolean(spec.allowOther && st.other?.trim());
    if (!hasChoice) {
      antMessage.warning("请至少选择一项或填写「其他」说明");
      return;
    }
    for (const oid of st.multi ?? []) {
      const opt = spec.options.find((o) => o.id === oid);
      if (opt) lines.push(`☑ ${opt.label}`);
    }
  } else {
    const hasChoice =
      Boolean(st.single) ||
      Boolean(spec.allowOther && st.other?.trim());
    if (!hasChoice) {
      antMessage.warning("请选择一项或填写「其他」说明");
      return;
    }
    if (st.single) {
      const opt = spec.options.find((o) => o.id === st.single);
      if (opt) lines.push(`☑ ${opt.label}`);
    }
  }

  if (spec.allowOther && st.other?.trim()) {
    const label = spec.otherLabel?.trim() || "其他需求";
    lines.push(`${label}：${st.other.trim()}`);
  }

  emit("interaction-submit", {
    blockId: id,
    summaryText: lines.join("\n"),
  });
}

function isSafeHttpUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

const onPreviewImage = (url: string) => {
  emit("preview-image", url);
};

const reopenDocument = (documentId: string) => {
  console.log("重新打开文档-item", documentId);
  emit("reopen-document", documentId);
};

const speechContent = computed(() => {
  const contentArray = Array.isArray(props.item.content)
    ? props.item.content
    : [props.item.content]; 

  let speechText = '';

  for (const block of contentArray) {
    if (block.type === 'markdown' || block.type === 'text') {
      const rawText = block.value || ''; 
      const cleanedText = rawText.replace(mermaidRegex, '');

      if (cleanedText.trim().length > 0) {
        speechText += cleanedText + '\n\n'; 
      }
    } else if (block.type === 'image' || block.type === 'video' || block.type === 'audio') {
      const cap = block.caption?.trim();
      if (cap) speechText += cap + '\n\n';
    }
  }

  return speechText.trim();
});

const onSpeech = () => {
  emit("start-speech", speechContent.value); 
};

/** 后端 SSE 下发的 interaction 卡片允许在流未完成前点击 */
function interactionInputsEnabled(block: ContentBlock): boolean {
  return !!block.interactionSubmitEarly || props.item.isAiCompleted;
}

function questionState(blockId: string) {
  if (!questionUi[blockId]) {
    questionUi[blockId] = { answer: "" };
  }
  return questionUi[blockId];
}

function questionInputsEnabled(block: ContentBlock): boolean {
  return !!block.questionSubmitEarly || props.item.isAiCompleted;
}

function submitQuestion(block: ContentBlock) {
  const id = block.questionBlockId;
  if (!id) return;

  const answer = questionState(id).answer.trim();
  if (!answer) {
    antMessage.warning("请输入回答内容");
    return;
  }

  emit("interaction-submit", {
    blockId: id,
    summaryText: answer,
  });
}

const isCollapsed = (block: ContentBlock) => {
  const key = block.contentKey;

  if (!key) {
    return false; 
  }

  if (isProcessClicked.value[key]) {
    return !expandedStates.value[key];
  } else {
    return !!block.isCollapse; 
  }
};

/** 折叠态预览：去掉开头空行，压成一行并截断，避免折叠后空白。 */
function thinkPreview(raw?: string): string {
  const text = String(raw || "")
    .replace(/\r\n/g, "\n")
    .replace(/^\s+/, "")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "（暂无内容，点击展开）";
  return text.length > 48 ? text.slice(0, 48) + "…" : text;
}

const toggleExpand = (contentKey: string | undefined) => {
  if (contentKey) {
    const currentIsCollapsed = isCollapsed({ contentKey: contentKey, isCollapse: props.item.content.find(b => b.contentKey === contentKey)?.isCollapse } as ContentBlock);
    expandedStates.value[contentKey] = currentIsCollapsed; 
    isProcessClicked.value[contentKey] = true; 
  }
};

// ===== Agent 计划面板 =====
const planDoneCount = (block: ContentBlock): number =>
  countPlanDone(block.planItems);

const planBadge = (block: ContentBlock): string | null =>
  runStatusBadge(block.planRunStatus, block.planAwaitingUser);

const workersUnderStep = (block: ContentBlock, stepId: number) =>
  workersForStep(block.planWorkers, stepId);

const orphanWorkers = (block: ContentBlock): WorkerTrace[] => {
  const workers = block.planWorkers || [];
  const stepIds = new Set((block.planItems || []).map((i) => i.id));
  return workers.filter((w) => w.stepId == null || !stepIds.has(w.stepId));
};

const shortWorker = (key: string) => {
  const k = String(key || "");
  if (k.length <= 18) return k;
  return k.slice(0, 8) + "…" + k.slice(-6);
};

const toggleWorker = (w: WorkerTrace) => {
  w.expanded = w.expanded === false;
};

// ===== 工具完整结果块：展开/收起、复制、下载 =====
const toolResultExpanded = ref<Record<number, boolean>>({});

const toggleToolResult = (idx: number) => {
  toolResultExpanded.value[idx] = !toolResultExpanded.value[idx];
};

const copyToolResult = async (text?: string) => {
  try {
    await navigator.clipboard.writeText(String(text || ""));
    antMessage.success("已复制完整内容");
  } catch {
    antMessage.error("复制失败");
  }
};

const downloadToolResult = (block: ContentBlock) => {
  const text = String(block.value || "");
  const name = String(block.title || "tool-result").replace(/[\\/:*?"<>|]/g, "_");
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}_${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
</script>

<style scoped>
.message-item {
  display: flex;
  margin-bottom: 16px;
  /* min-width: 60%; */
  max-width: 80%;
  width: fit-content; /* 短消息按内容收缩，不被父级拉满 */
  min-width: 0; /* 长内容可在 max-width 内收缩，避免撑开整页 */
  box-sizing: border-box;
  animation: fadeInUp 0.3s ease forwards;
}

.think-message {
  display: flex; /* 启用 flex 布局，方便内容和图标对齐 */
  justify-content: space-between;
  align-items: flex-start; /* 保持内容顶部对齐 */

  padding: 10px 18px;
  border-radius: 14px;
  line-height: 1.6;
  word-break: break-word;
  margin: 4px 0 8px 0;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;

  /* 灰底 */
  background: #f7f7f7;
  /* 灰字 */
  color: #7a7a7a;
  border: 1px solid #dddddd;

  font-style: italic;
  cursor: pointer; /* 提示可点击 */
  transition: all 0.3s ease;
}

.think-message:hover {
  background: #e6e6e6;
}

.think-content {
  flex: 1 1 auto;
  min-width: 0;
  margin-right: 10px;
  overflow: hidden;
}

.think-label {
  flex-shrink: 0;
  font-weight: 600;
  font-style: normal;
  color: #666;
  margin-right: 6px;
}

.think-preview {
  font-style: italic;
  color: #8a8a8a;
}

.think-body {
  white-space: pre-wrap;
  word-break: break-word;
}

/* 折叠：标题 + 一行预览 */
.think-message.collapsed .think-content {
  display: flex;
  align-items: baseline;
  overflow: hidden;
}

.think-message.collapsed .think-preview {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.think-toggle-icon {
  flex-shrink: 0;
  margin-top: 2px;
  font-size: 14px;
  color: #a0a0a0;
  transition: color 0.3s;
}

.think-message:hover .think-toggle-icon {
  color: #666;
}

.truncation-notice {
  margin: 8px 0 4px;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
  color: #8a6d3b;
  background: #fff8e6;
  border: 1px solid #f0d78c;
}

/* Agent 任务计划面板 */
.plan-panel {
  margin: 8px 0 12px;
  border: 1px solid #d9e2ff;
  border-radius: 10px;
  background: linear-gradient(180deg, #f7f9ff 0%, #f2f5ff 100%);
  overflow: hidden;
}

.plan-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background: #eaf0ff;
  border-bottom: 1px solid #d9e2ff;
}

.plan-header-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.plan-icon {
  color: #4f46e5;
}

.plan-progress-bar {
  margin: 0;
}

.plan-subhint {
  font-size: 11px;
  color: #6366f1;
  opacity: 0.85;
}

.plan-title {
  font-size: 13px;
  font-weight: 600;
  color: #3730a3;
}

.plan-progress {
  font-size: 12px;
  font-weight: 600;
  color: #4f46e5;
  background: #e0e7ff;
  border-radius: 10px;
  padding: 1px 10px;
}

.plan-badge {
  font-size: 11px;
  font-weight: 600;
  border-radius: 8px;
  padding: 1px 8px;
  background: #dbeafe;
  color: #1d4ed8;
}

.plan-badge-paused {
  background: #fef3c7;
  color: #b45309;
}

.plan-badge-awaiting_user,
.plan-badge- {
  background: #fef3c7;
  color: #b45309;
}

.plan-badge-completed {
  background: #dcfce7;
  color: #15803d;
}

.plan-badge-failed {
  background: #fee2e2;
  color: #b91c1c;
}

.plan-badge-cancelled,
.plan-badge-canceled {
  background: #e5e7eb;
  color: #4b5563;
}

.plan-layers {
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.plan-layer {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.plan-layer:not(:last-child) {
  padding-bottom: 8px;
  border-bottom: 1px dashed rgba(0, 0, 0, 0.08);
}

.plan-layer-label {
  font-size: 10px;
  font-weight: 600;
  color: #6366f1;
  letter-spacing: 0.02em;
}

.plan-layer-rows {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: flex-start;
}

.plan-layer-rows .plan-row {
  flex: 1 1 220px;
  min-width: 0;
  max-width: 100%;
}

.plan-list {
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.plan-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13.5px;
  line-height: 1.5;
}

.plan-row-active {
  background: rgba(255, 255, 255, 0.7);
  border-radius: 8px;
  padding: 4px 6px;
  margin: 0 -4px;
  box-shadow: inset 0 0 0 1px #bfdbfe;
}

.plan-step-ordinal {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  color: #6366f1;
  font-variant-numeric: tabular-nums;
}

.plan-step-kind {
  flex-shrink: 0;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(99, 102, 241, 0.1);
  color: #4f46e5;
  font-weight: 600;
}

.plan-step-status {
  flex-shrink: 0;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: #e5e7eb;
  color: #4b5563;
}

.plan-row.plan-in_progress .plan-step-status,
.plan-row.plan-verifying .plan-step-status,
.plan-row.plan-queued .plan-step-status {
  background: #dbeafe;
  color: #1d4ed8;
}

.plan-row.plan-failed .plan-step-status {
  background: #fee2e2;
  color: #b91c1c;
}

.plan-section-toggle {
  display: flex;
  width: 100%;
  justify-content: space-between;
  align-items: center;
  border: none;
  background: transparent;
  padding: 6px 0;
  font-size: 12px;
  color: #6b7280;
  cursor: pointer;
}

.plan-section-toggle:hover {
  color: #374151;
}

.plan-mark {
  flex-shrink: 0;
  margin-top: 2px;
  font-size: 14px;
}

.plan-row.plan-completed .plan-mark {
  color: #16a34a;
}
.plan-row.plan-completed .plan-step {
  color: #6b7280;
  text-decoration: line-through;
}

.plan-row.plan-skipped .plan-mark,
.plan-mark-skipped {
  color: #9ca3af;
}
.plan-row.plan-skipped .plan-step {
  color: #9ca3af;
  text-decoration: line-through;
}

.plan-row.plan-in_progress .plan-mark,
.plan-row.plan-verifying .plan-mark,
.plan-row.plan-queued .plan-mark {
  color: #2563eb;
}
.plan-row.plan-in_progress .plan-step,
.plan-row.plan-verifying .plan-step {
  color: #1e3a8a;
  font-weight: 600;
}

.plan-row.plan-failed .plan-mark {
  color: #dc2626;
}
.plan-row.plan-failed .plan-step {
  color: #991b1b;
}

.plan-row.plan-cancelled .plan-mark,
.plan-row.plan-canceled .plan-mark {
  color: #6b7280;
}
.plan-row.plan-cancelled .plan-step,
.plan-row.plan-canceled .plan-step {
  color: #6b7280;
  text-decoration: line-through;
}

.plan-row.plan-pending .plan-mark {
  color: #9ca3af;
}
.plan-row.plan-pending .plan-step {
  color: #374151;
}

.plan-step-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.plan-step-line {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.plan-step {
  word-break: break-word;
  flex: 1;
  min-width: 0;
}

.plan-step-actions {
  display: inline-flex;
  gap: 4px;
  flex-shrink: 0;
}

.plan-act {
  border: none;
  background: transparent;
  color: #5b6b7c;
  font-size: 12px;
  padding: 0 2px;
  cursor: pointer;
  line-height: 1.4;
}

.plan-act:hover {
  color: #1f6feb;
}

.plan-amend-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}

.plan-step-duration {
  flex-shrink: 0;
  font-size: 11px;
  color: #6b7280;
  font-variant-numeric: tabular-nums;
}

.plan-step-deps {
  font-size: 11px;
  color: #9ca3af;
}

.plan-rewrite {
  margin-top: 6px;
}

.plan-timeline-dur {
  flex-shrink: 0;
  font-size: 11px;
  color: #6b7280;
  font-variant-numeric: tabular-nums;
}

.plan-step-error {
  font-size: 11px;
  color: #b91c1c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.worker-panel {
  margin-top: 6px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #f8fafc;
  overflow: hidden;
}

.worker-panel.worker-running {
  border-color: #bfdbfe;
  background: #f0f7ff;
}

.worker-panel.worker-failed {
  border-color: #fecaca;
  background: #fff7f7;
}

.worker-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-size: 12px;
  color: #334155;
}

.worker-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  min-width: 0;
}

.worker-attempt {
  font-weight: 500;
  color: #64748b;
}

.worker-toggle {
  flex-shrink: 0;
  color: #94a3b8;
  font-size: 11px;
}

.worker-spin {
  color: #2563eb;
}
.worker-ok {
  color: #16a34a;
}
.worker-fail {
  color: #dc2626;
}

.worker-body {
  padding: 0 10px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.worker-task {
  font-size: 11px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.worker-line {
  display: flex;
  gap: 6px;
  font-size: 11.5px;
  line-height: 1.4;
  color: #475569;
}

.worker-kind {
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: #6366f1;
  min-width: 4.5em;
}

.worker-kind-tool_call .worker-kind,
.worker-kind-tool_result .worker-kind {
  color: #0f766e;
}

.worker-kind-think .worker-kind {
  color: #a855f7;
}

.worker-stream {
  margin: 4px 0 0;
  padding: 8px;
  max-height: 180px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  line-height: 1.45;
  color: #1e293b;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.worker-empty {
  font-size: 11px;
  color: #94a3b8;
  padding: 2px 0 4px;
}

.worker-orphan {
  border-top: 1px solid #e5e7eb;
  padding: 8px 12px 10px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.plan-timeline {
  border-top: 1px solid #e5e7eb;
  padding: 8px 12px 10px;
  background: #fafbff;
}

.plan-timeline-title {
  font-size: 11px;
  font-weight: 600;
  color: #6b7280;
  margin-bottom: 6px;
}

.plan-timeline-row {
  display: flex;
  gap: 8px;
  font-size: 11.5px;
  line-height: 1.45;
  color: #4b5563;
  padding: 2px 0;
}

.plan-timeline-bad {
  color: #b91c1c;
}

.plan-timeline-wave {
  background: rgba(99, 102, 241, 0.06);
  border-radius: 4px;
  padding: 2px 4px;
  margin: 0 -4px;
}

.plan-timeline-ev {
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: #6366f1;
  min-width: 7.5em;
}

.plan-timeline-sum {
  word-break: break-word;
}

/* 工具完整结果卡片 */
.tool-result-card {
  margin: 8px 0;
  border: 1px solid #dbe3f4;
  border-radius: 10px;
  background: #f8faff;
  overflow: hidden;
}

.tool-result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  background: #eef3ff;
  border-bottom: 1px solid #dbe3f4;
}

.tool-result-title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #2f398f;
}

.tool-result-icon {
  color: #6366f1;
}

.tool-result-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 220px;
}

.tool-result-badge {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 500;
  color: #1677ff;
  background: #e6f0ff;
  border: 1px solid #bcd8ff;
  border-radius: 6px;
  padding: 0 6px;
}

.tool-result-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.tool-result-toggle {
  font-size: 12px;
  color: #6366f1;
}

.tool-result-body {
  margin: 0;
  padding: 10px 12px;
  max-height: 220px;
  overflow: auto;
  font-family: "SF Mono", "Consolas", monospace;
  font-size: 12.5px;
  line-height: 1.5;
  color: #1f2937;
  white-space: pre-wrap;
  word-break: break-word;
  background: #f8faff;
}

.tool-result-body.expanded {
  max-height: none;
}

.tool-message {
  display: flex; /* 启用 flex 布局，方便内容和图标对齐 */
  justify-content: space-between;
  align-items: flex-start; /* 保持内容顶部对齐 */

  padding: 10px 18px;
  border-radius: 14px;
  line-height: 1.6;
  word-break: break-word;
  margin: 4px 0 8px 0;

  /* 灰底 */
  background: #f2f6ff;
  /* 灰字 */
  color: #2f398f;
  border: 1px solid #d5d7db;

  font-style: italic;
  cursor: pointer; /* 提示可点击 */
  transition: all 0.3s ease;
}

.tool-message:hover {
  background: #e6e6e6;
}

.tool-content {
  flex-grow: 1;
  margin-right: 10px;
  /* 默认状态下内容不限制高度 */
  transition: max-height 0.3s ease;
}

/* 折叠状态下应用样式 */
.tool-message.collapsed .tool-content {
  /* 强制显示一行，超出部分省略号 */
  max-height: 1.6em; /* 假设 line-height 是 1.6，限制高度 */
  overflow: hidden;
  text-overflow: ellipsis;
  /* 核心：使用 Webkit 属性限制行数 */
  display: -webkit-box;
  -webkit-line-clamp: 1; /* 限制一行 */
  -webkit-box-orient: vertical;
}

.tool-toggle-icon {
  flex-shrink: 0;
  margin-top: 2px;
  font-size: 14px;
  color: #a0a0a0;
  transition: color 0.3s;
}

.tool-message:hover .tool-toggle-icon {
  color: #666;
}

:deep(.message-item) {
  p {
    margin: 0 0 2px 0;
  }
  /* 表格容器 */
  table {
    border-collapse: collapse;
    width: 100%;
    margin: 1em 0;
    border: 1px solid #d9d9d9;
    /* 外边框 */

    /* 表头 */
    th {
      background-color: #fafafa;
      border: 1px solid #dedede;
      padding: 12px 8px;
      font-weight: 500;
    }

    /* 单元格 */
    td {
      border: 1px solid #e8e8e8;
      padding: 8px;
    }

    /* 斑马纹效果（可选） */
    tr:nth-child(even) {
      background-color: #f9f9f9;
    }
  }
}

.message-item.user-message {
  margin-left: auto;
  flex-direction: row-reverse;
}

/* 新增：包裹内容和底部控制区 */
.message-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  max-width: 100%;
}

/* --- 底部控制区 (新增) --- */
.message-footer {
  display: flex;
  align-items: center;
  justify-content: flex-start; /* 播报按钮在左，时间在右 */
  gap: 8px; /* 播报按钮和时间之间的间距 */
  padding: 0 18px; /* 保持与内容区相同的水平内边距 */
  margin-top: 4px; /* 与内容区的间隔 */
}

/* 语音播报按钮样式 */
.speak-button {
  display: flex;
  align-items: center;
  font-size: 13px;
  color: #63728a;
  cursor: pointer;
  transition: color 0.2s;
  width: 24px;
  height: 24px;
  justify-content: center;
}

.speak-button:hover {
  color: #6366f1;
}

.speak-icon {
  font-size: 16px;
}

.message-item.user-message .message-time {
  margin-left: 0;
  margin-right: 20px;
}

.message-avatar {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: #e8f3ff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  flex-shrink: 0;
}

.message-avatar.user-avatar {
  background: #f0f2f5;
  margin-right: 0;
  margin-left: 12px;
}

.avatar-icon {
  font-size: 18px;
  color: #6366f1;
}

.message-avatar.user-avatar .avatar-icon {
  color: #8c8c8c;
}

.message-content {
  flex: 1 1 auto;
  min-width: 0;
  max-width: 100%;
}

.message-text {
  padding: 14px 18px;
  border-radius: 14px;
  line-height: 1.6;
  word-break: break-word;
  overflow-wrap: anywhere;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}

.message-item:not(.user-message) .message-text {
  background: rgba(255, 255, 255, 0.8);
  border: 1px solid rgba(242, 242, 247, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
}

.message-item.user-message .message-text {
  background: #e8f3ff;
  color: #06215c;
}

.message-image {
  max-width: 100%;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  max-height: 300px;
  object-fit: contain;

  &:hover {
    transform: scale(1.02);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  }
}

.media-rich-block {
  margin: 8px 0;
}

.media-caption {
  font-size: 12px;
  color: #666;
  margin-top: 6px;
  line-height: 1.4;
}

.message-video {
  max-width: 100%;
  border-radius: 8px;
  background: #000;
}

.message-audio {
  width: 100%;
  max-width: 420px;
}

.message-embed {
  width: 100%;
  min-height: 240px;
  max-height: 420px;
  border: none;
  border-radius: 8px;
  background: #f5f5f5;
}

.embed-denied {
  padding: 12px;
  background: #fff3cd;
  border-radius: 8px;
  color: #856404;
  font-size: 13px;
}

.interaction-card {
  margin: 10px 0;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid #e6ebf5;
  background: linear-gradient(180deg, #fafcff 0%, #f6f8fc 100%);
  max-width: 100%;
}

.interaction-card.consumed {
  opacity: 0.72;
}

.interaction-intro {
  margin-bottom: 12px;
  font-size: 14px;
  line-height: 1.55;
}

.interaction-hint {
  font-size: 12px;
  color: #888;
  margin-bottom: 10px;
}

.interaction-options {
  width: 100%;
}

.interaction-option-row {
  margin-bottom: 6px;
}

.interaction-other {
  margin-top: 12px;
}

.interaction-other-label {
  font-size: 13px;
  margin-bottom: 6px;
  color: #444;
}

.interaction-submit {
  margin-top: 12px;
}

.interaction-done-tag {
  margin-top: 8px;
  font-size: 12px;
  color: #888;
}

.question-card {
  margin: 8px 0 12px;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid #c7d2fe;
  background: #eef2ff;
}

.question-card.consumed {
  opacity: 0.75;
}

.question-label {
  font-size: 12px;
  font-weight: 600;
  color: #4338ca;
  margin-bottom: 8px;
}

.question-text {
  font-size: 14px;
  line-height: 1.6;
  color: #1f2937;
  margin-bottom: 12px;
}

/* question 卡片内 markdown 渲染样式（v-html 注入，需 :deep） */
.question-text :deep(p) {
  margin: 0 0 8px;
}
.question-text :deep(p:last-child) {
  margin-bottom: 0;
}
.question-text :deep(table) {
  border-collapse: collapse;
  margin: 8px 0;
  background: #fff;
  border-radius: 6px;
  overflow: hidden;
}
.question-text :deep(th),
.question-text :deep(td) {
  border: 1px solid #d8d8e8;
  padding: 4px 12px;
  text-align: left;
}
.question-text :deep(th) {
  background: #eef0fb;
  font-weight: 600;
}
.question-text :deep(code) {
  background: #eef0f4;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 13px;
}
.question-text :deep(ul),
.question-text :deep(ol) {
  margin: 4px 0 8px;
  padding-left: 20px;
}

.question-submit {
  margin-top: 10px;
}

.question-done-tag {
  margin-top: 8px;
  font-size: 12px;
  color: #888;
}

/* 时间样式调整 */
.message-time {
  font-size: 12px;
  color: #8a8a8e;
  /* 移除原有的边距，改为由 .message-footer 或 .user-message-time 控制 */
  margin: 0;
  text-align: left; /* 默认为左对齐 */
}

/* 用户消息的时间单独处理，使其保持在右侧（根据您的原始布局习惯） */
.user-message-time {
  margin-top: 4px;
  margin-right: 0px; /* 留出头像和内容间的距离 */
  text-align: right;
}

.markdown-content {
  font-size: 15px;

  p {
    margin: 0;
  }

  ul,
  ol {
    margin: 0 0 1em 0;
    padding-left: 1.5em;
  }

  strong {
    font-weight: 600;
  }

  em {
    font-style: italic;
  }

  a {
    color: #6366f1;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  pre {
    background: rgba(245, 245, 247, 0.8);
    border-radius: 8px;
    padding: 16px;
    overflow-x: auto;
    margin: 1em 0;
  }

  code {
    font-family: "SF Mono", "Consolas", monospace;
    font-size: 14px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 1em 0;
    background: rgba(255, 255, 255, 0.8);
    backdrop-filter: blur(5px);
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  }

  thead tr {
    background: rgba(99, 102, 241, 0.1);
  }

  td,
  th {
    border: 1px solid rgba(142, 142, 147, 0.1);
    padding: 12px;
  }

  th {
    background-color: rgba(99, 102, 241, 0.08);
    font-weight: 600;
    color: #1d1d1f;
  }
}

.document-message {
  max-width: 233px;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
  padding: 12px;
  background-color: #edf9ff;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.3s;
  border: 1px solid #e0e0e0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);

  &:hover {
    background-color: #e4e6ea;
  }
}

.document-icon {
  font-size: 20px;
  color: #6366f1;
}

.document-text {
  font-size: 14px;
  color: #333;
}

.document-reopen-icon {
  margin-left: auto;
  color: #999;
}
</style>
