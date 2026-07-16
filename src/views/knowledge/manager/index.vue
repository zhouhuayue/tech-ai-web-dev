<template>
  <a-layout class="knowledge-container">
    <ManageHeader title="知识库管理" :subtitle="`共 ${knowledgeList.length} 个知识库`">
      <template #actions>
        <a-select
          v-model:value="filterType"
          style="width: 130px"
          placeholder="分类筛选"
          @change="handleFilter"
          class="custom-select"
        >
          <a-select-option value="">全部</a-select-option>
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
          新建知识库
        </a-button>
      </template>
    </ManageHeader>

    <a-layout-content class="knowledge-content">
      <a-row :gutter="[24, 24]">
        <a-col
          :xs="24"
          :sm="12"
          :md="8"
          :lg="6"
          v-for="item in filteredKnowledgeList"
          :key="item.knowledgeBaseId"
        >
          <a-card hoverable class="knowledge-card">
            <div class="card-inner-content">
              <div
                class="card-cover-overlay"
                @click.prevent="handleCardClick(item)"
              >
                <img
                  src="/static/knowledge/UI.png"
                  alt="more"
                  class="cover-icon"
                />
              </div>
              <div class="card-text-content">
                <div class="card-header-actions">
                  <a
                    type="link"
                    @click.prevent="handleCardClick(item)"
                    class="card-title"
                    >{{ item.name }}</a
                  >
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
                        <a-menu-item key="delete" @click="handleDelete(item)">
                          <DeleteOutlined /> 删除
                        </a-menu-item>
                      </a-menu>
                    </template>
                  </a-dropdown>
                </div>
                <p class="p-descrip">{{ item.description }}</p>
                <div class="card-footer-info">
                  <a-tag :color="getTypeColor(getTypeLabel(item.type))">{{
                    getTypeLabel(item.type)
                  }}</a-tag>
                  <span class="file-count">
                    <FileOutlined />
                    {{ item.documentCount }} 个文件
                  </span>
                </div>
              </div>
            </div>
          </a-card>
        </a-col>
      </a-row>

      <a-empty
        v-if="filteredKnowledgeList.length === 0"
        :description="tipsMenu"
        class="empty-state"
      >
        <template #image>
          <img src="/static/empty.png" alt="more" class="empty-icon" />
        </template>
      </a-empty>
    </a-layout-content>

    <knowledge-edit
      :visible="modalVisible"
      :is-edit="isEdit"
      :current-item="currentItem"
      @success="handleEditSuccess"
      @update:visible="(val) => (modalVisible = val)"
    />
  </a-layout>
</template>

<script setup lang="ts">
import api from "@/api/api";
import { ref, reactive, computed } from "vue";
import { message, Modal } from "ant-design-vue";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  DatabaseOutlined,
  FileOutlined,
  MoreOutlined, // 新增 MoreOutlined
} from "@ant-design/icons-vue";
import KnowledgeEdit from "./popup/knowledge-edit.vue";
import ManageHeader from "@/components/ManageHeader.vue";
import { useRouter } from "vue-router";
import { onMounted } from "vue";
import { useKnowledgeStore } from "@/stores/knowledgeStore";

const knowledgeStore = useKnowledgeStore();
const router = useRouter();
const modalVisible = ref(false);
const isEdit = ref(false);
const currentItem = ref<any>(null);
const searchText = ref("");
const filterType = ref("");
const tipsMenu = ref("加载中...");

const types = [
  { value: 1, label: "通用型" },
  { value: 2, label: "web站点" },
];

const formState = reactive({
  name: "",
  modelType: "",
  description: "",
  type: "",
  url: "",
  scope: "",
});

const knowledgeList = ref<any[]>([]);

const filteredKnowledgeList = computed(() => {
  return knowledgeList.value.filter((item) => {
    const matchSearch =
      !searchText.value ||
      item.name.toLowerCase().includes(searchText.value.toLowerCase());
    const matchType = !filterType.value || item.type === filterType.value;
    return matchSearch && matchType;
  });
});

const getTypeColor = (type: string) => {
  const colors: Record<string, string> = {
    通用型: "blue",
    web站点: "purple",
  };
  return colors[type] || "default";
};

const goBack = () => {
  router.push("/home");
};

const getTypeLabel = (value: number) => {
  const type = types.find((item) => item.value === value);
  return type ? type.label : "未知分类";
};

