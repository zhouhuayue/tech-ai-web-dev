<template>
  <div class="hybrid-search-page">
    <a-card title="混合检索" :bordered="false">
      <template #extra>
        <a-space>
          <a-button size="small" :loading="healthLoading" @click="checkHealth">
            服务健康检查
          </a-button>
          <a-tag v-if="healthStatus" :color="healthOk ? 'success' : 'default'">
            {{ healthStatus }}
          </a-tag>
        </a-space>
      </template>

      <a-alert
        type="info"
        show-icon
        class="mb-16"
        :message="`当前知识库：${effectiveKbName || '（未识别，请从知识库列表进入详情）'}`"
        description="侧栏只切换页面；输入问题后请点击下方「混合检索」或「仅向量检索」才会发起请求。"
      />

      <a-form layout="vertical" :model="form">
        <a-form-item
          label="检索问题"
          name="query"
          :rules="[{ required: true, message: '请输入检索问题' }]"
        >
          <a-textarea
            v-model:value="form.query"
            :rows="3"
            placeholder="输入自然语言问题"
            allow-clear
          />
        </a-form-item>

        <a-collapse ghost>
          <a-collapse-panel key="adv" header="高级参数（可选）">
            <a-row :gutter="16">
              <a-col :xs="24" :sm="12" :md="8">
                <a-form-item label="向量 Top-K">
                  <a-input-number v-model:value="form.vectorTopK" :min="1" :max="64" class="w100" />
                </a-form-item>
              </a-col>
              <a-col :xs="24" :sm="12" :md="8">
                <a-form-item label="图遍历跳数 (1–3)">
                  <a-input-number v-model:value="form.graphHops" :min="1" :max="3" class="w100" />
                </a-form-item>
              </a-col>
              <a-col :xs="24" :sm="12" :md="8">
                <a-form-item label="图扩展段落上限">
                  <a-input-number v-model:value="form.graphParagraphBudget" :min="0" :max="200" class="w100" />
                </a-form-item>
              </a-col>
              <a-col :xs="24" :sm="12" :md="8">
                <a-form-item label="查询中匹配实体名">
                  <a-switch v-model:checked="form.matchEntitiesInQuery" />
                </a-form-item>
              </a-col>
              <a-col :xs="24" :sm="12" :md="8">
                <a-form-item label="启用关键词融合">
                  <a-switch v-model:checked="form.enableKeywordFusion" />
                </a-form-item>
              </a-col>
              <a-col :xs="24" :sm="12" :md="8">
                <a-form-item label="向量融合权重">
                  <a-input-number
                    v-model:value="form.vectorFusionWeight"
                    :min="0"
                    :max="1"
                    :step="0.05"
                    class="w100"
                  />
                </a-form-item>
              </a-col>
              <a-col :xs="24" :sm="12" :md="8">
                <a-form-item label="关键词融合权重">
                  <a-input-number
                    v-model:value="form.keywordFusionWeight"
                    :min="0"
                    :max="1"
                    :step="0.05"
                    class="w100"
                  />
                </a-form-item>
              </a-col>
            </a-row>
          </a-collapse-panel>
        </a-collapse>

        <a-space wrap>
          <a-button type="primary" :loading="hybridLoading" @click="runHybridSearch">
            混合检索
          </a-button>
          <a-button :loading="vectorLoading" @click="runVectorOnly">
            仅向量检索（对照）
          </a-button>
        </a-space>
      </a-form>

      <a-divider />

      <div v-if="hybridMeta" class="meta-row">
        <a-space wrap>
          <a-tag>耗时 {{ hybridMeta.elapsedMs }} ms</a-tag>
          <a-tag :color="hybridMeta.knowledgeGraphEnabled ? 'blue' : 'default'">
            图谱 {{ hybridMeta.knowledgeGraphEnabled ? "已配置" : "未启用" }}
          </a-tag>
          <a-tag v-if="hybridMeta.graphExpansionApplied" color="cyan">已做图扩展</a-tag>
        </a-space>
        <div v-if="hybridMeta.diagnostics" class="diag-text">
          {{ hybridMeta.diagnostics }}
        </div>
      </div>

      <a-table
        v-if="displayHits.length"
        class="mt-16"
        :columns="columns"
        :data-source="displayHits"
        :pagination="{ pageSize: 8 }"
        row-key="paragraphId"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'content'">
            <div class="content-cell">
              <a-image
                v-if="record.imageUrl"
                :src="resolveKnowledgeStaticUrl(record.imageUrl)"
                :height="96"
                style="border-radius: 6px; margin-bottom: 6px"
              />
              <div>{{ record.content }}</div>
              <div v-if="record.documentName" class="hit-source">
                出处：{{ record.documentName }}{{ record.sectionBreadcrumb ? ` > ${record.sectionBreadcrumb}` : "" }}
              </div>
            </div>
          </template>
          <template v-else-if="column.key === 'score'">
            {{ record.score?.toFixed?.(4) ?? record.score }}
          </template>
          <template v-else-if="column.key === 'source'">
            <a-tag>{{ record.source || "—" }}</a-tag>
          </template>
        </template>
      </a-table>

      <a-empty v-else-if="searched && !hybridLoading && !vectorLoading" description="无命中结果" />
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import api, {
  type HybridSearchHit,
  type HybridSearchResultData,
} from "@/api/api";
import { message } from "ant-design-vue";
import { useKnowledgeStore } from "@/stores/knowledgeStore";
import { resolveKnowledgeStaticUrl } from "@/utils/knowledgeFileUrl";

