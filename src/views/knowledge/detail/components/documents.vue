<template>
  <a-card class="documents-container" :bordered="false">
    <template #title>
      <a-space style="width: 100%; justify-content: space-between">
        <a-space>
          <a-button type="primary" @click.prevent="showFileList">
            <template #icon>
              <UploadOutlined />
            </template>
            上传文档
          </a-button>
          <a-button @click="urlIngestVisible = true">
            <template #icon>
              <LinkOutlined />
            </template>
            网址录入
          </a-button>
          <a-button
            :disabled="!selectedRowKeys.length"
            :loading="autoIngesting"
            @click="handleAutoIngest"
          >
            <template #icon>
              <ThunderboltOutlined />
            </template>
            一键入库
          </a-button>
          <a-button
            :disabled="!selectedRowKeys.length"
            :loading="digesting"
            @click="handleGenerateDigest"
          >
            <template #icon>
              <BulbOutlined />
            </template>
            生成摘要
          </a-button>
          <a-button
            :disabled="!selectedRowKeys.length"
            :loading="generatingQuestions"
            @click="handleBatchGenerateQuestions"
          >
            <template #icon>
              <QuestionCircleOutlined />
            </template>
            生成问题
          </a-button>
          <a-button
            danger
            :disabled="!selectedRowKeys.length"
            @click="handleBatchDelete"
          >
            <template #icon>
              <DeleteOutlined />
            </template>
            批量删除
          </a-button>
        </a-space>
        <a-space align="center">
          <a-input-search
            v-model:value="searchText"
            placeholder="搜索文件"
            style="width: 200px"
            @search="handleSearch"
          />
          <a-select
            v-model:value="filterType"
            style="width: 120px"
            placeholder="分类筛选"
            @change="handleFilter"
          >
            <a-select-option
              v-for="item in types"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </a-select-option>
          </a-select>
        </a-space>
      </a-space>
    </template>

    <a-alert
      v-if="vectorizingBanner"
      type="info"
      show-icon
      banner
      class="vectorize-banner"
      :message="`正在向量化：${vectorizingBanner.fileName}`"
    >
      <template #description>
        <div class="vectorize-banner-desc">
          <a-spin size="small" />
          <span v-if="vectorizingBanner.total > 0">
            {{ vectorizingBanner.completed }} / {{ vectorizingBanner.total }} 段
          </span>
          <span v-else>准备中…</span>
        </div>
        <a-progress
          v-if="vectorizingBanner.total > 0"
          :percent="vectorizePercent"
          status="active"
          :stroke-width="8"
        />
      </template>
    </a-alert>

    <a-table
      :columns="documentColumns"
      :data-source="documents"
      rowKey="documentGuid"
      :row-selection="{ selectedRowKeys, onChange: onSelectChange }"
      :pagination="pagination"
      @change="handleTableChange"
      :loading="loading"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'fileName'">
          <a @click="goSegment(record)">{{ record.fileName }}</a>
          <div v-if="digestMap[record.documentGuid]" class="digest-line">
            <a-tag
              v-for="topic in splitTags(digestMap[record.documentGuid].topics)"
              :key="topic"
              color="geekblue"
              class="digest-topic"
            >{{ topic }}</a-tag>
            <a-tooltip :title="digestMap[record.documentGuid].summary" placement="topLeft">
              <span class="digest-summary">{{ digestMap[record.documentGuid].summary }}</span>
            </a-tooltip>
          </div>
        </template>
        <template v-if="column.key === 'status'">
          <a-tag :color="getStatusColor(record.fileStatus)">
            {{ getStatusText(record.fileStatus) }}
          </a-tag>
        </template>
        <template v-if="column.key === 'action'">
          <a-switch
            :checked="record.fileStatus === 1"
            @change="(isChecked) => handleStatusChange(record, isChecked)"
          />
          <a-dropdown>
            <a-button type="text">
              <template #icon>
                <MoreOutlined />
              </template>
            </a-button>
            <template #overlay>
              <a-menu>
                <a-menu-item key="segment" @click="goSegment(record)">
                  <template #icon>
                    <ScissorOutlined />
                  </template>
                  分段
                </a-menu-item>
                <a-menu-item
                  key="generate-questions"
                  :disabled="generatingQuestions"
                  @click="handleGenerateQuestions(record)"
                >
                  <template #icon>
                    <QuestionCircleOutlined />
                  </template>
                  生成问题
                </a-menu-item>
                <a-menu-item
                  key="vectorize"
                  @click="handleVectorizeDocument(record)"
                >
                  <template #icon>
                    <ThunderboltOutlined />
                  </template>
                  向量化
                </a-menu-item>
                <a-menu-item key="delete" @click="handleDelete(record)">
                  <template #icon>
                    <DeleteOutlined />
                  </template>
                  删除
                </a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>
        </template>
      </template>
    </a-table>

    <keep-alive>
      <file-list
        :visible="fileListVisible"
        :knowledgeId="props.knowledgeId"
        :fileList="currentFileList"
        @update:fileList="handleFileListUpdate"
        @update:visible="(val) => (fileListVisible = val)"
        @next-step="fetchDocuments"
      />
    </keep-alive>

    <!-- 网址录入弹窗 -->
    <a-modal
      v-model:open="urlIngestVisible"
      title="网址录入"
      :confirm-loading="urlIngesting"
      ok-text="录入"
      cancel-text="取消"
      @ok="handleUrlIngest"
    >
      <a-form layout="vertical">
        <a-form-item label="网页地址（http/https）">
          <a-input
            v-model:value="ingestUrlValue"
            placeholder="https://example.com/article"
            @press-enter="handleUrlIngest"
          />
        </a-form-item>
        <a-form-item>
          <a-checkbox v-model:checked="ingestUrlAutoChunk">
            录入后自动分段并向量化（一键入库）
          </a-checkbox>
        </a-form-item>
      </a-form>
    </a-modal>
  </a-card>
