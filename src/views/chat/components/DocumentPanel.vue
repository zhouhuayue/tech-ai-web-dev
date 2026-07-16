<template>
  <div class="document-panel-container">
    <div class="document-header">
      <div class="document-title">{{ document?.title || '文档' }}</div>
      <a-button type="text" @click="handleClose">
        <CloseOutlined />
      </a-button>
    </div>
    <div class="document-content-wrapper">
      <div v-if="document" class="editor-container">
        <QuillEditor
          v-model:content="editorContent"
          contentType="html"
          theme="snow"
          placeholder="开始编辑文档内容..."
          :options="editorOptions"
        />
      </div>
      <a-empty v-else description="暂无内容" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { Button as AButton, Empty as AEmpty } from 'ant-design-vue';
import { CloseOutlined } from '@ant-design/icons-vue';
import { QuillEditor } from '@vueup/vue-quill';
import '@vueup/vue-quill/dist/vue-quill.snow.css';

// 定义组件接收的 props 和抛出的事件
const props = defineProps<{
  document: {
    title: string;
    content: string;
  } | null;
}>();

const emit = defineEmits(['close', 'update:content']);

// 使用 ref 来管理编辑器的内容
const editorContent = ref(props.document?.content || '');

// 监听 props.document.content 的变化，以更新编辑器内容
watch(
  () => props.document?.content,
  (newContent) => {
    editorContent.value = newContent || '';
  }
);

// 监听 editorContent 的变化，并向上抛出事件
watch(editorContent, (newContent) => {
  emit('update:content', newContent);
});

// Quill 的配置选项
const editorOptions = computed(() => ({
  modules: {
    toolbar: [
      [{ header: [1, 2, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered' }, { 'list': 'bullet' }],
      ['link', 'image', 'video'],
      [{ 'color': [] }, { 'background': [] }],
      ['clean'],
    ],
  },
}));

// 处理关闭事件
const handleClose = () => {
  emit('close');
};
</script>

<style scoped>
/* 组件的整体容器样式 */
.document-panel-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-left: 1px solid #e0e0e0;
  background: #fdfdfe;
  box-shadow: -4px 0 20px rgba(0, 0, 0, 0.08); /* 美化后的阴影 */
  border-radius: 12px 0 0 12px;
  overflow: hidden;
}

/* 头部样式 */
.document-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px; /* 增加填充 */
  border-bottom: 1px solid #f0f0f0;
  background: #fff;
  z-index: 10;
}

.document-title {
  font-size: 18px; /* 标题字号加大 */
  font-weight: 700; /* 标题加粗 */
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

/* 内容区域样式 */
.document-content-wrapper {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
}

/* 空状态样式 */
.ant-empty {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  flex-direction: column;
}

/* Quill 编辑器样式调整 */
.editor-container {
  height: 100%;
  /* 确保 QuillEditor 本身的高度能撑满容器 */
  display: flex;
  flex-direction: column;
}

/* 覆盖 Quill 的默认样式，使其更美观 */
.editor-container :deep(.ql-toolbar) {
  border: none;
  border-bottom: 1px solid #e0e0e0;
  background-color: #fff;
  border-radius: 8px 8px 0 0;
  padding: 12px 16px;
}

.editor-container :deep(.ql-container) {
  border: none !important;
  flex: 1;
  background-color: #fff;
  font-size: 16px;
  line-height: 1.6;
}

.editor-container :deep(.ql-editor) {
  min-height: 200px;
  padding: 16px 20px;
}

/* 突出引用块 */
.editor-container :deep(blockquote) {
  border-left: 4px solid #42b983;
  padding-left: 1em;
  margin-left: 0;
  color: #666;
}

/* 突出代码块 */
.editor-container :deep(pre) {
  background-color: #f5f5f7;
  padding: 16px;
  border-radius: 8px;
  overflow-x: auto;
}
</style>