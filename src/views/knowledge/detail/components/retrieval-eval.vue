<template>
  <div class="kb-eval">
    <a-card title="检索质量评测" :bordered="false" class="mb-16">
      <template #extra>
        <a-button type="primary" :loading="running" :disabled="!cases.length" @click="runEval">
          跑批评测
        </a-button>
      </template>

      <a-alert
        type="info"
        show-icon
        class="mb-16"
        message="金标准用例 = 问题 + 应命中的关键词（顿号分隔，任一出现在 Top5 命中正文即判中）。每次调参/换模型后跑一遍，用指标验证效果变化。"
      />

      <div class="case-form">
        <a-input v-model:value="newQuestion" placeholder="评测问题，如：巡检周期是多久" class="grow" />
        <a-input v-model:value="newKeywords" placeholder="应命中关键词（顿号分隔），如：巡检、每周" class="grow" />
        <a-input v-model:value="newNote" placeholder="备注（可选）" style="width: 160px" />
        <a-button :loading="adding" @click="addCase">添加用例</a-button>
      </div>

      <a-table
        :columns="caseColumns"
        :data-source="cases"
        row-key="id"
        size="small"
        :pagination="{ pageSize: 10 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'action'">
            <a-popconfirm title="删除该用例？" ok-text="删除" cancel-text="取消" @confirm="removeCase(record)">
              <a-button type="text" size="small" danger>删除</a-button>
            </a-popconfirm>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-card v-if="report" title="评测报告" :bordered="false">
      <a-row :gutter="[16, 16]" class="mb-16">
        <a-col :span="6"><a-statistic title="HitRate@5" :value="report.hitRateAt5" suffix="%" /></a-col>
        <a-col :span="6"><a-statistic title="MRR" :value="report.mrr" /></a-col>
        <a-col :span="6"><a-statistic title="空召回率" :value="report.emptyRate" suffix="%" /></a-col>
        <a-col :span="6"><a-statistic title="平均耗时" :value="report.avgElapsedMs" suffix="ms" /></a-col>
      </a-row>
      <a-table
        :columns="detailColumns"
        :data-source="report.details"
        row-key="caseId"
        size="small"
        :pagination="{ pageSize: 10 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'hit'">
            <a-tag :color="record.hit ? 'success' : 'error'">{{ record.hit ? `第${record.rank}位命中` : "未命中" }}</a-tag>
          </template>
        </template>
      </a-table>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { message } from "ant-design-vue";
import api from "@/api/api";

const props = defineProps<{ knowledgeId: string }>();

const cases = ref<any[]>([]);
const report = ref<any>(null);
const adding = ref(false);
const running = ref(false);
const newQuestion = ref("");
const newKeywords = ref("");
const newNote = ref("");

const caseColumns = [
  { title: "问题", dataIndex: "question", key: "question", ellipsis: true },
  { title: "应命中关键词", dataIndex: "expectedKeywords", key: "expectedKeywords", width: 220, ellipsis: true },
  { title: "备注", dataIndex: "note", key: "note", width: 140, ellipsis: true },
  { title: "", key: "action", width: 70 },
];

const detailColumns = [
  { title: "问题", dataIndex: "question", key: "question", ellipsis: true },
  { title: "结果", key: "hit", width: 110 },
  { title: "返回条数", dataIndex: "returned", key: "returned", width: 90 },
  { title: "耗时(ms)", dataIndex: "elapsedMs", key: "elapsedMs", width: 90 },
];

const fetchCases = async () => {
  try {
    const res: any = await api.evalListCases(props.knowledgeId);
    cases.value = res?.data ?? [];
  } catch (e) {
    // 忽略
  }
};

const addCase = async () => {
  if (!newQuestion.value.trim() || !newKeywords.value.trim()) {
    message.warning("问题与关键词都要填");
    return;
  }
  adding.value = true;
  try {
    await api.evalAddCase({
      knowledgeBaseId: props.knowledgeId,
      question: newQuestion.value.trim(),
      expectedKeywords: newKeywords.value.trim(),
      note: newNote.value.trim() || undefined,
    });
    newQuestion.value = "";
    newKeywords.value = "";
    newNote.value = "";
    await fetchCases();
    message.success("已添加");
  } catch (e: any) {
    message.error(e?.message || "添加失败");
  } finally {
    adding.value = false;
  }
};

const removeCase = async (record: any) => {
  try {
    await api.evalDeleteCase(record.id);
    cases.value = cases.value.filter((c) => c.id !== record.id);
  } catch (e: any) {
    message.error(e?.message || "删除失败");
  }
};

const runEval = async () => {
  running.value = true;
  const hide = message.loading("正在跑批评测…", 0);
  try {
    const res: any = await api.evalRun(props.knowledgeId);
    if (res?.code !== 200) {
      message.error(res?.msg || "评测失败");
      return;
    }
    report.value = res.data;
    message.success(`评测完成：HitRate@5 = ${res.data.hitRateAt5}%`);
  } catch (e: any) {
    message.error(e?.message || "评测失败");
  } finally {
    hide();
    running.value = false;
  }
};

onMounted(fetchCases);
</script>

<style scoped>
.mb-16 { margin-bottom: 16px; }

.case-form {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.grow { flex: 1; }
</style>