const props = defineProps<{
  /** 与后端 Milvus 集合一致的知识库名称（路由 params.name） */
  knowledgeBaseName: string;
}>();

const knowledgeStore = useKnowledgeStore();

/** 路由名、中文可能被编码；无参数时从进入详情页写入的 Pinia 读取 */
const effectiveKbName = computed(() => {
  const fromRoute = props.knowledgeBaseName?.trim();
  if (fromRoute) {
    try {
      return decodeURIComponent(fromRoute);
    } catch {
      return fromRoute;
    }
  }
  const kb = knowledgeStore.knowledgeBase as { name?: string } | null;
  return kb?.name?.trim() ?? "";
});

const form = ref({
  query: "",
  vectorTopK: 8,
  graphHops: 2,
  graphParagraphBudget: 24,
  matchEntitiesInQuery: true,
  enableKeywordFusion: true,
  vectorFusionWeight: 0.72,
  keywordFusionWeight: 0.28,
});

const hybridLoading = ref(false);
const vectorLoading = ref(false);
const healthLoading = ref(false);
const healthStatus = ref("");
const healthOk = ref(false);

const hybridHits = ref<HybridSearchHit[]>([]);
const hybridMeta = ref<HybridSearchResultData | null>(null);
const vectorHits = ref<
  Array<{
    id?: string | number;
    content?: string;
    score?: number;
    paragraphId?: string;
    paragraphTitle?: string;
    imageUrl?: string | null;
    documentName?: string | null;
    sectionBreadcrumb?: string | null;
  }>
>([]);
const mode = ref<"hybrid" | "vector">("hybrid");
const searched = ref(false);

const displayHits = computed(() => {
  if (mode.value === "vector") {
    // 纯向量接口现在与混合检索同构：带图片 URL 与文档出处，一并回显
    return vectorHits.value.map((r, i) => ({
      paragraphId: String(r.paragraphId || r.id || `vec-${i}`),
      content: r.content ?? "",
      score: typeof r.score === "number" ? r.score : 0,
      source: "vector_only",
      paragraphTitle: r.paragraphTitle ?? "",
      imageUrl: r.imageUrl ?? undefined,
      documentName: r.documentName ?? undefined,
      sectionBreadcrumb: r.sectionBreadcrumb ?? undefined,
    }));
  }
  return hybridHits.value;
});

