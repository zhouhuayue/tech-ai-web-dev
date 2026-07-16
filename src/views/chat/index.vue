<template>
  <div class="chat-container">
    <a-layout class="chat-shell" has-sider>
      <a-layout-sider
        :width="280"
        :collapsed-width="64"
        v-model:collapsed="isSidebarCollapsed"
        :trigger="null"
        class="chat-sidebar"
      >
        <div class="sidebar-header">
          <div class="header-logo-wrapper" v-if="!isSidebarCollapsed">
            <img
              
              src="/static/chat/chatUI.png"
              alt="Logo"
              class="sidebar-logo"
            />
            <h2 v-if="!isSidebarCollapsed">AI列表</h2>
          </div>
          <a-button
            v-if="!isSidebarCollapsed"
            type="text"
            class="toggle-button-right"
            @click="isSidebarCollapsed = true"
          >
            <MenuFoldOutlined />
          </a-button>
          <a-button
            v-if="isSidebarCollapsed"
            type="text"
            class="toggle-button"
            @click="isSidebarCollapsed = false"
          >
            <MenuUnfoldOutlined />
          </a-button>
        </div>
        <div class="sidebar-content">
          <AgentList
            v-if="!isSidebarCollapsed"
            :current-agent="currentAgent"
            :agents="agents"
            :is-collapsed="isSidebarCollapsed"
            @select="handleAgentSelected"
            @triple-click-navigate="handleTripleClickNavigate"
          />
        </div>
        <div class="sidebar-footer">
          <a-button type="text" class="home-button" @click="goToHome">
            <template #icon>
              <HomeOutlined />
            </template>
            <span v-if="!isSidebarCollapsed">返回主页</span>
          </a-button>
        </div>
      </a-layout-sider>

      <a-layout-content class="chat-main-container">
        <ChatMain
          :current-agent="currentAgent"
          @document-ready="handleDocumentReady"
          @reopen-document="handleReopenDocument"
        />

        <DocumentPanel
          v-if="showDocumentPanel"
          :visible="showDocumentPanel"
          :document="documentData"
          @close="closeDocumentPanel"
          :style="{ maxWidth: '50vw', minWidth: '40vw' }"
        />
      </a-layout-content>
    </a-layout>
  </div>
</template>

<script setup lang="ts">
import agent from "@/api/agent";
import { ref, onMounted } from "vue";
import ChatMain from "./components/main.vue";
//import ChatMain from "./components/main123.vue";
import DocumentPanel from "./components/DocumentPanel.vue";
import AgentList from "./components/agent-list.vue";
import { message } from "ant-design-vue";
import { useRouter } from "vue-router";
import {
  HomeOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from "@ant-design/icons-vue";

const router = useRouter();

const currentAgent = ref<any>(null);
const agents = ref<any[]>([]);

const isSidebarCollapsed = ref(false);
const showDocumentPanel = ref(false);
const documentData = ref<any>(null);

const SELECTED_AGENT_KEY = "chat:selectedAgentId";

// 取 Agent 的稳定标识，兼容不同字段命名
const getAgentId = (agent: any): string =>
  String(agent?.projectId ?? agent?.id ?? agent?.agentId ?? agent?.name ?? "");

const handleAgentSelected = (agent: any) => {
  currentAgent.value = agent;
  const id = getAgentId(agent);
  if (id) {
    try {
      localStorage.setItem(SELECTED_AGENT_KEY, id);
    } catch (e) {
      // 忽略隐私模式等存储失败
    }
  }
};

// 处理来自 AgentList 的三次点击跳转请求
const handleTripleClickNavigate = (agent: any) => {
  router.push({
    name: "workflow",
    params: { projectId: agent.projectId, projectName: agent.name },
  });
};

const goToHome = () => {
  router.push("/home");
};

//处理来自 ChatMain 的文档就绪事件
const handleDocumentReady = (doc: any) => {
  //console.log("第一次打开文档:", doc);
  documentData.value = doc;
  showDocumentPanel.value = true;
  isSidebarCollapsed.value = true;
};

// 关闭文档面板并恢复左侧栏
const closeDocumentPanel = () => {
  showDocumentPanel.value = false;
  isSidebarCollapsed.value = false;
};

// 处理来自 ChatMain 的重新打开文档请求
const handleReopenDocument = (doc: any) => {
  console.log("重新打开文档index:", doc);
  documentData.value = doc;
  showDocumentPanel.value = true;
  isSidebarCollapsed.value = true;
};

onMounted(async () => {
  try {
    const response = await agent.project.list();
    agents.value = response.data;
    if (agents.value.length > 0) {
      // 优先恢复上次选择的 Agent，刷新后仍停留在原对话
      let savedId = "";
      try {
        savedId = localStorage.getItem(SELECTED_AGENT_KEY) || "";
      } catch (e) {
        savedId = "";
      }
      const restored = savedId
        ? agents.value.find((a) => getAgentId(a) === savedId)
        : null;
      currentAgent.value = restored || agents.value[0];
    }
  } catch (error) {
    console.error("获取应用列表失败:", error);
    message.error("获取应用列表失败，请稍后重试");
  }
});
</script>

<style scoped lang="scss">
@use "@/styles/brand.scss" as brand;

//整个页面容器
.chat-container {
  //display: flex;
  height: 100vh;
  width: 100%;
  max-width: 100vw;
  background: brand.$page-bg;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display",
    "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
  color: brand.$ink;
  overflow: hidden;
  padding: 0.85rem;
  box-sizing: border-box;
}

.chat-shell {
  height: 100%;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: flex;
  overflow: hidden;
  background: transparent;

  // 强制侧栏固定宽，覆盖 ant-design 内部可能被内容撑开的行为
  :deep(.ant-layout-sider.chat-sidebar) {
    flex: 0 0 280px !important;
    width: 280px !important;
    max-width: 280px !important;
    min-width: 64px !important;
  }

  :deep(.ant-layout-sider.chat-sidebar.ant-layout-sider-collapsed) {
    flex: 0 0 64px !important;
    width: 64px !important;
    max-width: 64px !important;
  }

  :deep(.ant-layout-content.chat-main-container) {
    flex: 1 1 auto !important;
    min-width: 0 !important;
    max-width: 100% !important;
    overflow: hidden !important;
  }
}

//左栏：固定像素宽，避免父级被撑宽后 18% 跟着变宽
.chat-sidebar {
  flex: 0 0 auto !important;
  max-width: 280px;
  min-width: 64px;
  height: 100%;
  background: brand.$glass-bg;
  backdrop-filter: blur(20px);
  border-radius: 20px;
  //display: flex;
  flex-direction: column;
  margin-right: 0.85rem;
  box-shadow: brand.$glass-shadow;
  overflow: hidden;
  border: 1px solid brand.$glass-border;
  position: relative;
}

.sidebar-header {
  height: calc(8vh);
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(244, 246, 255, 0.85));

  .header-logo-wrapper {
    display: flex;
    align-items: center;
    margin: auto;
    gap: 0.85rem;
    .sidebar-logo {
      height: calc(8vh - 0.85rem * 2);
      width: calc(8vh - 0.85rem * 2);
      border-radius: 0.85rem;
    }
  }
  .toggle-button {
    // 用于展开侧边栏
    height: calc(8vh - 0.85rem * 2);
    width: calc(8vh - 0.85rem * 2);
    margin: auto;
    z-index: 10;
  }

  .toggle-button-right {
    // 用于收起侧边栏
    height: calc(8vh - 0.85rem * 2);
    width: calc(8vh - 0.85rem * 2);
    margin: auto 0 auto auto;
    z-index: 10;
  }
}

