<template>
    <a-spin :spinning="isLoading && !showNoDataText" wrapperClassName="agent-list-spinner">
        <a-list :data-source="agents" :bordered="false" :split="false" class="agent-list">
            <template #renderItem="{ item }">
                <a-list-item>
                    <a-button
                        type="text"
                        class="agent-item"
                        :class="{ active: currentAgent?.projectId === item.projectId }"
                        @click="handleAgentClick(item)" >
                        <template #icon>
                            <RobotOutlined class="agent-icon" />
                        </template>
                        <span class="agent-text">{{ item.name }}</span>
                    </a-button>
                </a-list-item>
            </template>
            <template #empty v-if="showNoDataText || (agents && agents.length === 0 && !isLoading)">
                <a-empty description="暂无数据" />
            </template>
        </a-list>
    </a-spin>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { RobotOutlined } from '@ant-design/icons-vue'
import { Spin as ASpin, Empty as AEmpty } from 'ant-design-vue';

const props = defineProps<{
    currentAgent?: any,
    agents?: any[]
}>()

const emit = defineEmits(['select', 'tripleClickNavigate']);
const clickCount = ref(0);
let clickTimeout: number | null = null; 
const CLICK_THRESHOLD = 3;  // 定义需要点击的次数
const CLICK_INTERVAL = 300; // 定义连续点击的有效时间间隔（毫秒）

let lastClickedAgentProjectId: string | null = null;

const selectAgent = (agent: any) => {
    emit('select', agent)
}

// --- 处理点击事件的函数 ---
const handleAgentClick = (item: any) => {
    selectAgent(item);

    if (lastClickedAgentProjectId !== null && lastClickedAgentProjectId !== item.projectId) {
        console.log('点击了不同的 Agent，重置计数器。');
        clickCount.value = 0;
        if (clickTimeout !== null) {
            clearTimeout(clickTimeout);
            clickTimeout = null;
        }
    }

    lastClickedAgentProjectId = item.projectId;

    clickCount.value++; 

    if (clickTimeout !== null) {
        clearTimeout(clickTimeout); 
    }

    if (clickCount.value === CLICK_THRESHOLD) {
        console.log(`连续点击 ${CLICK_THRESHOLD} 次，准备跳转到应用界面！`, item);
        emit('tripleClickNavigate', item);

        // 跳转后重置计数器和计时器
        clickCount.value = 0;
        lastClickedAgentProjectId = null; 
        if (clickTimeout !== null) {
            clearTimeout(clickTimeout);
            clickTimeout = null;
        }
    } else {
        // 未达到三次点击，重新启动计时器
        clickTimeout = setTimeout(() => {
            console.log('连续点击计时器结束，重置计数器。');
            clickCount.value = 0; 
            lastClickedAgentProjectId = null; 
        }, CLICK_INTERVAL) as unknown as number;
    }
};

const isLoading = ref(true);
const showNoDataText = ref(false);
let noDataTimeoutId: number | null = null;

const startNoDataTimer = () => {
    console.log('启动 3 秒无数据计时器...');
    noDataTimeoutId = setTimeout(() => {
        if (isLoading.value) { 
            showNoDataText.value = true;
        }
    }, 3000) as unknown as number; 
};

const clearTimeoutAndStopLoading = () => {
    if (noDataTimeoutId !== null) {
        clearTimeout(noDataTimeoutId);
        noDataTimeoutId = null;
    }
    isLoading.value = false;
};

// 监听 props.agents 的变化
watch(() => props.agents, (newAgents) => {
    if (newAgents && newAgents.length > 0) {
        clearTimeoutAndStopLoading();
    }
    else {
        //console.log('agents 数组为空或 undefined/null，让计时器处理显示逻辑。');
    }
}, { immediate: true }); 

// 组件挂载时
onMounted(() => {
    if (isLoading.value) {
        startNoDataTimer();
    }
    //startNoDataTimer();
});

// 组件卸载时，清除任何未完成的计时器
onUnmounted(() => {
    if (noDataTimeoutId !== null) {
        clearTimeout(noDataTimeoutId);
    }
    if (clickTimeout !== null) { // 也清除点击计时器
        clearTimeout(clickTimeout);
        clickTimeout = null;
    }
});
</script>