const columns = [
  { title: "段落标题", dataIndex: "paragraphTitle", key: "paragraphTitle", width: 140, ellipsis: true },
  { title: "来源", key: "source", width: 130 },
  { title: "分数", key: "score", width: 100 },
  { title: "内容", key: "content" },
];

async function runHybridSearch() {
  const q = form.value.query?.trim();
  if (!q) {
    message.warning("请输入检索问题");
    return;
  }
  const kbName = effectiveKbName.value;
  if (!kbName) {
    message.error("缺少知识库名称，请从「知识库管理」点击卡片进入本页后再试");
    return;
  }
  hybridLoading.value = true;
  searched.value = true;
  mode.value = "hybrid";
  hybridMeta.value = null;
  hybridHits.value = [];
  try {
    const res: any = await api.hybridKnowledgeSearch({
      query: q,
      knowledgeBaseName: kbName,
      vectorTopK: form.value.vectorTopK,
      graphHops: form.value.graphHops,
      graphParagraphBudget: form.value.graphParagraphBudget,
      matchEntitiesInQuery: form.value.matchEntitiesInQuery,
      enableKeywordFusion: form.value.enableKeywordFusion,
      vectorFusionWeight: form.value.vectorFusionWeight,
      keywordFusionWeight: form.value.keywordFusionWeight,
    });
    const data = res?.data as HybridSearchResultData | undefined;
    if (res?.code !== 200 || !data) {
      message.error(res?.msg || "混合检索失败");
      return;
    }
    hybridMeta.value = data;
    hybridHits.value = data.hits || [];
    if (data.diagnostics && (!data.hits || data.hits.length === 0)) {
      message.warning(data.diagnostics);
    }
  } catch (e: any) {
    message.error(e?.message || "混合检索请求失败");
  } finally {
    hybridLoading.value = false;
  }
}

async function runVectorOnly() {
  const q = form.value.query?.trim();
  if (!q) {
    message.warning("请输入检索问题");
    return;
  }
  const kbName = effectiveKbName.value;
  if (!kbName) {
    message.error("缺少知识库名称，请从「知识库管理」点击卡片进入本页后再试");
    return;
  }
  vectorLoading.value = true;
  searched.value = true;
  mode.value = "vector";
  hybridMeta.value = null;
  vectorHits.value = [];
  try {
    const res: any = await api.vectorRetrieval({
      content: q,
      knowledgeBaseName: kbName,
      limit: form.value.vectorTopK,
    });
    // 后端可能直接返回数组（未包 ResponseModel）
    const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    vectorHits.value = list;
    if (!list.length) message.info("向量检索无结果");
  } catch (e: any) {
    message.error(e?.message || "向量检索请求失败");
  } finally {
    vectorLoading.value = false;
  }
}

async function checkHealth() {
  healthLoading.value = true;
  healthStatus.value = "";
  healthOk.value = false;
  try {
    const res: any = await api.getKnowledgeServiceHealth();
    const healthy = res?.status === "Healthy" || res?.status === "Degraded";
    healthOk.value = !!healthy;
    healthStatus.value = res?.status
      ? `Health: ${res.status}`
      : JSON.stringify(res)?.slice(0, 120) || "已响应";
  } catch (e: any) {
    healthStatus.value = e?.response?.status
      ? `HTTP ${e.response.status}`
      : "不可用（请配置 vite 代理 /health）";
  } finally {
    healthLoading.value = false;
  }
}
</script>

<style scoped lang="scss">
.hybrid-search-page {
  max-width: 1200px;
}
.mb-16 {
  margin-bottom: 16px;
}
.mt-16 {
  margin-top: 16px;
}
.w100 {
  width: 100%;
}
.meta-row {
  margin-top: 8px;
}
.diag-text {
  margin-top: 8px;
  color: #8c8c8c;
  font-size: 13px;
}
.content-cell {
  white-space: pre-wrap;
  max-height: 200px;
  overflow: auto;
  font-size: 13px;
  line-height: 1.5;
}

.hit-source {
  margin-top: 4px;
  font-size: 12px;
  color: #8a8a8e;
}
</style>
