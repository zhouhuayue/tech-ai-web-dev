<template>
  <a-layout class="knowledge-container">
    <ManageHeader title="模型管理" :subtitle="statusSubtitle">
      <template #actions>
        <a-input-search
          v-model:value="searchText"
          placeholder="搜索模型 ID / 名称"
          allow-clear
          class="search-input"
        />
        <a-select
          v-model:value="filterType"
          style="width: 130px"
          placeholder="分类筛选"
          class="custom-select"
        >
          <a-select-option :value="''">全部</a-select-option>
          <a-select-option
            v-for="item in types"
            :key="item.value"
            :value="item.value"
          >
            {{ item.label }}
          </a-select-option>
        </a-select>
        <a-button type="primary" @click="showAddModal" class="add-button">
          <template #icon>
            <PlusOutlined />
          </template>
          添加模型
        </a-button>
      </template>
    </ManageHeader>

    <a-layout-content class="knowledge-content">
      <!-- 加载骨架屏：首次拉取时占位，避免空白闪烁 -->
      <a-row v-if="loading" :gutter="[24, 24]">
        <a-col :xs="24" :sm="12" :md="8" :lg="6" v-for="n in 8" :key="n">
          <a-card class="knowledge-card">
            <a-skeleton active :paragraph="{ rows: 2 }" style="padding: 20px" />
          </a-card>
        </a-col>
      </a-row>

      <a-row v-else :gutter="[24, 24]">
        <a-col
          :xs="24"
          :sm="12"
          :md="8"
          :lg="6"
          v-for="item in filteredKnowledgeList"
          :key="item.id"
        >
          <a-card hoverable class="knowledge-card">
            <div class="card-inner-content">
              <div
                class="card-cover-overlay"
                @click.prevent="showEditModal(item)"
              >
                <img
                  src="/static/model/UI.png"
                  alt="more"
                  class="cover-icon"
                />
              </div>
              <div class="card-text-content">
                <div class="card-header-actions">
                  <a-tooltip :title="item.modelId">
                    <a
                      type="link"
                      @click.prevent="showEditModal(item)"
                      class="card-title"
                    >
                      {{ item.modelId }}
                    </a>
                  </a-tooltip>
                  <a-dropdown :trigger="['click']">
                    <a-button type="text" class="more-actions-btn">
                      <img
                        src="/static/knowledge/more.png"
                        alt="more"
                        class="more-icon"
                      />
                    </a-button>
                    <template #overlay>
                      <a-menu>
                        <a-menu-item key="edit" @click="showEditModal(item)">
                          <EditOutlined /> 编辑
                        </a-menu-item>
                        <a-menu-item key="copy" @click="copyModelId(item)">
                          <CopyOutlined /> 复制模型 ID
                        </a-menu-item>
                        <a-menu-item key="delete" @click="handleDelete(item)">
                          <DeleteOutlined /> 删除
                        </a-menu-item>
                      </a-menu>
                    </template>
                  </a-dropdown>
                </div>
                <p class="p-descrip">{{ item.description || "暂无描述" }}</p>
                <div class="card-footer-info">
                  <a-tag :color="getTypeColor(getTypeLabel(item.type))">{{
                    getTypeLabel(item.type)
                  }}</a-tag>
                  <a-tooltip v-if="item.endPoint" :title="item.endPoint">
                    <span class="endpoint-text">
                      <ApiOutlined /> {{ shortEndpoint(item.endPoint) }}
                    </span>
                  </a-tooltip>
                </div>
              </div>
            </div>
          </a-card>
        </a-col>
      </a-row>

      <a-empty
        v-if="!loading && filteredKnowledgeList.length === 0"
        :description="emptyDescription"
        class="empty-state"
      >
        <template #image>
          <img src="/static/empty.png" alt="empty" class="empty-icon" />
        </template>
      </a-empty>
    </a-layout-content>

    <!-- 新增/编辑模型弹窗 -->
    <model-edit
      :visible="modalVisible"
      :is-edit="isEdit"
      :current-item="currentItem"
      @success="handleEditSuccess"
      @update:visible="(val) => (modalVisible = val)"
    />
  </a-layout>
