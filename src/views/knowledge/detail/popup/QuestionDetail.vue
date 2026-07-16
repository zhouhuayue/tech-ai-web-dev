<template>
    <div class="question-detail-modal-wrapper">
        <div class="question-detail-modal-mask" v-if="isModalVisible" @click="closeModal"></div>

        <transition name="slide">
            <div class="question-detail-modal" v-if="isModalVisible">
                <div class="modal-header">
                    <h2>问题详情</h2>
                    <a-button type="text" class="close-btn" @click="closeModal">
                        <template #icon><CloseOutlined /></template>
                    </a-button>
                </div>
                <div class="question-detail-content">
                    <div class="section-block">
                        <h3 class="section-title">问题内容
                            <a-button type="text" class="edit-btn" @click="handleEditQuestion">
                                <template #icon>
                                    <EditOutlined />
                                </template>
                            </a-button>
                        </h3>
                        <div class="question-content-box">
                            <p class="content-text">{{ selectedQuestion.content }}</p>
                        </div>
                    </div>

                    <div class="section-block">
                        <h3 class="section-title">关联分段</h3>
                        <div v-if="selectedSegments.length === 0" class="empty-segments">
                            <a-empty description="暂无关联分段" />
                        </div>
                        <div v-else class="segments-list">
                            <div v-for="segment in selectedSegments" :key="segment.paragraphId || segment.segmentId" class="segment-card">
                                <p class="segment-card-title">{{ segment.paragraphTitle || '无标题分段' }}</p>
                                <p class="segment-card-content">{{ segment.content }}</p>
                                <p class="segment-card-document">分段所属文件：{{ segment.documentName || '—' }}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </transition>
    </div>
    <CreateQuestion :visible="createModalVisible" @confirm="handleCreateConfirm"
        :editQuestion="editQuestionData" @update:visible="(val) => createModalVisible = val" />
</template>


<script setup lang="ts">
import { ref } from 'vue'
import api from '@/api/api'
import type { Question, Segment } from '@/types'
import { EditOutlined, CloseOutlined } from '@ant-design/icons-vue'; // 引入 CloseOutlined
import { message } from 'ant-design-vue';
import CreateQuestion from './create.vue'

const selectedQuestion = ref<Question>({} as Question)
const selectedSegments = ref<Segment[]>([])
const isModalVisible = ref(false)
const createModalVisible = ref(false)
const editQuestionData = ref<Question | null>(null)

const setQuestion = async (question: Question) => {
    selectedQuestion.value = question
    try {
        const response = await api.getassociations(question.questionsId); 
        const { paragraph, documentName } = response.data || {};
        const paragraphs = paragraph || [];
        const names = documentName || [];

        if (paragraphs.length > 0) {
            selectedSegments.value = paragraphs.map((item: any, index: number) => ({
                ...item,
                documentName: names[index] || '',
            }));
        } else {
            selectedSegments.value = [];
        }
    } catch (error) {
        console.error('获取关联分段数据时出错:', error);
        selectedSegments.value = [];
    }
    isModalVisible.value = true
}

const handleCreateConfirm = async (data: { content: string }) => {
    try {
        const questionBody = {
            questionsId: selectedQuestion.value.questionsId,
            content: data.content,
            paragraphNumber: 0, // 这个字段需要确认后端是否需要及具体含义
        };
        const response = await api.updateQuestion(questionBody);
        if (response.code == 200) {
            message.success('编辑成功');
            // 可以在这里更新问题详情，并关闭编辑弹窗
            selectedQuestion.value.content = data.content;
            createModalVisible.value = false; // 关闭编辑问题弹窗
        } else {
            message.error(response.message || '编辑失败'); // 显示后端返回的错误信息
        }
    } catch (error) {
        console.error('编辑问题时出错:', error);
        message.error('编辑问题失败，请稍后重试');
    }
}

const closeModal = () => {
    isModalVisible.value = false
}

const handleEditQuestion = () => {
    editQuestionData.value = { ...selectedQuestion.value };
    createModalVisible.value = true;
}

defineExpose({
    setQuestion,
    closeModal
})
</script>



<style scoped lang="scss">
.question-detail-modal-wrapper {
    position: relative;
}

.question-detail-modal-mask {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.5);
    z-index: 999;
}

.question-detail-modal {
    position: fixed;
    top: 0;
    right: 0;
    width: 800px; /* 固定宽度，方便排版 */
    max-width: 90%; /* 手机等小屏幕兼容 */
    height: 100%;
    background-color: #f7f9fc; /* 浅灰色背景，增加层次感 */
    z-index: 1000;
    box-shadow: -4px 0 10px rgba(0, 0, 0, 0.1); /* 阴影更自然 */
    display: flex;
    flex-direction: column; /* 内容垂直布局 */
    overflow: hidden; /* 防止内部内容超出 */
}

.modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px 24px; /* 统一左右内边距 */
    border-bottom: 1px solid #eee; /* 分隔线 */
    background-color: #fff; /* 头部白色背景 */
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05); /* 头部阴影 */

    h2 {
        margin: 0;
        font-size: 22px; /* 标题稍小一点，更精致 */
        font-weight: 600; /* 加粗 */
        color: #333;
    }

    .close-btn {
        font-size: 18px; /* 关闭按钮大一些 */
        color: #999;
        &:hover {
            color: #555;
            background-color: #f0f0f0;
        }
    }
}

.question-detail-content {
    flex-grow: 1; /* 内容区域占据剩余空间 */
    padding: 24px; /* 统一内边距 */
    overflow-y: auto; /* 内容溢出时滚动 */
    // 自定义滚动条样式 (可选，但推荐)
    &::-webkit-scrollbar {
        width: 8px;
    }
    &::-webkit-scrollbar-thumb {
        background-color: #d9d9d9;
        border-radius: 4px;
    }
    &::-webkit-scrollbar-track {
        background-color: #f0f0f0;
    }
}

.section-block {
    background-color: #fff; /* 每个区域用白色卡片背景 */
    border-radius: 8px; /* 圆角 */
    padding: 20px; /* 内边距 */
    margin-bottom: 20px; /* 底部间距 */
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05); /* 浅阴影 */

    &:last-child {
        margin-bottom: 0; /* 最后一个块没有底部间距 */
    }
}

.section-title {
    display: flex; /* 让标题和按钮在同一行 */
    align-items: center;
    justify-content: space-between; /* 标题左对齐，按钮右对齐 */
    margin: 0 0 16px 0; /* 底部间距 */
    font-size: 18px; /* 小标题 */
    font-weight: 600;
    color: #333;

    .edit-btn {
        font-size: 16px; /* 编辑图标大小 */
        color: #1890ff; /* Ant Design 主色 */
        padding: 4px 8px; /* 增加点击区域 */
        border-radius: 4px;

        &:hover {
            background-color: #e6f7ff; /* 悬停背景色 */
        }
    }
}

.question-content-box {
    background-color: #f0f2f5; /* 灰色背景，突出内容 */
    padding: 15px;
    border-radius: 6px;
    .content-text {
        margin: 0;
        font-size: 16px;
        line-height: 1.6;
        color: #555;
        white-space: pre-wrap; /* 保留换行和空格 */
        word-break: break-word; /* 单词换行 */
    }
}


/* 关联分段样式 */
.segments-list {
    display: grid; /* 使用 Grid 布局 */
    gap: 15px; /* 卡片之间的间距 */
}

.segment-card {
    border: 1px solid #e0e0e0; /* 边框 */
    border-radius: 8px;
    padding: 15px;
    background-color: #fdfdfd; /* 略微不同的背景色 */
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05); /* 轻微阴影 */
    transition: all 0.2s ease-in-out;

    &:hover {
        transform: translateY(-2px); /* 悬停上浮效果 */
        box-shadow: 0 4px 10px rgba(0, 0, 0, 0.08);
    }

    p {
        margin: 0 0 8px 0; /* 调整段落间距 */
        line-height: 1.5;
        color: #333;

        &:last-child {
            margin-bottom: 0;
        }
    }

    .segment-card-title {
        font-weight: bold;
        font-size: 18px; /* 标题字体 */
        color: #1890ff; /* 标题颜色 */
        margin-bottom: 10px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .segment-card-content {
        font-size: 15px;
        color: #555;
        max-height: 100px; /* 限制内容高度，溢出显示滚动条或省略号 */
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 4; /* 显示最多4行 */
        -webkit-box-orient: vertical;
        margin-bottom: 10px;
    }

    .segment-card-document {
        font-size: 13px;
        color: #888;
        text-align: right; /* 文件名右对齐 */
    }
}

.empty-segments {
    padding: 30px 0; /* 为空状态提供一些垂直空间 */
}

/* 动画样式保持不变 */
.slide-enter-from,
.slide-leave-to {
    right: -500px; /* 对应模态框宽度 */
}

.slide-enter-to,
.slide-leave-from {
    right: 0;
}

.slide-enter-active,
.slide-leave-active {
    transition: right 0.3s ease;
}
</style>