<style scoped lang="scss">
/* 全局字体和背景 最外面的框*/
.agent-list-spinner {
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
    background: linear-gradient(135deg, rgba(136, 207, 255, 0.212) 0%, rgba(239, 255, 255, 0.233) 100%);
    color: #1d1d1f;
    height: 100%;
}

/* 列表容器 */
.agent-list {
    //margin-top: 1.5rem;
    padding: 1rem;
}

:deep(.ant-list-item) {
    padding: 0 !important;
    margin-bottom: 8px;
    transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
    border-radius: 14px;
    background: transparent;
}

.agent-item {
    width: 100%;
    max-width: 100%;
    height: 3.5rem; 
    text-align: center;
    border-radius: 14px;
    transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
    font-size: 1rem;
    font-weight: 500;
    color: #424245;
    padding: 0 1.5rem;
    display: flex;
    align-items: center;
    gap: 14px;
    position: relative;
    background: rgba(255, 252, 252, 0.897);
    backdrop-filter: blur(10px);
    border: 2px solid rgba(143, 143, 143, 0.192);
    white-space: nowrap; 
    overflow: hidden;   
    text-overflow: ellipsis; 
    box-sizing: border-box; 
    
    &:hover {
        background: rgba(255, 255, 255, 0.9);
        color: #1d1d1f;
        transform: translateY(-2px) scale(1.02);
        box-shadow: 
            //0 10px 20px rgba(0, 0, 0, 0.08),
            0 2px 5px rgba(31, 0, 143, 0.11);
        border-color: rgba(255, 255, 255, 0.8);
    }

    &.active {
        background: linear-gradient(135deg, rgba(45, 171, 255, 0.212) 0%, rgba(243, 255, 255, 0.1) 100%);
        color: #06215c;
        //box-shadow: 
            //0 10px 25px rgba(0, 122, 255, 0.15),
            //0 2px 2px rgba(149, 125, 255, 0.13);
        border: 2px solid rgba(117, 184, 255, 0.226);
        
        &::before {
            content: '';
            position: absolute;
            left: 0;
            top: 50%;
            transform: translateY(-50%);
            width: 8px;
            height: 56px;
            background: linear-gradient(to bottom, #92dcff, #c6ffff);
            border-radius: 10px;
        }

        .agent-icon {
            color: #007aff;
            background: rgba(255, 255, 255, 0.822);
            box-shadow: 0 0 15px rgba(179, 214, 255, 0.74);
        }
    }
}
.agent-text {
    flex-grow: 1;
    white-space: nowrap; 
    overflow: hidden;   
    text-overflow: ellipsis; 
}
.agent-icon {
    flex-shrink: 0; 
    font-size: 1.25rem;
    color: #8e8e93;
    transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
    min-width: 36px;
    min-height: 36px;
    border-radius: 10px;
    background: rgba(245, 245, 247, 0.8);
    display: flex;
    align-items: center;
    justify-content: center;
    backdrop-filter: blur(5px);
    border: 1px solid rgba(255, 255, 255, 0.4);
}

:deep(.ant-empty) {
    margin: 2rem 0;
    
    .ant-empty-image {
        height: 80px;
        opacity: 0.7;
        margin-top: 2rem;
        filter: grayscale(1);
    }
    
    .ant-empty-description {
        color: #72728b;
        font-size: 0.95rem;
    }
}
/*

.agent-list::-webkit-scrollbar {
    width: 6px;
}

.agent-list::-webkit-scrollbar-track {
    background: rgba(242, 242, 247, 0.5);
    border-radius: 3px;
}

.agent-list::-webkit-scrollbar-thumb {
    background: rgba(209, 209, 214, 0.7);
    border-radius: 3px;
}

.agent-list::-webkit-scrollbar-thumb:hover {
    background: rgba(174, 174, 178, 0.7);
}
*/
/* 加载动画美化 */
:deep(.ant-spin-dot-item) {
    background-color: #007aff;
}

:deep(.ant-spin-text) {
    color: #007aff;
    font-size: 0.9rem;
    margin-top: 12px;
}

/* 响应式设计 */
@media (max-width: 768px) {
    .agent-item {
        height: 52px;
        padding: 0 1rem;
        font-size: 0.95rem;
    }
    
    .agent-icon {
        width: 32px;
        height: 32px;
        font-size: 1.1rem;
    }
}
</style>