const handleSearch = (value: string) => {
  searchText.value = value;
};

const handleFilter = (value: string) => {
  filterType.value = value;
};

const showAddModal = () => {
  isEdit.value = false;
  formState.name = "";
  formState.type = "";
  modalVisible.value = true;
};

const showEditModal = (item: any) => {
  isEdit.value = true;
  currentItem.value = item;
  formState.name = item.name;
  formState.type = item.type || "";
  modalVisible.value = true;
};

const handleEditSuccess = async () => {
  try {
    const response = await api.getKnowledgeBaseDocumentList();
    knowledgeList.value = response.data;
  } catch (error) {
    console.error("获取知识库列表失败:", error);
    message.error("获取知识库列表失败，请稍后重试");
  }
};

const handleDelete = (item: any) => {
  Modal.confirm({
    title: "确认删除",
    content: `确定要删除知识库"${item.name}"吗？此操作将删除该知识库下的所有文件。`,
    okText: "确定",
    cancelText: "取消",
    onOk: async () => {
      try {
        await api.deleteKnowledgeBase(item.knowledgeBaseId);
        const index = knowledgeList.value.findIndex(
          (k) => k.knowledgeBaseId === item.knowledgeBaseId
        );
        if (index !== -1) {
          knowledgeList.value.splice(index, 1);
          message.success("删除成功");
        }
      } catch (error) {
        console.error("删除知识库失败:", error);
        message.error("删除知识库失败，请稍后重试");
      }
    },
  });
};

const handleCardClick = (item: any) => {
  router.push({
    name: "knowledge-detail",
    params: { name: item.name, knowledgeBaseId: item.knowledgeBaseId },
  });
  const knowledgeObject = {
    name: item.name,
    knowledgeBaseId: item.knowledgeBaseId,
  };
  knowledgeStore.setKnowledgeBase(knowledgeObject);
};

onMounted(async () => {
  try {
    const response = await api.getKnowledgeBaseDocumentList();
    knowledgeList.value = response.data;
    tipsMenu.value = "暂无数据";
  } catch (error) {
    console.error("获取知识库列表失败:", error);
    message.error("获取知识库列表失败，请稍后重试");
  }
});
</script>

<style scoped lang="scss">
@use "@/styles/brand.scss" as brand;

.knowledge-container {
  min-height: 100vh;
  // 统一品牌浅色网格背景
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

  .knowledge-content {
    padding: 32px 32px;
  }
  :deep(.ant-card-body) {
    padding: 0;
  }
  :deep(.more-actions-btn) {
    padding: 0;
    border-radius: 8px; // 按钮圆角
    right: 0;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    &:hover {
      background-color: #ffffffa8;
      //border: 1px solid #cfcdcda2;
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
        height: 64px;
        width: 64px;
        color: rgba(255, 255, 255, 0.9);
        z-index: 1; // 确保图标在渐变之上
      }
    }

    .card-text-content {
      position: relative; // 确保文字内容在图片渐变之上
      margin-top: -60px; // 让文字内容向上覆盖图片一部分
      padding: 24px;
      //background-color: #fff; // 确保文字内容有白色背景，避免与图片混淆
      border-bottom-left-radius: 16px;
      border-bottom-right-radius: 16px;
      z-index: 2; // 确保文字内容在卡片层级更高

      .card-header-actions {
        display: flex;
        justify-content: space-between;
        align-items: flex-start; // 对齐标题和更多按钮
        margin-bottom: 8px;

        .card-title {
          font-size: 20px; // 标题更大
          font-weight: 700; // 更粗的标题
          color: #262626;
          transition: color 0.3s;
          line-height: 1.2; // 调整行高
          margin-right: 12px; // 标题和操作按钮的间距
          flex-grow: 1; // 标题可以占据更多空间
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
      margin-bottom: 16px; // 增加描述和标签的间距
      height: 40px; // 固定描述高度，避免布局跳动
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2; // 最多显示两行
      -webkit-box-orient: vertical;
    }

    .card-footer-info {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 16px; // 与上方内容的间距
      border-top: 1px solid #f0f0f0; // 增加分隔线

      .file-count {
        color: #8c8c8c;
        font-size: 14px;
        display: flex;
        align-items: center;
        gap: 6px;
      }
    }
  }

  .empty-state {
    padding: 88px 0; // 调整空状态的内边距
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
