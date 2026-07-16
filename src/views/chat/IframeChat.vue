<template>
  <div class="iframe-chat-container">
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
        :style="{ maxWidth: '50%', minWidth: '40%' }"
      />
    </a-layout-content>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRoute } from "vue-router";
import ChatMain from "./components/main.vue"; // 引入你原始的 main.vue
import DocumentPanel from "./components/DocumentPanel.vue"; // 引入 DocumentPanel

const route = useRoute();

const currentAgent = ref<any>(null);
const showDocumentPanel = ref(false);
const documentData = ref<any>(null);

// *** 关键逻辑：从 URL 参数获取 Agent 信息 ***
onMounted(() => {
  const projectId = route.query.projectId as string;
  // 允许外部传入 agentName 作为显示在 ChatHeader 的名称
  const agentName = (route.query.agentName as string) || "AI 助手"; 
    
  if (projectId) {
    currentAgent.value = {
      projectId: projectId,
      name: agentName,
      // 保持与 ChatMain/ChatHeader 兼容所需的其他属性
    };
  } else {
    console.error("Iframe 模式下未提供 projectId 参数。");
    // 可选择性地给一个默认的错误提示
  }
});

// 处理 ChatMain 的文档事件 (与原 index.vue 逻辑保持一致，但移除侧边栏相关操作)
const handleDocumentReady = (doc: any) => {
  documentData.value = doc;
  showDocumentPanel.value = true;
  // 移除原 index.vue 中与 isSidebarCollapsed 相关的逻辑
};

const closeDocumentPanel = () => {
  showDocumentPanel.value = false;
  // 移除原 index.vue 中与 isSidebarCollapsed 相关的逻辑
};

const handleReopenDocument = (doc: any) => {
  documentData.value = doc;
  showDocumentPanel.value = true;
  // 移除原 index.vue 中与 isSidebarCollapsed 相关的逻辑
};
</script>

<style scoped>
.iframe-chat-container {
  display: flex;
  height: 100vh; /* 占满整个 iframe */
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8f0 100%);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
  color: #1d1d1f;
  overflow: hidden;
  padding: 12px;
  box-sizing: border-box;
}

.chat-main-container {
  display: flex;
  position: relative;
  transition: all 0.3s ease;
  flex: 1; /* 占据整个 iframe-chat-container */
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(20px);
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.05), 0 1px 3px rgba(0, 0, 0, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.6);
}
/* 确保 ChatMain 占满容器 */
.chat-main {
    flex-grow: 1;
}

/* 移除所有 .chat-sidebar 相关的样式 */
</style>