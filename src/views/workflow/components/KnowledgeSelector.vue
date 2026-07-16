<template>
    <div class="knowledge-selector-modal" v-if="isVisible">
        <div class="modal-content">
            <h3>选择知识库</h3>
            <!-- <div class="search-bar">
                <input type="text" v-model="searchText" placeholder="搜索知识库...">
            </div> -->
            <div class="knowledge-list-scroll">
                <div v-for="kb in filteredKnowledgeBases" :key="kb.knowledgeBaseId" class="knowledge-item"
                    :class="{ 'selected': isSelected(kb) }" @click="toggleSelection(kb)">
                    <h4>{{ kb.name }}</h4>
                    <p>{{ kb.description }}</p>
                </div>
                <p v-if="filteredKnowledgeBases.length === 0" class="no-results">
                    没有找到匹配的知识库。
                </p>
            </div>
            <div class="modal-actions">
                <button @click="confirmSelection" class="confirm-button">确认选择 ({{ selectedKnowledgeBases.length
                    }})</button>
                <button @click="cancelSelection" class="cancel-button">取消</button>
            </div>
        </div>
    </div>
</template>

<script setup>
import api from '@/api/api'
import { ref, computed, watch } from 'vue';
import { message } from 'ant-design-vue'; 

const props = defineProps({
    isVisible: Boolean, 
    initialSelectedKbs: { 
        type: Array,
        default: () => []
    }
});

const emit = defineEmits(['update:isVisible', 'selectKnowledgeBases']);

const allKnowledgeBases = ref([]); 
const selectedKnowledgeBases = ref([]); 

const searchText = ref(''); 

const fetchKnowledgeBases = async () => {
    try {
        const response = await api.getKnowledgeBaseDocumentList();
        allKnowledgeBases.value = response.data;
    } catch (error) {
        console.error('获取知识库列表失败:', error);
        if (message && typeof message.error === 'function') {
            message.error('获取知识库列表失败，请稍后重试');
        } else {
            alert('获取知识库列表失败，请稍后重试'); 
        }
    }
};

watch(() => props.isVisible, async (newVal) => {
    if (newVal) {
        await fetchKnowledgeBases();
        if (props.initialSelectedKbs && props.initialSelectedKbs.length > 0) {
            selectedKnowledgeBases.value = props.initialSelectedKbs.map(initialKb => {
                return allKnowledgeBases.value.find(kb => kb.knowledgeBaseId === initialKb.knowledgeBaseId) || initialKb;
            }).filter(Boolean); 
        } else {
            selectedKnowledgeBases.value = [];
        }

    } else {
        searchText.value = '';
    }
}, { immediate: true }); 

const filteredKnowledgeBases = computed(() => {
    if (!searchText.value) {
        return allKnowledgeBases.value;
    }
    const lowerCaseSearch = searchText.value.toLowerCase();
    return allKnowledgeBases.value.filter(kb =>
        kb.name.toLowerCase().includes(lowerCaseSearch) ||
        (kb.description && kb.description.toLowerCase().includes(lowerCaseSearch)) 
    );
});

// 判断某个知识库是否已被选中
const isSelected = (kb) => {
    return selectedKnowledgeBases.value.some(sKb => sKb.knowledgeBaseId === kb.knowledgeBaseId);
};

// 切换选中状态
const toggleSelection = (kb) => {
    if (isSelected(kb)) {
        selectedKnowledgeBases.value = selectedKnowledgeBases.value.filter(sKb => sKb.knowledgeBaseId !== kb.knowledgeBaseId);
    } else {
        selectedKnowledgeBases.value.push(kb);
    }
};

// 确认选择
const confirmSelection = () => {
    emit('selectKnowledgeBases', selectedKnowledgeBases.value); 
    emit('update:isVisible', false); 
};

// 取消选择
const cancelSelection = () => {
    emit('update:isVisible', false); 
};
</script>

<style scoped>
.knowledge-selector-modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.6);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 1000;
}

.modal-content {
    background-color: #fff;
    padding: 25px;
    border-radius: 8px;
    width: 500px;
    max-width: 90%;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
    display: flex;
    flex-direction: column;
    max-height: 80vh;
}

.modal-content h3 {
    margin-top: 0;
    margin-bottom: 20px;
    color: #333;
    text-align: center;
}

.search-bar {
    margin-bottom: 15px;
}

.search-bar input {
    width: 100%;
    padding: 10px 12px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 1em;
    box-sizing: border-box;
}

.knowledge-list-scroll {
    flex-grow: 1;
    overflow-y: auto;
    padding-right: 10px;
    margin-bottom: 20px;
}

.knowledge-item {
    padding: 12px 15px;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    margin-bottom: 10px;
    cursor: pointer;
    background-color: #f9fafb;
    transition: background-color 0.2s, border-color 0.2s;
}

.knowledge-item:hover {
    background-color: #f3f4f6;
    border-color: #cbd5e1;
}

.knowledge-item.selected {
    background-color: #e0f2fe;
    /* 选中时的背景色 */
    border-color: #2196f3;
    /* 选中时的边框色 */
    box-shadow: 0 0 0 2px rgba(33, 150, 243, 0.2);
}

.knowledge-item h4 {
    margin-top: 0;
    margin-bottom: 5px;
    color: #333;
}

.knowledge-item p {
    margin: 0;
    color: #666;
    font-size: 0.9em;
}

.no-results {
    text-align: center;
    color: #888;
    margin-top: 20px;
}

.modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: auto;
}

.confirm-button,
.cancel-button {
    padding: 10px 20px;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-size: 1em;
    transition: background-color 0.2s;
}

.confirm-button {
    background-color: #2563eb;
    color: white;
}

.confirm-button:hover {
    background-color: #1d4ed8;
}

.cancel-button {
    background-color: #e5e7eb;
    color: #333;
}

.cancel-button:hover {
    background-color: #d1d5db;
}
</style>