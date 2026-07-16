<template>
  <a-drawer
    :open="open"
    title="长期记忆"
    placement="right"
    :width="420"
    @close="emit('update:open', false)"
  >
    <template #extra>
      <a-button size="small" :loading="loading" @click="fetchMemories">刷新</a-button>
    </template>

    <a-alert
      type="info"
      show-icon
      class="memory-tip"
      message="AI 会自动记住你透露的稳定信息（城市、职业、偏好等），跨会话生效。对话里说「记住…」可主动添加，说「忘掉…」可删除。"
    />

    <div class="memory-add">
      <a-input
        v-model:value="newContent"
        placeholder="手动补充一条记忆，如：我在杭州做应急管理工作"
        @press-enter="handleAdd"
      />
      <a-button type="primary" :loading="adding" @click="handleAdd">添加</a-button>
    </div>

    <a-spin :spinning="loading">
      <a-empty v-if="!memories.length" description="还没有任何记忆" style="margin-top: 48px" />
      <div v-else class="memory-list">
        <div v-for="m in memories" :key="m.id" class="memory-item">
          <div class="memory-content">
            <a-tag :color="categoryColor(m.category)" class="memory-cat">{{ categoryLabel(m.category) }}</a-tag>
            <span>{{ m.content }}</span>
          </div>
          <div class="memory-meta">
            <span>{{ formatTime(m.updateTime) }}</span>
            <a-popconfirm title="删除这条记忆？" ok-text="删除" cancel-text="取消" @confirm="handleDelete(m)">
              <a-button type="text" size="small" danger>
                <template #icon><DeleteOutlined /></template>
              </a-button>
            </a-popconfirm>
          </div>
        </div>
      </div>
    </a-spin>
  </a-drawer>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { message } from "ant-design-vue";
import { DeleteOutlined } from "@ant-design/icons-vue";
import { memory, type UserMemoryItem } from "@/api/agent";

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: "update:open", val: boolean): void }>();

const loading = ref(false);
const adding = ref(false);
const memories = ref<UserMemoryItem[]>([]);
const newContent = ref("");

const getUserId = () => localStorage.getItem("userId") || "";

const fetchMemories = async () => {
  const userId = getUserId();
  if (!userId) {
    message.warning("未登录，无法使用长期记忆");
    return;
  }
  loading.value = true;
  try {
    const res: any = await memory.list(userId);
    memories.value = res?.data ?? [];
  } catch (e: any) {
    message.error(e?.message || "获取记忆失败");
  } finally {
    loading.value = false;
  }
};

const handleAdd = async () => {
  const content = newContent.value.trim();
  if (!content) return;
  const userId = getUserId();
  if (!userId) {
    message.warning("未登录，无法使用长期记忆");
    return;
  }
  adding.value = true;
  try {
    const res: any = await memory.add(userId, content);
    message.success(res?.msg || "已保存");
    newContent.value = "";
    await fetchMemories();
  } catch (e: any) {
    message.error(e?.message || "保存失败");
  } finally {
    adding.value = false;
  }
};

const handleDelete = async (m: UserMemoryItem) => {
  try {
    await memory.delete(getUserId(), m.id);
    memories.value = memories.value.filter((x) => x.id !== m.id);
    message.success("已删除");
  } catch (e: any) {
    message.error(e?.message || "删除失败");
  }
};

const categoryLabel = (c: string) =>
  ({ profile: "个人", preference: "偏好", project: "项目" } as Record<string, string>)[c] || "其他";

const categoryColor = (c: string) =>
  ({ profile: "blue", preference: "purple", project: "cyan" } as Record<string, string>)[c] || "default";

const formatTime = (t: string) => {
  try {
    const d = new Date(t);
    return `${d.getMonth() + 1}-${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  } catch {
    return t;
  }
};

watch(
  () => props.open,
  (val) => {
    if (val) fetchMemories();
  }
);
</script>

<style scoped>
.memory-tip {
  margin-bottom: 12px;
}

.memory-add {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.memory-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.memory-item {
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 8px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.7);
}

.memory-content {
  font-size: 13px;
  line-height: 1.6;
  color: #333;
}

.memory-cat {
  margin-right: 6px;
}

.memory-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 6px;
  font-size: 12px;
  color: #a0a0a5;
}
</style>
