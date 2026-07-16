<template>
  <a-drawer
    :open="open"
    title="知识更新提议审核"
    width="720"
    destroy-on-close
    @update:open="$emit('update:open', $event)"
    @after-open-change="afterOpenChange"
  >
    <a-space direction="vertical" style="width: 100%" size="middle">
      <a-space wrap>
        <a-button size="small" @click="loadList">刷新</a-button>
        <span class="muted">需配置 VITE_KNOWLEDGE_PROPOSAL_MANAGE_KEY</span>
      </a-space>
      <a-table
        :columns="cols"
        :data-source="rows"
        row-key="proposalId"
        :loading="loading"
        size="small"
        :pagination="false"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'act'">
            <a-button type="link" size="small" @click="openDetail(record.proposalId)">详情</a-button>
          </template>
          <template v-else-if="column.key === 'createdUtc'">
            {{ fmtTime(record.createdUtc) }}
          </template>
          <template v-else-if="column.key === 'preview'">
            <span class="ellipsis">{{ record.contentPreview }}</span>
          </template>
        </template>
      </a-table>
    </a-space>

    <a-modal
      v-model:open="detailOpen"
      title="提议详情"
      width="820px"
      :footer="null"
      destroy-on-close
      @cancel="detailOpen = false"
    >
      <a-spin :spinning="detailLoading">
        <a-descriptions v-if="detail" bordered size="small" :column="1">
          <a-descriptions-item label="proposalId">{{ detail.proposalId }}</a-descriptions-item>
          <a-descriptions-item label="status">{{ detail.status }}</a-descriptions-item>
          <a-descriptions-item label="category">{{ detail.category }}</a-descriptions-item>
          <a-descriptions-item label="runId">{{ detail.runId || "—" }}</a-descriptions-item>
          <a-descriptions-item label="sessionKey">{{ detail.sessionKey || "—" }}</a-descriptions-item>
          <a-descriptions-item label="content">{{ detail.content }}</a-descriptions-item>
          <a-descriptions-item v-if="detail.sourceRefJson" label="source">{{ detail.sourceRefJson }}</a-descriptions-item>
          <a-descriptions-item v-if="detail.conflictDetail" label="conflict">{{ detail.conflictDetail }}</a-descriptions-item>
        </a-descriptions>

        <a-divider />

        <a-typography-text type="secondary">采纳时可编辑入库正文（将覆盖原文入库）</a-typography-text>
        <a-textarea v-model:value="editedBody" :rows="8" style="margin-top: 8px" />

        <a-space style="margin-top: 16px" wrap>
          <a-popconfirm title="拒绝此提议？" @confirm="doReject">
            <a-button danger size="small" :loading="actionLoading">拒绝</a-button>
          </a-popconfirm>
          <a-button type="primary" size="small" :loading="actionLoading" @click="doAccept">
            采纳并入库
          </a-button>
        </a-space>
      </a-spin>
    </a-modal>
  </a-drawer>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { message } from "ant-design-vue";
import type { ProposalListItem, ProposalDetail } from "@/api/knowledgeProposal";
import {
  fetchProposalList,
  fetchProposalDetail,
  confirmProposal,
} from "@/api/knowledgeProposal";

defineProps<{ open: boolean }>();
defineEmits<{ (e: "update:open", v: boolean): void }>();

const loading = ref(false);
const rows = ref<ProposalListItem[]>([]);
const detailOpen = ref(false);
const detailLoading = ref(false);
const detail = ref<ProposalDetail | null>(null);
const editedBody = ref("");
const actionLoading = ref(false);

const cols = [
  {
    title: "proposalId",
    dataIndex: "proposalId",
    key: "proposalId",
    width: 240,
    ellipsis: true,
  },
  { title: "类别", dataIndex: "category", key: "category", width: 96 },
  { title: "状态", dataIndex: "status", key: "status", width: 120 },
  { title: "时间", key: "createdUtc", width: 160 },
  { title: "预览", key: "preview", ellipsis: true },
  { title: "", key: "act", width: 72 },
];

function fmtTime(s: string) {
  try {
    return new Date(s).toLocaleString();
  } catch {
    return s;
  }
}

async function loadList() {
  loading.value = true;
  try {
    const r = await fetchProposalList({ skip: 0, take: 100 });
    rows.value = r.items || [];
    if (!rows.value.length) {
      message.info("暂无记录（后端默认仅 awaiting_confirmation / conflict_review）");
    }
  } catch (e: any) {
    message.error(e?.message ?? "加载失败");
  } finally {
    loading.value = false;
  }
}

async function afterOpenChange(open: boolean) {
  if (open) await loadList();
}

async function openDetail(pid: string) {
  detailOpen.value = true;
  detailLoading.value = true;
  detail.value = null;
  editedBody.value = "";
  try {
    detail.value = await fetchProposalDetail(pid);
    editedBody.value = detail.value.content || "";
  } catch (e: any) {
    message.error(e?.message ?? "详情失败");
    detailOpen.value = false;
  } finally {
    detailLoading.value = false;
  }
}

async function doReject() {
  if (!detail.value) return;
  actionLoading.value = true;
  try {
    const json = await confirmProposal({
      proposalId: detail.value.proposalId,
      action: "reject",
    });
    message.success(json || "已拒绝");
    detailOpen.value = false;
    await loadList();
  } catch (e: any) {
    message.error(e?.message ?? "操作失败");
  } finally {
    actionLoading.value = false;
  }
}

async function doAccept() {
  if (!detail.value) return;
  actionLoading.value = true;
  try {
    const json = await confirmProposal({
      proposalId: detail.value.proposalId,
      action: "accept",
      editedContent: editedBody.value?.trim()?.length ? editedBody.value : undefined,
    });
    message.success(json || "已采纳");
    detailOpen.value = false;
    await loadList();
  } catch (e: any) {
    message.error(e?.message ?? "操作失败");
  } finally {
    actionLoading.value = false;
  }
}
</script>

<style scoped>
.muted {
  color: #999;
  font-size: 12px;
}
.ellipsis {
  display: inline-block;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
</style>