</template>

<script setup lang="ts">
import api from "@/api/api";
import { ref, onMounted, computed } from "vue";
import { message, Modal } from "ant-design-vue";
import type { TablePaginationConfig } from "ant-design-vue";
import {
  UploadOutlined,
  DeleteOutlined,
  MoreOutlined,
  ThunderboltOutlined,
  LinkOutlined,
  BulbOutlined,
  ScissorOutlined,
  QuestionCircleOutlined,
} from "@ant-design/icons-vue";
import { documentColumns } from "../config";
import FileList from "./file-upload.vue";
import { useRouter } from "vue-router";

const props = defineProps<{
  knowledgeId: string;
}>();

const emit = defineEmits<{
  (e: "goto-questions"): void;
}>();

const filterType = ref<string | undefined>(undefined);
const fileListVisible = ref(false);
const currentFileList = ref<any[]>([]);
const router = useRouter();
const loading = ref(false);
const documents = ref<any[]>([]);
const selectedRowKeys = ref<string[]>([]);
const pagination = ref<TablePaginationConfig>({
  total: 0,
  current: 1,
  pageSize: 10,
  showSizeChanger: true,
  showQuickJumper: true,
});
const searchText = ref("");
const urlIngestVisible = ref(false);
const urlIngesting = ref(false);
const ingestUrlValue = ref("");
const ingestUrlAutoChunk = ref(true);
const autoIngesting = ref(false);
const digesting = ref(false);
const generatingQuestions = ref(false);
const digestMap = ref<Record<string, { summary: string; keywords: string; topics: string }>>({});
const vectorizingBanner = ref<{
  fileName: string;
  completed: number;
  total: number;
} | null>(null);

const vectorizePercent = computed(() => {
  const b = vectorizingBanner.value;
  if (!b || b.total <= 0) return 0;
  return Math.min(100, Math.round((b.completed / b.total) * 100));
});
const types = [
  { value: "0", label: "关闭" },
  { value: "1", label: "启用" },
  { value: "2", label: "生成中" },
  { value: "3", label: "生成失败" },
  { value: "4", label: "向量中" },
  { value: "5", label: "向量失败" },
  { value: "-1", label: "全部" },
];

const onSelectChange = (keys: string[]) => {
  selectedRowKeys.value = keys;
};
const getStatusColor = (status: number) => {
  const colors: Record<number, string> = {
    0: "#dddddd",
    1: "#2ecc40",
    2: "processing",
    3: "error",
    4: "processing",
    5: "error",
  };
  const color = colors[status];
  return color || "未知";
};

