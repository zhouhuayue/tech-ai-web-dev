<template>
  <a-drawer
    :open="open"
    title="历史会话"
    placement="right"
    :width="360"
    @close="onClose"
  >
    <template #extra>
      <a-space>
        <a-tooltip title="刷新">
          <a-button type="text" size="small" :loading="loading" @click="fetchSessions">
            <template #icon><ReloadOutlined /></template>
          </a-button>
        </a-tooltip>
      </a-space>
    </template>

    <a-button block type="dashed" class="new-session-btn" @click="onNewSession">
      <template #icon><PlusOutlined /></template>
      新建会话
    </a-button>

    <a-spin :spinning="loading">
      <a-empty
        v-if="!loading && sessions.length === 0"
        description="暂无历史会话"
        style="margin-top: 48px"
      />

      <div v-else class="session-list">
        <div
          v-for="s in sessions"
          :key="s.chatId"
          class="session-item"
          :class="{ active: s.chatId === currentChatId }"
          @click="onSelect(s)"
        >
          <div class="session-main">
            <div class="session-title">{{ sessionTitle(s) }}</div>
            <div class="session-time">{{ relativeTime(s.lastActiveTime) }}</div>
          </div>
          <a-tooltip title="删除会话">
            <a-button
              type="text"
              size="small"
              class="session-del"
              @click.stop="onDelete(s)"
            >
              <template #icon><DeleteOutlined /></template>
            </a-button>
          </a-tooltip>
        </div>
      </div>
    </a-spin>
  </a-drawer>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { Modal, message } from "ant-design-vue";
import {
  ReloadOutlined,
  PlusOutlined,
  DeleteOutlined,
} from "@ant-design/icons-vue";
import agent from "@/api/agent";

interface SessionSummary {
  chatId: string;
  projectId?: string;
  title?: string;
  lastActiveTime?: string;
  createTime?: string;
}

const props = defineProps<{
  open: boolean;
  currentAgent?: any;
  currentChatId?: string;
}>();

const emit = defineEmits<{
  (e: "update:open", v: boolean): void;
  (e: "select", chatId: string): void;
  (e: "new-session"): void;
  (e: "deleted", chatId: string): void;
}>();

const loading = ref(false);
const sessions = ref<SessionSummary[]>([]);

const onClose = () => emit("update:open", false);

const sessionTitle = (s: SessionSummary): string => {
  const t = (s.title || "").trim();
  return t || "未命名会话";
};

const relativeTime = (raw?: string): string => {
  if (!raw) return "";
  const d = new Date(raw);
  const ts = d.getTime();
  if (Number.isNaN(ts)) return "";
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "刚刚";
  if (min < 60) return `${min} 分钟前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} 小时前`;
  const day = Math.floor(hour / 24);
  if (day < 7) return `${day} 天前`;
  return d.toLocaleDateString("zh-CN");
};

const fetchSessions = async () => {
  const userId = localStorage.getItem("userId");
  if (!userId) {
    sessions.value = [];
    return;
  }
  loading.value = true;
  try {
    const res: any = await agent.chat.getUserSessions(userId);
    const all: SessionSummary[] = res?.data || [];
    const pid = props.currentAgent?.projectId;
    // 仅展示当前 Agent 的会话；无 projectId 时展示全部作为兜底
    sessions.value = pid ? all.filter((s) => s.projectId === pid) : all;
  } catch (e) {
    message.error("获取历史会话失败");
    sessions.value = [];
  } finally {
    loading.value = false;
  }
};

const onSelect = (s: SessionSummary) => {
  if (!s.chatId || s.chatId === props.currentChatId) {
    emit("update:open", false);
    return;
  }
  emit("select", s.chatId);
  emit("update:open", false);
};

const onNewSession = () => {
  emit("new-session");
  emit("update:open", false);
};

const onDelete = (s: SessionSummary) => {
  Modal.confirm({
    title: "删除会话",
    content: "删除后不可恢复，确定删除该会话吗？",
    okText: "删除",
    okType: "danger",
    cancelText: "取消",
    onOk: async () => {
      try {
        await agent.chat.deleteSession(s.chatId);
        sessions.value = sessions.value.filter((x) => x.chatId !== s.chatId);
        emit("deleted", s.chatId);
        message.success("已删除");
      } catch (e) {
        message.error("删除失败");
      }
    },
  });
};

// 打开时刷新，保证列表最新
watch(
  () => props.open,
  (v) => {
    if (v) fetchSessions();
  }
);
</script>

<style scoped lang="scss">
.new-session-btn {
  margin-bottom: 16px;
}

.session-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.session-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  cursor: pointer;
  border: 1px solid transparent;
  background: rgba(0, 0, 0, 0.02);
  transition: all 0.2s;

  &:hover {
    background: rgba(99, 102, 241, 0.06);
    border-color: rgba(99, 102, 241, 0.18);

    .session-del {
      opacity: 1;
    }
  }

  &.active {
    background: rgba(99, 102, 241, 0.1);
    border-color: rgba(99, 102, 241, 0.35);
  }
}

.session-main {
  min-width: 0;
  flex: 1;
}

.session-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-time {
  margin-top: 2px;
  font-size: 12px;
  color: #9ca3af;
}

.session-del {
  opacity: 0;
  color: #9ca3af;
  transition: all 0.2s;

  &:hover {
    color: #ff4d4f;
  }
}
</style>
