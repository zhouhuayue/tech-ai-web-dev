<template>
  <a-layout class="knowledge-container">
    <ManageHeader title="应用管理" :subtitle="`共 ${projectList.length} 个应用`">
      <template #actions>
        <a-button type="primary" @click="showAddModal" class="add-button">
          <template #icon>
            <PlusOutlined />
          </template>
          新建应用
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
          v-for="item in projectList"
          :key="item.knowledgeBaseId"
        >
          <a-card hoverable class="knowledge-card">
            <div class="card-inner-content">
              <div
                class="card-cover-overlay"
                @click.prevent="handleCardClick(item)"
              >
                <img
                  src="/static/projectM/UI.png"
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
                  >
                    {{ item.name }}
                  </a>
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
                        <a-menu-item key="export" @click="OutputModle(item)">
                          <UploadOutlined /> 导出
                        </a-menu-item>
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
                <!-- <p class="p-user">作者:{{ item.username }}</p> -->
                <p class="p-descrip">{{ item.description }}</p>
              </div>
            </div>
          </a-card>
        </a-col>
      </a-row>

      <a-empty
        v-if="projectList.length === 0"
        :description="tipsMenu"
        class="empty-state"
      >
        <template #image>
          <img src="/static/empty.png" alt="empty" class="empty-icon" />
        </template>
      </a-empty>
    </a-layout-content>

    <!-- 新增/编辑应用弹窗 -->
    <project-edit
      :visible="modalVisible"
      :is-edit="isEdit"
      :current-item="currentItem"
      @success="handleEditSuccess"
      @update:visible="(val) => (modalVisible = val)"
    />
  </a-layout>
</template>

<script setup lang="ts">
// 脚本部分保持不变，此处省略
import agent from "@/api/agent";
import { ref, reactive } from "vue";
import { useRouter } from "vue-router";
import { message, Modal } from "ant-design-vue";
import {
  ProfileOutlined,
  PlusOutlined,
  UploadOutlined,
  DeleteOutlined,
  EditOutlined,
} from "@ant-design/icons-vue";
import projectEdit from "./popup/project-edit.vue";
import ManageHeader from "@/components/ManageHeader.vue";
const router = useRouter();
import { onMounted } from "vue";
const modalVisible = ref(false);
const isEdit = ref(false);
const currentItem = ref<any>(null);
const tipsMenu = ref("加载中...");

const formState = reactive({
  name: "",
  description: "",
});

const projectList = ref<any[]>([]);

const showAddModal = () => {
  isEdit.value = false;
  formState.name = "";
  modalVisible.value = true;
};

const showEditModal = (item: any) => {
  isEdit.value = true;
  currentItem.value = item;
  formState.name = item.name;
  modalVisible.value = true;
};

const goBack = () => {
  router.push("/home");
};

const OutputModle = async (item: any) => {
  if (!item || !item.projectId) {
    message.error("无法获取应用ID，请刷新页面后重试。");
    return;
  }

  const hide = message.loading("正在获取导出数据...", 0);
  try {
    const response = await agent.project.export(item.projectId);
    if (response && response.ProjectInfo && response.WorkFlow) {
      const dataToExport = response;
      const jsonString = JSON.stringify(dataToExport, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${item.name || "workflow_export"}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      message.success("应用数据导出成功，文件已下载！", 3);
    } else {
      message.warn("导出数据格式不正确，请联系管理员。", 5);
      console.error("导出接口返回的JSON结构不符合预期:", response);
    }
  } catch (error) {
    console.error("导出应用失败:", error);
    message.error("导出应用失败，请稍后重试或联系管理员。", 5);
  } finally {
    hide();
  }
};

const handleEditSuccess = async () => {
  try {
    const response = await agent.project.list();
    projectList.value = response.data;
  } catch (error) {
    console.error("获取应用列表失败:", error);
    message.error("获取应用列表失败，请稍后重试");
  }
};

const handleDelete = (item: any) => {
  Modal.confirm({
    title: "确认删除",
    content: `确定要删除应用"${item.name}"吗？此操作将删除该应用下的工作流。`,
    okText: "确定",
    cancelText: "取消",
    onOk: async () => {
      try {
        await agent.project.delete(item.projectId);
        const index = projectList.value.findIndex(
          (k) => k.projectId === item.projectId
        );
        if (index !== -1) {
          projectList.value.splice(index, 1);
          message.success("删除成功");
        }
      } catch (error) {
        console.error("删除应用失败:", error);
        message.error("删除应用失败，请稍后重试");
      }
    },
  });
};

const handleCardClick = (item: any) => {
  router.push({
    name: "workflow",
    params: { projectId: item.projectId , projectName: item.name },
  });
};

onMounted(async () => {
  try {
    const response = await agent.project.list();
    projectList.value = response.data;
    tipsMenu.value = "暂无数据";
  } catch (error) {
    console.error("获取应用列表失败:", error);
    message.error("获取应用列表失败，请稍后重试");
  }
});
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
        height: 74px;
        width: 74px;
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

    .p-user {
      font-size: 13px !important;
      color: #b3b3b3;
      margin: 4px 0;
    }

    .p-descrip {
      font-size: 14px;
      color: #8c8c8c;
      margin-top: 20px;
      margin-bottom: 20px;
      height: 40px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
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
