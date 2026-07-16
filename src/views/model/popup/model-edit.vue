<template>
    <a-modal :open="visible" :title="isEdit ? '编辑模型' : '新建模型'" @ok="handleOk" @cancel="handleCancel" :okButtonProps="{ loading: okLoading }">
        <a-spin :spinning="loading">
            <a-form :model="formState" layout="vertical" ref="formRef">
                <a-form-item label="模型名称" name="description" :rules="[{ required: true, message: '请输入模型名称' }]">
                    <a-input v-model:value="formState.description" placeholder="请输入模型名称" />
                </a-form-item>
                <a-form-item label="权限" required>
                    <a-radio-group v-model:value="formState.right" class="radio-group">
                        <a-radio :value="1" class="radio-box">
                            <div class="radio-item">
                                <div class="radio-item-text">
                                    <div class="radio-item-name">公有</div>
                                    <div class="radio-item-desc">所有用户可用</div>
                                </div>
                            </div>
                        </a-radio>
                        <a-radio :value="2" class="radio-box">
                            <div class="radio-item">
                                <div class="radio-item-text">
                                    <div class="radio-item-name">私有</div>
                                    <div class="radio-item-desc">当前用户可用</div>
                                </div>
                            </div>
                        </a-radio>
                    </a-radio-group>
                </a-form-item>
                <a-form-item label="模型类型" name="type" :rules="[{ required: true, message: '请选择模型类型' }]">
                    <a-select v-model:value="formState.type" placeholder="请选择模型类型">
                        <a-select-option v-for="cat in categories" :key="cat.value" :value="cat.value">
                            {{ cat.label }}
                        </a-select-option>
                    </a-select>
                </a-form-item>

                <a-form-item label="基础模型" name="modelId" :rules="[{ required: true, message: '请选择或创建模型' }]">
                    <div class="model-selection-wrapper">
                        <a-auto-complete
                            v-model:value="formState.modelId"
                            :options="models"
                            placeholder="请选择已有模型或输入新模型ID (例如: openai/gpt-4o)"
                            :disabled="loading"
                            allowClear
                            class="model-select"
                            @select="handleSelectModelId"
                            @search="handleSearchModelId"
                            @change="handleChangeModelId"
                            :dropdownStyle="{ maxHeight: '100px', overflowY: 'auto' }" >
                            <template #option="{ value: modelValue, label: modelLabel }">
                                {{ modelLabel }}
                            </template>
                        </a-auto-complete>
                    </div>
                    <!-- <span class="text-red-500 text-sm" v-if="!isEnter && formState.modelId">已选择已有模型</span>
                    <span class="text-red-500 text-sm" v-else-if="isEnter">请输入新模型ID，例如：openai/gpt-4o</span> -->
                </a-form-item>

                <!-- <div v-if="isEnter"> -->
                <div>
                    <a-form-item label="API URL" name="url" :rules="[{ required: true, message: '请输入API URL' }]">
                        <a-input v-model:value="formState.url" />
                    </a-form-item>
                    <a-form-item label="API KEY" name="apiKey" :rules="[{ required: true, message: '请输入API KEY' }]"
                        :extra="isEdit ? '出于安全，密钥已脱敏显示；保持不动则不修改，输入新值则替换' : undefined">
                        <a-input v-model:value="formState.apiKey" />
                    </a-form-item>
                </div>
            </a-form>
        </a-spin>
    </a-modal>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed, nextTick } from 'vue';
import { message } from 'ant-design-vue';
import agent from '@/api/agent';

const props = defineProps<{
    visible: boolean;
    isEdit: boolean;
    currentItem?: any;
}>();

const emit = defineEmits(['update:visible', 'success']);
const okLoading = ref(false);
const formRef = ref();
const loading = ref(false);
const error = ref<string | null>(null);

const categories = [
    { value: 1, label: '大语言模型' },
    { value: 2, label: '向量模型' },
    { value: 3, label: '语音识别' },
    { value: 4, label: '语音合成' },
    { value: 5, label: '重排模型' },
    { value: 6, label: '视觉模型' },
    { value: 7, label: '图片生成' },
];

const models = ref<Array<{ value: string; label: string }>>([]); // 现有模型列表

const formState = reactive({
    id: '',
    modelId: '',
    type: '',
    url: '',
    apiKey: '',
    right: 1,
    description: ''
});