const getStatusText = (status: number) => {
  const texts: Record<number, string> = {
    0: "关闭",
    1: "启用",
    2: "生成中",
    3: "生成失败",
    4: "向量中",
    5: "向量失败",
  };
  const text = texts[status];
  return text || "未知";
};

const handleFileListUpdate = async (newFileList: any[]) => {
  currentFileList.value = newFileList;
  await fetchDocuments();
};

const handleBatchDelete = () => {
  Modal.confirm({
    title: "确认删除",
    content: `确定要删除选中的 ${selectedRowKeys.value.length} 个文档吗？`,
    okText: "确定",
    cancelText: "取消",
    onOk: async () => {
      try {
        await api.deleteKnowledgeBaseFiles(selectedRowKeys.value);
        documents.value = documents.value.filter(
          (doc) => !selectedRowKeys.value.includes(doc.documentGuid)
        );
        message.success("删除成功");
        selectedRowKeys.value = [];
        await fetchDocuments();
      } catch (error) {
        console.error("批量删除文件时出错:", error);
        message.error("删除失败，请稍后重试");
      }
    },
  });
};

const handleDelete = (record: any) => {
  Modal.confirm({
    title: "确认删除",
    content: `确定要删除文档"${record.fileName}"吗？`,
    okText: "确定",
    cancelText: "取消",
    onOk: async () => {
      try {
        const documentIdsArray = [record.documentGuid];
        await api.deleteKnowledgeBaseFiles(documentIdsArray);
        const index = documents.value.findIndex(
          (item) => item.documentGuid === record.documentGuid
        );
        if (index !== -1) {
          documents.value.splice(index, 1);
        }
        message.success("删除成功");
        await fetchDocuments();
      } catch (error) {
        console.error("删除文件时出错:", error);
        message.error("删除失败，请稍后重试");
      }
    },
  });
};

const handleSearch = async () => {
  loading.value = true;
  const value = searchText.value;
  try {
    const body = {
      pageIndex: pagination.value.current,
      pageSize: pagination.value.pageSize,
      sortedBy: "name",
      sortType: "asc",
      knowledgeBaseId: props.knowledgeId,
      documentName: value,
      state: -1,
    };
    const response = await api.getKnowledgeBaseFiles(body);
    documents.value = response.data.pageList;
    pagination.value.total = response.data.totalCount;
  } catch (error) {
    console.error("搜索知识库文件失败:", error);
    message.error("搜索文档失败，请稍后重试");
  } finally {
    loading.value = false;
  }
};

const handleFilter = async () => {
  loading.value = true;
  try {
    const body = {
      pageIndex: pagination.value.current,
      pageSize: pagination.value.pageSize,
      sortedBy: "name",
      sortType: "asc",
      knowledgeBaseId: props.knowledgeId,
      documentName: searchText.value,
      state: parseInt(filterType.value, 10),
    };
    const response = await api.getKnowledgeBaseFiles(body);
    documents.value = response.data.pageList;
    pagination.value.total = response.data.totalCount;
  } catch (error) {
    console.error("筛选知识库文件失败:", error);
    message.error("筛选文档失败，请稍后重试");
  } finally {
    loading.value = false;
  }
};

const fetchDocuments = async () => {
  loading.value = true;
  try {
    let state;
    if (filterType.value === "all") {
      state = -1;
    } else {
      const parsedValue = parseInt(filterType.value, 10);
      state = Number.isNaN(parsedValue) ? -1 : parsedValue;
    }
    const body = {
      pageIndex: pagination.value.current,
      pageSize: pagination.value.pageSize,
      sortedBy: "name",
      sortType: "asc",
      knowledgeBaseId: props.knowledgeId,
      documentName: "",
      state: state,
    };
    const response = await api.getKnowledgeBaseFiles(body);
    documents.value = response.data.pageList;
    pagination.value.total = response.data.totalCount;
  } catch (error) {
    console.error("获取知识库文件失败:", error);
    message.error("获取文档失败，请稍后重试");
  } finally {
    loading.value = false;
  }
};

