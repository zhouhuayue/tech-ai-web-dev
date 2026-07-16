<template>
  <div class="kb-overview">
    <a-card title="知识库概览" :bordered="false" class="mb-16">
      <template #extra>
        <a-button size="small" :loading="loading" @click="fetchAll">刷新</a-button>
      </template>
      <a-row :gutter="[16, 16]">
        <a-col :xs="12" :sm="8" :md="6" v-for="item in statItems" :key="item.label">
          <a-statistic :title="item.label" :value="item.value" :suffix="item.suffix" />
        </a-col>
      </a-row>
    </a-card>

    <a-card title="主题导航" :bordered="false">
      <a-empty v-if="!topicGroups.length" description="暂无摘要数据（在文档页选中文档点「生成摘要」，或一键入库时自动生成）" />
      <a-collapse v-else v-model:activeKey="activeTopics" ghost>
        <a-collapse-panel
          v-for="group in topicGroups"
          :key="group.topic"
          :header="`${group.topic}（${group.items.length} 份）`"
        >
          <div v-for="d in group.items" :key="d.documentGuid" class="digest-item">
            <div class="digest-item-title">{{ docNameOf(d.documentGuid) || d.documentGuid }}</div>
            <div class="digest-item-summary">{{ d.summary }}</div>
            <div class="digest-item-keywords" v-if="d.keywords">
              <a-tag v-for="k in splitTags(d.keywords)" :key="k" class="kw-tag">{{ k }}</a-tag>
            </div>
          </div>
        </a-collapse-panel>
      </a-collapse>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import api from "@/api/api";

const props = defineProps<{ knowledgeId: string }>();

const loading = ref(false);
const stats = ref<any>(null);
const digests = ref<any[]>([]);
const docNames = ref<Record<string, string>>({});
const activeTopics = ref<string[]>([]);

const statItems = computed(() => {
  const s = stats.value ?? {};
  return [
    { label: "文档总数", value: s.docCount ?? 0, suffix: "" },
    { label: "启用文档", value: s.enabledDocCount ?? 0, suffix: "" },
    { label: "知识段落", value: s.paragraphCount ?? 0, suffix: "" },
    { label: "图片段落", value: s.imageParagraphCount ?? 0, suffix: "" },
    { label: "已向量化", value: s.vectorizedCount ?? 0, suffix: "" },
    { label: "总字数", value: s.totalChars ?? 0, suffix: "" },
    { label: "摘要覆盖", value: s.digestCoverage ?? 0, suffix: "%" },
  ];
});

const topicGroups = computed(() => {
  const groups: Record<string, any[]> = {};
  for (const d of digests.value) {
    const topics = (d.topics || "未分类").split("、").map((t: string) => t.trim()).filter(Boolean);
    for (const t of topics.length ? topics : ["未分类"]) {
      (groups[t] ??= []).push(d);
    }
  }
  return Object.entries(groups)
    .map(([topic, items]) => ({ topic, items }))
    .sort((a, b) => b.items.length - a.items.length);
});

const splitTags = (s: string) => (s || "").split("、").map((t) => t.trim()).filter(Boolean).slice(0, 8);

const docNameOf = (guid: string) => docNames.value[guid];

const fetchAll = async () => {
  loading.value = true;
  try {
    const [statsRes, digestRes, docsRes]: any[] = await Promise.all([
      api.getKnowledgeBaseStats(props.knowledgeId),
      api.listDigest(props.knowledgeId),
      api.getKnowledgeBaseFiles({
        pageIndex: 1, pageSize: 500, sortedBy: "name", sortType: "asc",
        knowledgeBaseId: props.knowledgeId, documentName: "", state: -1,
      }),
    ]);
    stats.value = statsRes?.data ?? null;
    digests.value = digestRes?.data ?? [];
    const map: Record<string, string> = {};
    for (const f of docsRes?.data?.pageList ?? []) map[f.documentGuid] = f.fileName;
    docNames.value = map;
    activeTopics.value = topicGroups.value.slice(0, 3).map((g) => g.topic);
  } catch (e) {
    // 概览失败不打扰
  } finally {
    loading.value = false;
  }
};

onMounted(fetchAll);
</script>

<style scoped>
.mb-16 { margin-bottom: 16px; }

.digest-item {
  padding: 10px 12px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 8px;
  margin-bottom: 8px;
  background: rgba(255, 255, 255, 0.7);
}

.digest-item-title { font-weight: 600; font-size: 13px; }

.digest-item-summary { font-size: 12px; color: #666; margin-top: 4px; line-height: 1.6; }

.digest-item-keywords { margin-top: 6px; }

.kw-tag { font-size: 11px; }
</style>