// 计算属性：判断当前 modelId 是否为“新输入”的（不在已有模型列表中）
const isEnter = computed(() => {
    // if (!formState.modelId) return false;
    // 检查 formState.modelId 是否精确匹配任何现有模型的 value 或 label
    // return !models.value.some(model => model.label === formState.modelId || model.value === formState.modelId);
});

const fetchBaseModels = async () => {
    loading.value = true;
    error.value = null;
    try {
        const response = await agent.model.basic();
        models.value = response.data.map(item => ({
            value: String(item),
            label: String(item)
        })) || [];
        console.log('获取基础模型成功:', models.value);
    } catch (err) {
        error.value = '获取基础模型失败，请稍后重试';
        message.error(error.value);
        console.error('获取基础模型出错:', err);
    } finally {
        loading.value = false;
    }
};

onMounted(() => {
    if (props.visible) {
        fetchBaseModels();
    }
});

watch(() => props.visible, async (val) => {
    if (val) {
        await nextTick();
        formRef.value?.clearValidate();

        if (models.value.length === 0) {
            await fetchBaseModels();
        }

        if (props.isEdit && props.currentItem) {
            formState.id = props.currentItem.id || '';
            formState.modelId = props.currentItem.modelId || '';
            formState.description = props.currentItem.description || '';
            formState.type = props.currentItem.type || '';
            formState.url = props.currentItem.endPoint || '';
            formState.apiKey = props.currentItem.apiKey || '';
            //formState.right = props.currentItem.right || 1;
        } else {
            formState.description = '';
            formState.modelId = '';
            formState.url = '';
            formState.apiKey = '';
            formState.type = '';
            //formState.right = 1;
        }
    }
});

// 对于 a-auto-complete，@search 用于输入变化，@select 用于实际选择。
const handleSearchModelId = (value: string) => {
    formState.modelId = value;
};

const handleSelectModelId = (value: string) => {
    formState.modelId = value;
};

const handleChangeModelId = (value: string) => {
    formState.modelId = value;
};

// a-auto-complete 清空事件，清空 modelId
const handleClearModelSelect = () => {
    formState.modelId = '';
    nextTick(() => {
        formRef.value?.clearValidate(['url', 'apiKey']);
    });
};


const handleOk = async () => {
    try {
        await formRef.value.validate();
    } catch (error) {
        message.error('请完整填写必填项');
        return;
    }
    okLoading.value = true;

    // 如果是新模型，需要额外验证 API 字段
    // if (isEnter.value && (!formState.url || !formState.apiKey)) {
    //     message.error('请输入API URL和API KEY');
    //     okLoading.value = false;
    //     return;
    // }

    if (!formState.url || !formState.apiKey) {
        message.error('请输入API URL和API KEY');
        okLoading.value = false;
        return;
    }

    try {
        const body = {
            id: formState.id,
            modelId: formState.modelId, 
            description: formState.description,
            type: formState.type,
            endPoint: formState.url,
            apiKey: formState.apiKey,
            //right: formState.right
        };

        if (props.isEdit) {
            await agent.model.update(body);
            message.success('模型编辑成功');
        } else {
            await agent.model.add(body);
            message.success('模型创建成功');
        }

        emit('success', body);
        emit('update:visible', false);
    } catch (error) {
        message.error(props.isEdit ? '模型编辑失败，请稍后重试' : '模型创建失败，请稍后重试');
        console.error(props.isEdit ? '编辑模型时出错:' : '创建模型时出错:', error);
    }finally {
        okLoading.value = false;
    }
};

const handleCancel = () => {
    emit('update:visible', false);
};
</script>

<style scoped lang="scss">
.text-red-500 {
    color: #717176;
}

.text-sm {
    font-size: 0.7rem;
}

.radio-group {
    display: flex;
    gap: 10px;
}

.radio-box {
    flex: 1;
    border: 1px solid #d9d9d9;
    border-radius: 4px;
    padding: 10px;
    cursor: pointer;
    transition: all 0.3s;

    &:hover {
        border-color: #1890ff;
    }

    &.ant-radio-wrapper-checked {
        border-color: #1890ff;
        background-color: #e6f7ff;
    }
}

.radio-item {
    display: flex;
    align-items: center;
    gap: 10px;

    .radio-item-text {
        margin-left: 5px;
        display: flex;
        flex-direction: column;

        .radio-item-desc {
            font-size: 12px;
            color: #8c8c8c;
        }
    }
}

.model-selection-wrapper {
    display: flex;
    align-items: center;
    gap: 10px;

    .model-select {
        flex-grow: 1;
    }
}
</style>