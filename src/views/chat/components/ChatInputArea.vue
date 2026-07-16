<template>
  <a-layout-footer class="chat-input">
    <div class="mode-bar">
      <a-radio-group
        :value="taskEngineMode ? 'engine' : 'chat'"
        size="small"
        button-style="solid"
        :disabled="isAiResponding"
        @change="onModeChange"
      >
        <a-radio-button value="chat">对话</a-radio-button>
        <a-radio-button value="engine">任务引擎</a-radio-button>
      </a-radio-group>
      <span class="mode-hint" v-if="taskEngineMode">先制定计划，再由引擎派工执行</span>
      <span class="mode-hint mode-hint-chat" v-else>直接问答与工具调用</span>
    </div>
    <div class="input-wrapper">
      <div
        class="textarea-shell"
        :class="{
          'is-processing': isAiResponding && !canResume,
          'is-paused': isAiResponding && canResume,
        }"
      >
        <a-textarea
          v-model:value="inputMessage"
          :placeholder="
            isAiResponding
              ? ''
              : taskEngineMode
                ? '描述要完成的任务（模型会先制定计划，再由引擎执行）...'
                : '输入消息...'
          "
          :auto-size="{ minRows: 1, maxRows: 4 }"
          @keydown="handleKeydown"
          :disabled="isAiResponding || isVoiceInputActive"
          class="message-textarea"
        />
        <div v-if="isAiResponding" class="processing-overlay" aria-live="polite">
          <div class="processing-shimmer" aria-hidden="true" />
          <div class="processing-status">
            <span class="processing-orb" aria-hidden="true" />
            <span class="processing-label">{{ processingLabel }}</span>
            <span v-if="!canResume" class="processing-dots" aria-hidden="true">
              <i /><i /><i />
            </span>
          </div>
        </div>
      </div>

      <div v-if="displayedFiles.length > 0" class="uploaded-files-container">
        <a-tag
          v-for="file in displayedFiles"
          :key="file.id"
          closable
          @close="onRemoveFile(file.id)"
          class="uploaded-file-tag"
          :class="{ 'is-image-file': file.type.startsWith('image/') }"
          @click="
            file.type.startsWith('image/') ? onPreviewImage(file.id) : null
          "
        >
          <template #icon>
            <component :is="getFileIcon(file.type)" />
          </template>
          {{ file.name }}
        </a-tag>
      </div>

      <div class="input-actions">
        <a-space>
          <a-tooltip title="语音输入">
            <a-button
              type="text"
              :class="{ active: isVoiceInputActive }"
              @click="onToggleVoiceInput"
              class="action-btn"
            >
              <template #icon>
                <AudioOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="上传图片/文件">
            <a-upload
              :multiple="true"
              :show-upload-list="false"
              :before-upload="onBeforeUpload"
              accept="image/*, application/pdf, .doc, .docx, text/plain, .zip, .rar"
            >
              <a-button type="text" class="action-btn">
                <template #icon>
                  <FileAddOutlined />
                </template>
              </a-button>
            </a-upload>
          </a-tooltip>
          <a-tooltip title="联网搜索">
            <a-button type="text" @click="onWebSearch" class="action-btn">
              <template #icon>
                <GlobalOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="深度搜索">
            <a-button type="text" @click="onDeepSearch" class="action-btn">
              <template #icon>
                <SearchOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="清空输入">
            <a-button type="text" @click="onClearInput" class="action-btn">
              <template #icon>
                <ClearOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="暂停任务" v-if="isAiResponding && canPause">
            <a-button type="text" @click="onPauseTask" class="action-btn">
              <template #icon>
                <PauseCircleOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="继续任务" v-if="isAiResponding && canResume">
            <a-button type="text" @click="onResumeTask" class="action-btn">
              <template #icon>
                <PlayCircleOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="停止生成" v-if="isAiResponding">
            <a-button
              type="text"
              danger
              @click="onStopGenerate"
              class="action-btn"
            >
              <template #icon>
                <StopOutlined />
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="发送消息">
            <a-button
              type="primary"
              :disabled="
                (!inputMessage.trim() && uploadedFileIds.length === 0) ||
                isAiResponding
              "
              @click="onSend"
              class="send-btn"
            >
              <template #icon>
                <SendOutlined />
              </template>
            </a-button>
          </a-tooltip>
        </a-space>
      </div>
    </div>
    <div v-if="isVoiceInputActive" class="voice-input-indicator">
      <div class="voice-wave"></div>
      <span>正在聆听...</span>
    </div>
  </a-layout-footer>
