<template>
  <a-layout-header class="chat-header">
    <a-row justify="space-between" align="middle">
      <a-col>
        <a-space>
          <RobotOutlined class="header-icon" />
          <span class="header-title">{{ currentAgent?.name || "AI助手" }}</span>
          <a-popover placement="bottomLeft" trigger="hover">
            <template #content>
              <div class="health-popover">
                <div class="health-row">
                  <span>工具网关</span>
                  <a-tag :color="health?.gatewayAlive ? 'success' : 'error'">
                    {{ health?.gatewayAlive ? "在线" : "离线" }}
                  </a-tag>
                </div>
                <div class="health-row">
                  <span>知识库服务</span>
                  <a-tag :color="health?.knowledgeAlive ? 'success' : 'error'">
                    {{ health?.knowledgeAlive ? "在线" : "离线" }}
                  </a-tag>
                </div>
                <div class="health-row">
                  <span>MCP 后端</span>
                  <span>{{ health?.mcpAlive ?? 0 }}/{{ health?.mcpTotal ?? 0 }} 在线，工具 {{ health?.toolTotal ?? 0 }} 个</span>
                </div>
                <div v-for="m in health?.mcps ?? []" :key="m.mcpId" class="health-row health-row-sub">
                  <span>{{ m.name }}</span>
                  <a-tag :color="m.alive ? 'success' : 'default'">
                    {{ m.alive ? `在线 · ${m.toolCount} 工具` : "离线" }}
                  </a-tag>
                </div>
                <a-button size="small" type="link" :loading="loading" @click="refresh" style="padding: 0">
                  重新检测
                </a-button>
              </div>
            </template>
            <span class="health-badge" :class="`health-${health?.status ?? 'unknown'}`">
              <span class="health-dot"></span>
              {{ statusText }}
            </span>
          </a-popover>
        </a-space>
      </a-col>
      <a-col style="position: absolute; right: 24px;">
        <a-space>
          <a-tooltip title="历史会话">
            <a-button type="text" @click="historyDrawerOpen = true" class="header-btn">
              <template #icon>
                <HistoryOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="长期记忆">
            <a-button type="text" @click="memoryDrawerOpen = true" class="header-btn">
              <template #icon>
                <BulbOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-dropdown :trigger="['click']">
            <a-tooltip title="导出对话">
              <a-button type="text" class="header-btn">
                <template #icon>
                  <DownloadOutlined />
                </template>
              </a-button>
            </a-tooltip>
            <template #overlay>
              <a-menu @click="onExportMenu">
                <a-menu-item key="markdown">
                  <FileMarkdownOutlined /> 导出 Markdown
                </a-menu-item>
                <a-menu-item key="text">
                  <FileTextOutlined /> 导出纯文本
                </a-menu-item>
                <a-menu-divider />
                <a-menu-item key="copy">
                  <CopyOutlined /> 复制到剪贴板
                </a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>
          <a-tooltip v-if="knowledgeProposalReviewConfigured" title="审核知识更新提议">
            <a-button type="text" @click="proposalDrawerOpen = true" class="header-btn">
              <template #icon>
                <FileTextOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="清空对话">
            <a-button type="text" @click="onClear" class="header-btn danger">
              <template #icon>
                <DeleteOutlined />
              </template>
            </a-button>
          </a-tooltip>
        </a-space>
      </a-col>
    </a-row>
    <KnowledgeProposalReviewDrawer v-model:open="proposalDrawerOpen" />
    <UserMemoryDrawer v-model:open="memoryDrawerOpen" />
    <ChatHistoryDrawer
      v-model:open="historyDrawerOpen"
      :current-agent="currentAgent"
      :current-chat-id="currentChatId"
      @select="(id) => emit('switch-session', id)"
      @new-session="() => emit('new-session')"
      @deleted="(id) => emit('session-deleted', id)"
    />
  </a-layout-header>
</template>

<script setup lang="ts">
import { ref } from "vue";
import {
  RobotOutlined,
  DeleteOutlined,
  FileTextOutlined,
  HistoryOutlined,
  DownloadOutlined,
  FileMarkdownOutlined,
  CopyOutlined,
  BulbOutlined,
} from "@ant-design/icons-vue";
import KnowledgeProposalReviewDrawer from "./KnowledgeProposalReviewDrawer.vue";
import ChatHistoryDrawer from "./ChatHistoryDrawer.vue";
import UserMemoryDrawer from "./UserMemoryDrawer.vue";
import { isKnowledgeProposalReviewConfigured } from "@/api/knowledgeProposal";
import { useSystemHealth } from "@/composables/useSystemHealth";

const proposalDrawerOpen = ref(false);
const historyDrawerOpen = ref(false);
const memoryDrawerOpen = ref(false);
const knowledgeProposalReviewConfigured = isKnowledgeProposalReviewConfigured();
const { health, loading, refresh, statusText } = useSystemHealth();

defineProps<{
  currentAgent?: any;
  currentChatId?: string;
}>();

const emit = defineEmits<{
  (e: "clear"): void;
  (e: "switch-session", chatId: string): void;
  (e: "new-session"): void;
  (e: "session-deleted", chatId: string): void;
  (e: "export", format: "markdown" | "text" | "copy"): void;
}>();

const onClear = () => {
  emit("clear");
};

const onExportMenu = ({ key }: { key: string }) => {
  emit("export", key as "markdown" | "text" | "copy");
};
</script>

<style scoped>
.chat-header {
  padding: 0 24px;
  height: 72px;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(15px);
  border-bottom: 1px solid rgba(242, 242, 247, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
}

.header-icon {
  font-size: 20px;
  color: #6366f1;
}

.header-title {
  font-size: 18px;
  font-weight: 700;
  background: linear-gradient(120deg, #4f46e5, #38bdf8);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.header-btn {
  color: #8a8a8e;
  transition: all 0.2s;
}

.header-btn:hover {
  color: #6366f1;
  background: rgba(99, 102, 241, 0.06);
}

.header-btn.danger:hover {
  color: #ff4d4f;
  background: rgba(255, 77, 79, 0.05);
}

.health-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  padding: 2px 10px;
  border-radius: 10px;
  cursor: default;
  color: #8a8a8e;
  background: rgba(138, 138, 142, 0.08);
}

.health-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #bfbfbf;
}

.health-healthy .health-dot {
  background: #52c41a;
  box-shadow: 0 0 4px rgba(82, 196, 26, 0.6);
}

.health-degraded {
  color: #d48806;
  background: rgba(250, 173, 20, 0.1);
}

.health-degraded .health-dot {
  background: #faad14;
  box-shadow: 0 0 4px rgba(250, 173, 20, 0.6);
}

.health-down {
  color: #cf1322;
  background: rgba(255, 77, 79, 0.08);
}

.health-down .health-dot {
  background: #ff4d4f;
  box-shadow: 0 0 4px rgba(255, 77, 79, 0.6);
}

.health-popover {
  min-width: 260px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.health-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}

.health-row-sub {
  padding-left: 12px;
  color: #8a8a8e;
  font-size: 12px;
}
</style>