const handleUrlIngest = async () => {
  const url = ingestUrlValue.value.trim();
  if (!url) {
    message.warning("请输入网页地址");
    return;
  }
  urlIngesting.value = true;
  try {
    const res: any = await api.ingestUrl(props.knowledgeId, url);
    if (res?.code !== 200 || !res?.data) {
      message.error(res?.msg || "录入失败");
      return;
    }
    const documentId = res.data as string;
    message.success("网页已录入为文档");
    urlIngestVisible.value = false;
    ingestUrlValue.value = "";
    await fetchDocuments();
    if (ingestUrlAutoChunk.value) {
      await runAutoIngest([documentId]);
    }
  } catch (error: any) {
    console.error("网址录入失败:", error);
    message.error(error?.message || "录入失败，请稍后重试");
  } finally {
    urlIngesting.value = false;
  }
};

const handleAutoIngest = async () => {
  if (!selectedRowKeys.value.length) return;
  await runAutoIngest([...selectedRowKeys.value]);
  selectedRowKeys.value = [];
};

const runAutoIngest = async (documentIds: string[]) => {
  autoIngesting.value = true;
  const hide = message.loading(`正在自动分段并向量化 ${documentIds.length} 个文档…`, 0);
  try {
    const res: any = await api.autoIngestDocuments(documentIds);
    const results = (res?.data ?? []) as Array<{
      documentId: string;
      totalParagraphs: number;
      succeededParagraphs: number;
      failedParagraphs: number;
      errors: string[];
    }>;
    const ok = results.reduce((s, r) => s + r.succeededParagraphs, 0);
    const fail = results.reduce((s, r) => s + r.failedParagraphs, 0);
    if (fail === 0) {
      message.success(`一键入库完成：共 ${ok} 段全部成功`);
    } else {
      message.warning(`一键入库完成：成功 ${ok} 段，失败 ${fail} 段（${results.flatMap(r => r.errors).slice(0, 3).join("；")}）`);
    }
    await fetchDocuments();
  } catch (error: any) {
    console.error("一键入库失败:", error);
    message.error(error?.message || "一键入库失败，请稍后重试");
  } finally {
    hide();
    autoIngesting.value = false;
  }
};

const splitTags = (topics: string) =>
  (topics || "").split("、").map((t) => t.trim()).filter(Boolean).slice(0, 3);

const fetchDigests = async () => {
  try {
    const res: any = await api.listDigest(props.knowledgeId);
    const list = (res?.data ?? []) as Array<{
      documentGuid: string;
      summary: string;
      keywords: string;
      topics: string;
    }>;
    const map: Record<string, { summary: string; keywords: string; topics: string }> = {};
    for (const d of list) {
      map[d.documentGuid] = { summary: d.summary, keywords: d.keywords, topics: d.topics };
    }
    digestMap.value = map;
  } catch (e) {
    // 摘要拉取失败不影响文档列表
  }
};

const handleGenerateDigest = async () => {
  if (!selectedRowKeys.value.length) return;
  digesting.value = true;
  const hide = message.loading(`正在为 ${selectedRowKeys.value.length} 个文档生成知识摘要…`, 0);
  try {
    const res: any = await api.generateDigest([...selectedRowKeys.value]);
    const data = res?.data ?? {};
    if ((data.failed ?? 0) === 0) {
      message.success(`已生成 ${data.succeeded ?? 0} 份摘要`);
    } else {
      message.warning(`成功 ${data.succeeded} 份，失败 ${data.failed} 份（${(data.errors ?? []).slice(0, 2).join("；")}）`);
    }
    selectedRowKeys.value = [];
    await fetchDigests();
  } catch (e: any) {
    message.error(e?.message || "生成摘要失败");
  } finally {
    hide();
    digesting.value = false;
  }
};

const runGenerateQuestions = async (documentIds: string[], label: string) => {
  if (!documentIds.length) return;
  generatingQuestions.value = true;
  const hide = message.loading(`正在为 ${label} 生成问题…`, 0);
  try {
    const res: any = await api.generateQuestions(documentIds);
    if (res?.code !== 200) {
      message.error(res?.msg || "生成问题失败");
      return;
    }
    const data = res?.data ?? {};
    const count = data.questionCount ?? 0;
    const associated = data.associatedCount ?? 0;
    if ((data.failed ?? 0) === 0 && count > 0) {
      message.success(
        associated > 0
          ? `已生成 ${count} 个问题（已关联 ${associated} 个分段），可在左侧「问题」页查看`
          : `已生成 ${count} 个问题，可在左侧「问题」页查看`
      );
      emit("goto-questions");
    } else if (count > 0) {
      message.warning(
        `生成 ${count} 个问题（关联 ${associated}）；部分失败（${(data.errors ?? []).slice(0, 2).join("；")}）。可在「问题」页查看`
      );
      emit("goto-questions");
    } else {
      message.warning(
        (data.errors ?? []).slice(0, 2).join("；") ||
          "未生成问题：请确认文档已分段入库，且 Agent 模型补全可用"
      );
    }
  } catch (error: any) {
    console.error("生成问题时出错:", error);
    message.error(error?.message || "生成问题失败，请稍后重试");
  } finally {
    hide();
    generatingQuestions.value = false;
  }
};