</template>

<script setup lang="ts">
import { computed } from "vue";
import {
  AudioOutlined,
  StopOutlined,
  FileAddOutlined,
  GlobalOutlined,
  SearchOutlined,
  ClearOutlined,
  SendOutlined,
  FileOutlined,
  FileTextOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileZipOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
} from "@ant-design/icons-vue";

const props = defineProps<{
  inputMessage: string;
  isAiResponding: boolean;
  isVoiceInputActive: boolean;
  isVoiceOutputActive: boolean;
  displayedFiles: { id: string; name: string; type: string; base64?: string }[];
  uploadedFileIds: string[];
  taskEngineMode?: boolean;
  canPause?: boolean;
  canResume?: boolean;
}>();

const emit = defineEmits<{
  (e: "update:inputMessage", value: string): void;
  (e: "update:taskEngineMode", value: boolean): void;
  (e: "send"): void;
  (e: "keydown", event: KeyboardEvent): void;
  (e: "remove-file", id: string): void;
  (e: "toggle-voice-input"): void;
  (e: "toggle-voice-output"): void;
  (e: "web-search"): void;
  (e: "deep-search"): void;
  (e: "clear-input"): void;
  (e: "preview-image", id: string): void;
  (e: "upload-file", file: File): Promise<boolean>;
  (e: "stop-generate"): void;
  (e: "pause-task"): void;
  (e: "resume-task"): void;
}>();

const inputMessage = computed({
  get: () => props.inputMessage,
  set: (value) => emit("update:inputMessage", value),
});

const processingLabel = computed(() => {
  if (props.canResume) return "任务已暂停，可继续或停止";
  if (props.taskEngineMode) return "任务引擎处理中";
  return "模型处理中";
});

const getFileIcon = (mimeType: string) => {
  if (mimeType.startsWith("image/")) {
    return FileImageOutlined;
  } else if (mimeType === "application/pdf") {
    return FilePdfOutlined;
  } else if (mimeType.includes("text/plain")) {
    return FileTextOutlined;
  } else if (mimeType.includes("zip") || mimeType.includes("rar")) {
    return FileZipOutlined;
  }
  return FileOutlined;
};

const handleKeydown = (event: KeyboardEvent) => {
  emit("keydown", event);
};

const onRemoveFile = (id: string) => {
  emit("remove-file", id);
};

const onToggleVoiceInput = () => {
  emit("toggle-voice-input");
};

const onWebSearch = () => {
  emit("web-search");
};

const onDeepSearch = () => {
  emit("deep-search");
};

const onClearInput = () => {
  emit("clear-input");
};

const onPreviewImage = (id: string) => {
  emit("preview-image", id);
};

const onBeforeUpload = async (file: File) => {
  emit("upload-file", file);
  return false;
};

const onStopGenerate = () => {
  emit("stop-generate");
};

const onPauseTask = () => {
  emit("pause-task");
};

const onResumeTask = () => {
  emit("resume-task");
};

const onModeChange = (e: any) => {
  if (props.isAiResponding) return;
  const v = e?.target?.value ?? e;
  emit("update:taskEngineMode", v === "engine");
};

const onSend = () => {
  emit("send");
};
</script>

<style scoped>
.chat-input {
  padding: 20px 24px;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(15px);
  border-top: 1px solid rgba(242, 242, 247, 0.8);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mode-bar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.mode-hint {
  font-size: 12px;
  color: #6366f1;
}

.mode-hint-chat {
  color: #6b7280;
}

.input-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.textarea-shell {
  position: relative;
  border-radius: 14px;
  transition: box-shadow 0.35s ease, border-color 0.35s ease;
}

.textarea-shell.is-processing {
  box-shadow:
    0 0 0 1px rgba(37, 99, 235, 0.22),
    0 8px 24px rgba(37, 99, 235, 0.08);
  animation: shell-breathe 2.4s ease-in-out infinite;
}

.textarea-shell.is-paused {
  box-shadow:
    0 0 0 1px rgba(180, 83, 9, 0.28),
    0 6px 18px rgba(180, 83, 9, 0.08);
}

.message-textarea {
  border-radius: 14px;
  resize: none;
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(5px);
  border: 1px solid rgba(255, 255, 255, 0.6);
  padding: 16px;
  font-size: 15px;
  transition: all 0.3s ease;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
  width: 100%;

  &:focus {
    background: rgba(255, 255, 255, 0.95);
    border-color: rgba(99, 102, 241, 0.3);
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1),
      0 4px 12px rgba(0, 0, 0, 0.05);
  }

  &:disabled {
    background: rgba(245, 247, 251, 0.72);
    cursor: wait;
    color: transparent;
    caret-color: transparent;
  }
}