</template>

<script setup lang="ts">
import agent from "@/api/agent";
import { ref, computed } from "vue";
import { message, Modal } from "ant-design-vue";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CopyOutlined,
  ApiOutlined,
} from "@ant-design/icons-vue";
import modelEdit from "./popup/model-edit.vue";
import ManageHeader from "@/components/ManageHeader.vue";
import { onMounted } from "vue";

const modalVisible = ref(false);
const isEdit = ref(false);
const currentItem = ref<any>(null);
const filterType = ref<number | "">("");
const searchText = ref("");
const loading = ref(false);

const types = [
  { value: 1, label: "大语言模型" },
  { value: 2, label: "向量模型" },
  { value: 3, label: "语音识别" },
  { value: 4, label: "语音合成" },
  { value: 5, label: "重排模型" },
  { value: 6, label: "视觉模型" },
  { value: 7, label: "图片生成" },
];

const knowledgeList = ref<any[]>([]);

// 搜索(modelId/描述) + 分类筛选；类型统一按数字比较，避免字符串/数字不相等导致筛选失效
const filteredKnowledgeList = computed(() => {
  const kw = searchText.value.trim().toLowerCase();
  return knowledgeList.value.filter((item) => {
    const matchType =
      filterType.value === "" || Number(item.type) === Number(filterType.value);
    const matchKw =
      !kw ||
      String(item.modelId ?? "").toLowerCase().includes(kw) ||
      String(item.description ?? "").toLowerCase().includes(kw);
    return matchType && matchKw;
  });
});

// 副标题：反映筛选结果与总数
const statusSubtitle = computed(() => {
  const total = knowledgeList.value.length;
  const shown = filteredKnowledgeList.value.length;
  return shown === total ? `共 ${total} 个模型` : `筛选出 ${shown} / 共 ${total} 个模型`;
});

// 空状态文案：区分“加载中/无匹配/无数据”
const emptyDescription = computed(() => {
  if (knowledgeList.value.length === 0) return "暂无数据";
  return "没有符合条件的模型";
});

const getTypeColor = (type: string) => {
  const colors: Record<string, string> = {
    大语言模型: "blue",
    向量模型: "purple",
    语音识别: "green",
    语音合成: "gold",
    重排模型: "cyan",
    视觉模型: "orange",
    图片生成: "pink",
  };
  return colors[type] || "default";
};

const getTypeLabel = (value: number) => {
  const type = types.find((item) => item.value === value);
  return type ? type.label : "未知分类";
};

// 端点缩略：只保留 host(:port)，完整地址靠 tooltip 展示
const shortEndpoint = (url: string) => {
  if (!url) return "";
  try {
    return new URL(url).host;
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0];
  }
};

const copyModelId = async (item: any) => {
  try {
    await navigator.clipboard.writeText(String(item.modelId ?? ""));
    message.success("已复制模型 ID");
  } catch {
    message.error("复制失败");
  }
};

const showAddModal = () => {
  isEdit.value = false;
  currentItem.value = null;
  modalVisible.value = true;
};

const showEditModal = (item: any) => {
  isEdit.value = true;
  currentItem.value = item;
  modalVisible.value = true;
};

const fetchModelList = async () => {
  loading.value = true;
  try {
    const response = await agent.model.list();
    knowledgeList.value = response.data || [];
  } catch (error) {
    console.error("获取模型列表失败:", error);
    message.error("获取模型列表失败，请稍后重试");
  } finally {
    loading.value = false;
  }
};

const handleEditSuccess = () => {
  fetchModelList();
};

const handleDelete = (item: any) => {
  Modal.confirm({
    title: "确认删除",
    content: `确定要删除模型"${item.modelId}"吗？此操作将让使用此模型的工作流失效，需重新部署。`,
    okText: "确定",
    cancelText: "取消",
    onOk: async () => {
      try {
        await agent.model.delete(item.id);
        const index = knowledgeList.value.findIndex((k) => k.id === item.id);
        if (index !== -1) {
          knowledgeList.value.splice(index, 1);
          message.success("删除成功");
        }
      } catch (error) {
        console.error("删除模型失败:", error);
        message.error("删除模型失败，请稍后重试");
      }
    },
  });
};

