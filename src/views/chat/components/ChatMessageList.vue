<template>
  <a-layout-content class="chat-messages-layout">
    <div ref="messagesContainer" class="messages-container">
      <a-list :data-source="messages" :bordered="false" class="chat-messages-list">
        <template #renderItem="{ item, index }">
          <ChatMessageItem
            :item="item"
            :index="index"
            :plan-controls-enabled="planControlsEnabled"
            @preview-image="onPreviewImage"
            @reopen-document="onReopenDocument"
            @start-speech="onStartSpeech"
            @interaction-submit="onInteractionSubmit"
            @plan-retry="onPlanRetry"
            @plan-skip="onPlanSkip"
            @plan-rewrite="onPlanRewrite"
            @plan-cancel="onPlanCancel"
          />
        </template>
      </a-list>
    </div>
  </a-layout-content>
</template>

<script setup lang="ts">
import { ref, nextTick, onMounted, watch } from "vue";
import ChatMessageItem from "./ChatMessageItem.vue";
import { defineProps, defineEmits } from "vue";

const props = defineProps<{
  messages: {
    role: 'user' | 'ai';
    time: string;
    content: {
      type:
        | "text"
        | "image"
        | "markdown"
        | "document"
        | "chart"
        | "think"
        | "tool_call"
        | "question"
        | "video"
        | "audio"
        | "embed"
        | "interaction";
      value: string;
      markdown?: string;
      title?: string;
      documentId?: string;
      chartOptions?: any;
      contentKey?: string;
      [key: string]: any;
    }[];
    isAiCompleted: boolean;
  }[];
  planControlsEnabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'preview-image', url: string): void;
  (e: 'reopen-document', content: string): void;
  (e: 'start-speech', content: string): void;
  (
    e: 'interaction-submit',
    payload: { blockId: string; summaryText: string }
  ): void;
  (e: 'plan-retry', payload: { stepId: number }): void;
  (e: 'plan-skip', payload: { stepId: number }): void;
  (
    e: 'plan-rewrite',
    payload: { stepId: number; step: string; dependsOn?: number[] }
  ): void;
  (e: 'plan-cancel', payload: { stepId: number }): void;
}>();

const onPlanRetry = (payload: { stepId: number }) => emit('plan-retry', payload);
const onPlanSkip = (payload: { stepId: number }) => emit('plan-skip', payload);
const onPlanRewrite = (payload: { stepId: number; step: string; dependsOn?: number[] }) =>
  emit('plan-rewrite', payload);
const onPlanCancel = (payload: { stepId: number }) => emit('plan-cancel', payload);

const messagesContainer = ref<HTMLElement | null>(null);

const scrollToBottom = async () => {
  await nextTick();
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
  }
};

watch(() => props.messages, () => {
  scrollToBottom();
}, { deep: true });

onMounted(() => {
  scrollToBottom();
});

const onPreviewImage = (url: string) => {
  emit('preview-image', url);
};

const onReopenDocument = (content: string) => {
  emit('reopen-document', content);
};

const onStartSpeech = (content: string) => {
  emit('start-speech', content);
};

const onInteractionSubmit = (payload: {
  blockId: string;
  summaryText: string;
}) => {
  emit('interaction-submit', payload);
};

defineExpose({
  scrollToBottom
});

</script>

<style scoped>
.chat-messages-layout {
  flex: 1 1 auto;
  min-width: 0;
  max-width: 100%;
  width: 100%;
  padding: 24px;
  background: #fafafa;
  overflow-x: hidden;
  overflow-y: hidden;
  display: flex;
  flex-direction: column;
}

.messages-container {
  height: 100%;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  overflow-x: hidden;
  overflow-y: auto;
}

.chat-messages-list {
  width: 100%;
  min-width: 0;
  max-width: 100%;
}

:deep(.ant-list-item) {
  display: block;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
}

.chat-messages {
  flex-grow: 1;
  padding: 24px;
  overflow-y: auto;
  background: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(10px);
}

.messages-container::-webkit-scrollbar,
.chat-messages::-webkit-scrollbar {
  width: 6px;
}

.messages-container::-webkit-scrollbar-track,
.chat-messages::-webkit-scrollbar-track {
  background: rgba(242, 242, 247, 0.5);
  border-radius: 3px;
}

.messages-container::-webkit-scrollbar-thumb,
.chat-messages::-webkit-scrollbar-thumb {
  background: rgba(209, 209, 214, 0.7);
  border-radius: 3px;
}

.messages-container::-webkit-scrollbar-thumb:hover,
.chat-messages::-webkit-scrollbar-thumb:hover {
  background: rgba(174, 174, 178, 0.7);
}
</style>