.sidebar-header h2 {
  font-size: 1.35rem;
  font-weight: 700;
  margin: 0;
  letter-spacing: -0.01em;
  @include brand.grad-text;
}

.sidebar-content {
  //flex-grow: 1;
  //min-height: 0;
  height: calc(80vh);
  overflow-y: auto;
  overflow-x: hidden; 
}

.sidebar-footer {
  padding: 1rem;
  height: calc(12vh - 1.7rem);
  border-top: 1px solid rgba(242, 242, 247, 0.8);
  background: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(10px);
}

.home-button {
  width: 100%;
  height: calc(12vh - 3.7rem);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  font-weight: 600;
  color: brand.$brand;
  transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(5px);
  border: 1px solid rgba(99, 102, 241, 0.18);

  &:hover {
    background: rgba(99, 102, 241, 0.1);
    color: brand.$brand-deep;
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(99, 102, 241, 0.2);
    border-color: rgba(99, 102, 241, 0.35);
  }

  &:active {
    transform: translateY(0);
    box-shadow: 0 2px 6px rgba(99, 102, 241, 0.12);
  }
}

/* 滚动条美化 */
.sidebar-content::-webkit-scrollbar {
  width: 6px;
}

.sidebar-content::-webkit-scrollbar-track {
  background: rgba(242, 242, 247, 0.5);
  border-radius: 3px;
}

.sidebar-content::-webkit-scrollbar-thumb {
  background: rgba(209, 209, 214, 0.7);
  border-radius: 3px;
}

.sidebar-content::-webkit-scrollbar-thumb:hover {
  background: rgba(174, 174, 178, 0.7);
}

/* 响应式设计 */
@media (max-width: 768px) {
  .chat-container {
    flex-direction: column;
    padding: 8px;
  }

  .chat-shell {
    flex-direction: column;
  }

  .chat-sidebar {
    width: 100% !important;
    max-width: 100%;
    min-width: 0;
    margin-right: 0;
    margin-bottom: 12px;
    height: auto;
    max-height: 40vh;
    display: flex;
    overflow: hidden;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .sidebar-footer {
    padding: 0.75rem;
  }

  .home-button {
    height: 44px;
    font-size: 0.9rem;
  }
}

//主要聊天内容-main：剩余宽度由右侧吃掉，溢出不反向撑开侧栏
.chat-main-container {
  display: flex;
  position: relative;
  transition: all 0.3s ease;
  flex: 1 1 auto;
  min-width: 0;
  max-width: 100%;
  background: brand.$glass-bg;
  backdrop-filter: blur(20px);
  border-radius: 20px;
  overflow: hidden;
  box-shadow: brand.$glass-shadow;
  border: 1px solid brand.$glass-border;
}
</style>