onMounted(fetchModelList);
</script>

<style scoped lang="scss">
@use "@/styles/brand.scss" as brand;

.knowledge-container {
  min-height: 100vh;
  background: linear-gradient(rgba(99, 102, 241, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(99, 102, 241, 0.06) 1px, transparent 1px),
    linear-gradient(135deg, #f4f6ff 0%, #eef1fb 50%, #f7f0fc 100%);
  background-size: 22px 22px, 22px 22px, 100% 100%;
  display: flex;
  flex-direction: column;
  padding: 0;

  .knowledge-header {
    background: rgba(255, 255, 255, 0.85);
    backdrop-filter: blur(12px);
    padding: 0;
    box-shadow: 0 4px 22px rgba(99, 102, 241, 0.1);
    border-bottom-left-radius: 16px;
    border-bottom-right-radius: 16px;
    position: sticky;
    top: 0;
    z-index: 100;
    min-height: 72px;

    :deep(.ant-page-header) {
      padding: 16px 32px;
    }

    .custom-select {
      border-radius: 8px;
      .ant-select-selector {
        border-radius: 8px !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
      }
    }

    .add-button {
      border-radius: 8px;
      font-weight: 500;
    }
  }

  .search-input {
    width: 220px;
  }

  .knowledge-content {
    padding: 32px 32px;
  }

  :deep(.ant-card-body) {
    padding: 0;
  }

  :deep(.more-actions-btn) {
    padding: 0;
    border-radius: 8px;
    right: 0;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    &:hover {
      background-color: #ffffffa8;
    }
    .more-icon {
      height: 32px;
      width: 32px;
    }
  }

  .knowledge-card {
    transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
    border-radius: 16px;
    overflow: hidden;
    border: 1px solid rgba(99, 102, 241, 0.18);
    height: 100%;
    position: relative;
    background-color: #fff;

    &:hover {
      transform: translateY(-6px);
      border-color: rgba(99, 102, 241, 0.4);
      box-shadow: 0 16px 40px rgba(99, 102, 241, 0.18);
    }

    .card-inner-content {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .card-cover-overlay {
      position: relative;
      height: 160px;
      background: linear-gradient(135deg, #38bdf8 0%, #6366f1 55%, #d946ef 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;

      // 底部渐变消失效果
      &::after {
        content: "";
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 70%;
        background: linear-gradient(
          to top,
          rgba(255, 255, 255, 1) 0%,
          rgba(255, 255, 255, 0) 100%
        );
        pointer-events: none;
      }

      .cover-icon {
        height: 84px;
        width: 84px;
        color: rgba(255, 255, 255, 0.9);
        z-index: 1;
      }
    }

    .card-text-content {
      position: relative;
      margin-top: -60px;
      padding: 24px;
      z-index: 2;

      .card-header-actions {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 8px;

        .card-title {
          font-size: 20px;
          font-weight: 700;
          color: #262626;
          transition: color 0.3s;
          line-height: 1.2;
          margin-right: 12px;
          flex-grow: 1;
          &:hover {
            color: brand.$brand;
          }
        }
      }
    }

    .p-descrip {
      font-size: 14px;
      color: #8c8c8c;
      margin-top: 4px;
      margin-bottom: 16px;
      height: 40px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }

    .card-footer-info {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-top: 16px;
      border-top: 1px solid #f0f0f0;

      .file-count {
        color: #8c8c8c;
        font-size: 14px;
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .endpoint-text {
        color: #9ca3af;
        font-size: 12px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        max-width: 55%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
  }

  .empty-state {
    padding: 88px 0;
    .empty-icon {
      height: 128px;
      width: 128px;
    }
    :deep(.ant-empty-description) {
      margin-top: 48px;
      font-size: 16px;
      color: #8c8c8c;
    }
  }
}
</style>
