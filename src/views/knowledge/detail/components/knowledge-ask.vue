<template>
  <div class="kb-ask">
    <a-card title="知识问答" :bordered="false">
      <a-alert
        type="info"
        show-icon
        class="mb-16"
        :message="`向「${effectiveKbName || '当前知识库'}」提问，答案由检索结果合成并标注引用编号`"
      />
      <div class="ask-input">
        <a-textarea
          v-model:value="question"
          :rows="2"
          placeholder="输入问题，例如：设备巡检的周期要求是什么？"
          @keydown.enter.exact.prevent="ask"
        />
        <a-button type="primary" :loading="asking" @click="ask">提问</a-button>
      </div>

      <template v-if="hasResult">
        <a-divider>答案</a-divider>
        <div class="answer-box" v-html="answerHtml"></div>

        <a-divider>引用资料（{{ hits.length }} 条）</a-divider>
        <div v-for="(h, i) in hits" :key="h.paragraphId || `hit-${i}`" class="ref-item">
          <div class="ref-head">
            <a-tag color="geekblue">[{{ i + 1 }}]</a-tag>
            <span class="ref-source">
              {{ h.documentName || h.paragraphTitle || "未知来源" }}{{ h.sectionBreadcrumb ? ` > ${h.sectionBreadcrumb}` : "" }}
            </span>
            <span class="ref-score">{{ formatScore(h.score) }}</span>
          </div>
          <a-image
            v-if="h.imageUrl"
            :src="resolveKnowledgeStaticUrl(h.imageUrl)"
            :height="80"
            style="border-radius: 6px; margin: 4px 0"
          />
          <div class="ref-content">{{ h.content }}</div>
        </div>
      </template>
      <a-empty v-else-if="asked && !asking" description="没有得到答案" />
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { message } from "ant-design-vue";
import MarkdownIt from "markdown-it";
import api from "@/api/api";
import { useKnowledgeStore } from "@/stores/knowledgeStore";
import { resolveKnowledgeStaticUrl } from "@/utils/knowledgeFileUrl";

type AskHit = {
  paragraphId: string;
  content: string;
  score?: number;
  paragraphTitle?: string;
  imageUrl?: string;
  documentName?: string;
  sectionBreadcrumb?: string;
};

const props = defineProps<{ knowledgeBaseName: string }>();
const knowledgeStore = useKnowledgeStore();
const md = new MarkdownIt({ breaks: true });

const effectiveKbName = computed(() => {
  const fromRoute = props.knowledgeBaseName?.trim();
  if (fromRoute) {
    try { return decodeURIComponent(fromRoute); } catch { return fromRoute; }
  }
  return (knowledgeStore.knowledgeBase as { name?: string } | null)?.name?.trim() ?? "";
});

const question = ref("");
const asking = ref(false);
const asked = ref(false);
const answer = ref("");
const hits = ref<AskHit[]>([]);

const hasResult = computed(() => !!answer.value.trim() || hits.value.length > 0);

const answerHtml = computed(() => {
  const text = answer.value || "";
  if (!text) return "<p class=\"answer-fallback\">（未生成文字答案，请查看下方引用资料）</p>";
  try {
    return md.render(text);
  } catch {
    return `<p>${escapeHtml(text)}</p>`;
  }
});

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatScore(score: unknown) {
  return typeof score === "number" && Number.isFinite(score) ? score.toFixed(3) : "";
}

/** 兼容 ResponseModel 包装 / 拦截器已解包 / PascalCase */
function unwrapAskPayload(res: any): { answer: string; hits: AskHit[]; code?: number; msg?: string } {
  if (!res || typeof res !== "object") {
    return { answer: "", hits: [] };
  }

  const code = res.code ?? res.Code;
  const msg = res.msg ?? res.Msg ?? res.message;

  // 常见：{ code, msg, data: { answer, hits } }
  let payload = res.data ?? res.Data ?? null;

  // 若拦截器已解包成 { answer, hits }
  if (
    payload == null &&
    (res.answer != null || res.Answer != null || res.hits != null || res.Hits != null)
  ) {
    payload = res;
  }

  // 偶发双层 data
  if (payload && typeof payload === "object" && (payload.data != null || payload.Data != null)) {
    const inner = payload.data ?? payload.Data;
    if (inner && typeof inner === "object" && (inner.answer != null || inner.Answer != null || inner.hits || inner.Hits)) {
      payload = inner;
    }
  }

  if (typeof payload === "string") {
    return { answer: payload, hits: [], code, msg };
  }

  if (!payload || typeof payload !== "object") {
    return { answer: "", hits: [], code, msg };
  }

  const rawAnswer = payload.answer ?? payload.Answer ?? "";
  const rawHits = payload.hits ?? payload.Hits ?? [];
  const list = Array.isArray(rawHits) ? rawHits.map(normalizeHit) : [];

  return {
    answer: typeof rawAnswer === "string" ? rawAnswer : String(rawAnswer ?? ""),
    hits: list,
    code,
    msg,
  };
}

function normalizeHit(h: any, index: number): AskHit {
  if (!h || typeof h !== "object") {
    return { paragraphId: `hit-${index}`, content: "" };
  }
  return {
    paragraphId: String(h.paragraphId ?? h.ParagraphId ?? `hit-${index}`),
    content: String(h.content ?? h.Content ?? ""),
    score: typeof (h.score ?? h.Score) === "number" ? (h.score ?? h.Score) : undefined,
    paragraphTitle: h.paragraphTitle ?? h.ParagraphTitle ?? undefined,
    imageUrl: h.imageUrl ?? h.ImageUrl ?? undefined,
    documentName: h.documentName ?? h.DocumentName ?? undefined,
    sectionBreadcrumb: h.sectionBreadcrumb ?? h.SectionBreadcrumb ?? undefined,
  };
}

const ask = async () => {
  const q = question.value.trim();
  if (!q) {
    message.warning("请输入问题");
    return;
  }
  if (!effectiveKbName.value) {
    message.error("缺少知识库名称，请从知识库列表进入");
    return;
  }
  asking.value = true;
  asked.value = true;
  answer.value = "";
  hits.value = [];
  try {
    const res: any = await api.askKnowledge(effectiveKbName.value, q);
    const parsed = unwrapAskPayload(res);
    if (parsed.code != null && parsed.code !== 200) {
      message.error(parsed.msg || "问答失败");
      return;
    }
    answer.value = parsed.answer;
    hits.value = parsed.hits;
    if (!parsed.answer.trim() && !parsed.hits.length) {
      message.info(parsed.msg || "没有得到答案");
    }
  } catch (e: any) {
    message.error(e?.message || "问答失败");
  } finally {
    asking.value = false;
  }
};
</script>

<style scoped>
.mb-16 { margin-bottom: 16px; }

.ask-input {
  display: flex;
  gap: 8px;
  align-items: flex-end;
}

.answer-box {
  padding: 12px 16px;
  background: rgba(99, 102, 241, 0.05);
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.7;
  color: #1f2937;
}

.answer-box :deep(p) {
  margin: 0 0 0.6em;
  color: inherit;
}

.answer-box :deep(p:last-child) {
  margin-bottom: 0;
}

.ref-item {
  padding: 8px 12px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 8px;
  margin-bottom: 8px;
}

.ref-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.ref-source { color: #555; font-weight: 600; }

.ref-score { margin-left: auto; color: #aaa; }

.ref-content {
  font-size: 12px;
  color: #666;
  margin-top: 4px;
  max-height: 88px;
  overflow: auto;
  white-space: pre-wrap;
}
</style>