.textarea-shell.is-paused .message-textarea:disabled {
  cursor: default;
  background: rgba(255, 251, 235, 0.65);
}

.processing-overlay {
  position: absolute;
  inset: 0;
  border-radius: 14px;
  overflow: hidden;
  pointer-events: none;
  display: flex;
  align-items: center;
  padding: 0 18px;
}

.processing-shimmer {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    110deg,
    transparent 0%,
    transparent 40%,
    rgba(255, 255, 255, 0.55) 50%,
    transparent 60%,
    transparent 100%
  );
  background-size: 220% 100%;
  animation: shimmer-sweep 1.8s ease-in-out infinite;
}

.textarea-shell.is-paused .processing-shimmer {
  animation: none;
  background: transparent;
}

.processing-status {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  color: #1e3a8a;
  letter-spacing: 0.02em;
}

.textarea-shell.is-paused .processing-status {
  color: #92400e;
}

.processing-orb {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2563eb;
  box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.45);
  animation: orb-pulse 1.4s ease-out infinite;
}

.textarea-shell.is-paused .processing-orb {
  background: #d97706;
  box-shadow: none;
  animation: none;
}

.processing-dots {
  display: inline-flex;
  gap: 3px;
  margin-left: 2px;
}

.processing-dots i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.35;
  animation: dot-bounce 1.2s ease-in-out infinite;
}

.processing-dots i:nth-child(2) {
  animation-delay: 0.15s;
}
.processing-dots i:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes shimmer-sweep {
  0% {
    background-position: 120% 0;
  }
  100% {
    background-position: -120% 0;
  }
}

@keyframes shell-breathe {
  0%,
  100% {
    box-shadow:
      0 0 0 1px rgba(37, 99, 235, 0.18),
      0 6px 18px rgba(37, 99, 235, 0.06);
  }
  50% {
    box-shadow:
      0 0 0 1px rgba(37, 99, 235, 0.32),
      0 10px 28px rgba(37, 99, 235, 0.12);
  }
}

@keyframes orb-pulse {
  0% {
    transform: scale(0.9);
    box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.5);
  }
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 8px rgba(37, 99, 235, 0);
  }
  100% {
    transform: scale(0.9);
    box-shadow: 0 0 0 0 rgba(37, 99, 235, 0);
  }
}

@keyframes dot-bounce {
  0%,
  80%,
  100% {
    opacity: 0.3;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .textarea-shell.is-processing,
  .processing-shimmer,
  .processing-orb,
  .processing-dots i {
    animation: none !important;
  }
}

.uploaded-files-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.uploaded-file-tag {
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(5px);
  border: 1px solid rgba(99, 102, 241, 0.2);
  color: #6366f1;
  border-radius: 10px;
  padding: 6px 12px;
  font-size: 14px;
  cursor: pointer;

  &.is-image-file {
    border-color: rgba(45, 183, 97, 0.2);
    color: #2db761;
  }

  &:hover {
    background: rgba(99, 102, 241, 0.08);
  }
}

.input-actions {
  display: flex;
  justify-content: flex-end;
}

.action-btn {
  color: #6b7280;

  &.active {
    color: #6366f1;
    background: rgba(99, 102, 241, 0.1);
  }
}

.send-btn {
  border-radius: 10px;
}

.voice-input-indicator {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: #6366f1;
}

.voice-wave {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #6366f1;
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    transform: scale(0.85);
    opacity: 0.6;
  }
  50% {
    transform: scale(1.15);
    opacity: 1;
  }
}
</style>