const handleGenerateQuestions = async (record: any) => {
  const id = record?.documentGuid;
  if (!id) {
    message.warning("无效文档");
    return;
  }
  await runGenerateQuestions([id], record.fileName || "该文档");
};

const handleBatchGenerateQuestions = async () => {
  if (!selectedRowKeys.value.length) return;
  await runGenerateQuestions(
    [...selectedRowKeys.value],
    `${selectedRowKeys.value.length} 个文档`
  );
  selectedRowKeys.value = [];
};

const handleVectorizeDocument = async (record: any) => {
  vectorizingBanner.value = {
    fileName: record.fileName,
    completed: 0,
    total: 0,
  };
  try {
    const response = await api.getParagraphList({
      pageIndex: 1,
      pageSize: 10000,
      sortedBy: "string",
      sortType: "string",
      documentId: record.documentGuid,
    });
    const paragraphs = response.data as any[];
    if (!paragraphs?.length) {
      vectorizingBanner.value = null;
      message.warning("该文档暂无段落，请先分段或创建段落");
      return;
    }
    const total = paragraphs.length;
    const docId = String(record.documentGuid);
    vectorizingBanner.value = {
      fileName: record.fileName,
      completed: 0,
      total,
    };
    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i];
      await api.createParagraphVector({
        paragraphId: String(p.paragraphId),
        documentId: docId,
        embeddingModality: "text",
      });
      vectorizingBanner.value = {
        fileName: record.fileName,
        completed: i + 1,
        total,
      };
    }
    message.success(`向量化完成，共 ${total} 条段落`);
    await fetchDocuments();
  } catch (error) {
    console.error("向量化失败:", error);
    message.error("向量化失败，请稍后重试");
  } finally {
    vectorizingBanner.value = null;
  }
};

const handleStatusChange = async (record: any, isChecked: boolean) => {
  let state = isChecked ? 1 : 0;
  try {
    const body = {
      documentId: record.documentGuid,
      state: state,
    };
    await api.updateKnowledgeBaseDocument(body);
    message.success(`${isChecked ? "启用" : "禁用"}成功`);
    await fetchDocuments();
  } catch (error) {
    console.error("修改启用状态失败:", error);
    message.error("修改启用状态失败，请稍后重试");
  }
};

const handleTableChange = async (pag: TablePaginationConfig) => {
  pagination.value = pag;
  await fetchDocuments();
};

const goSegment = (item: any) => {
  if (
    item.contentType == "png" ||
    item.contentType == "jpg" ||
    item.contentType == "jpeg" ||
    item.contentType == "gif"
  ) {
    router.push({
      name: "knowledge-image",
      params: { name: item.fileName },
      // 后端 list 已返回签名 URL；放 query 以免 path 丢掉 ?exp=&sig=
      query: { src: item.storedPath },
    });
  } else {
    router.push({
      name: "knowledge-segment",
      params: { name: item.fileName, documentGuid: item.documentGuid },
    });
  }
};

const showFileList = () => {
  fileListVisible.value = true;
};

onMounted(() => {
  void fetchDocuments();
  void fetchDigests();
});
</script>

<style scoped lang="scss">
.digest-line {
  margin-top: 4px;
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 520px;
}

.digest-topic {
  flex-shrink: 0;
  font-size: 11px;
  line-height: 16px;
  padding: 0 6px;
}

.digest-summary {
  font-size: 12px;
  color: #8a8a8e;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vectorize-banner {
  margin-bottom: 16px;

  .vectorize-banner-desc {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
  }

  :deep(.ant-progress) {
    margin-top: 4px;
  }
}
</style>
