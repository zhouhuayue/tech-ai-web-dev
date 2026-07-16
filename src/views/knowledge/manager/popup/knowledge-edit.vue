<template>
    <a-modal :open="visible" :title="isEdit ? '编辑知识库' : '新建知识库'" @ok="handleOk" @cancel="handleCancel">
        <a-form :model="formState" layout="vertical">
            <a-form-item label="知识库名称" name="name" :rules="[{ required: true, message: '请输入知识库名称' }]">
                <a-input v-model:value="formState.name" placeholder="请输入知识库名称" />
            </a-form-item>
            <a-form-item label="知识库描述" name="description" :rules="[{ required: true, message: '请输入知识库描述' }]">
                <a-textarea v-model:value="formState.description" placeholder="描述知识库的内容，详尽的描述将帮助AI能深入理解该知识库的内容，能更准确的检索到内容，提高该知识库的命中率。" style="text-align: left;" />
            </a-form-item>
            <a-form-item label="向量模型" name="modelType" :rules="[{ required: true, message: '请选择向量模型' }]">
                <a-select v-model:value="formState.modelType" placeholder="请选择向量模型">
                    <a-select-option v-for="cat in categories" :key="cat.value" :value="cat.value">
                        {{ cat.label }}
                    </a-select-option>
                </a-select>
            </a-form-item>
            <a-form-item label="LLM模型" name="llmModelId" :rules="[{ required: true, message: '请选择LLM模型' }]">
                <a-select
                    v-model:value="formState.llmModelId"
                    placeholder="请选择大语言模型（问答/生成问题/摘要）"
                    :loading="llmLoading"
                    allow-clear
                    show-search
                    option-filter-prop="label"
                >
                    <a-select-option
                        v-for="m in llmModels"
                        :key="m.value"
                        :value="m.value"
                        :label="m.label"
                    >
                        {{ m.label }}
                    </a-select-option>
                </a-select>
            </a-form-item>
            <a-form-item label="选择类型" required>
                <a-radio-group v-model:value="formState.type" class="radio-group">
                    <a-radio :value="1" class="radio-box">
                        <div class="radio-item">
                            <div class="radio-item-text">
                                <div class="radio-item-name">通用型</div>
                                <div class="radio-item-desc">上传本地文档</div>
                            </div>
                        </div>
                    </a-radio>
                    <a-radio :value="2" class="radio-box">
                        <div class="radio-item">
                            <div class="radio-item-text">
                                <div class="radio-item-name">web站点</div>
                                <div class="radio-item-desc">同步web网站文本数据</div>
                            </div>
                        </div>
                    </a-radio>
                </a-radio-group>
            </a-form-item>
            <div v-if="formState.type == '2'">
                <a-form-item label="Web根地址" name="url" :rules="[{ required: true, message: '请输入 Web 根地址' }]">
                    <a-input v-model:value="formState.url" placeholder="请输入 Web 根地址" />
                </a-form-item>
                <a-form-item label="选择器" name="scope" :rules="[{ required: false, message: '默认为 body，可输入.classname/#idname/tagname' }]">
                    <a-input v-model:value="formState.scope" placeholder="默认为 body，可输入.classname/#idname/tagname" />
                </a-form-item>
            </div>
        </a-form>
    </a-modal>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue'
import { message } from 'ant-design-vue'
import api from '@/api/api';
import agent from '@/api/agent';

const props = defineProps<{
    visible: boolean
    isEdit: boolean
    currentItem?: any
}>()

const emit = defineEmits(['update:visible', 'success'])

const categories = [
    { value: 1, label: '向量模型1' },
    { value: 2, label: '向量模型2' },
]

const llmModels = ref<Array<{ value: string; label: string }>>([])
const llmLoading = ref(false)

const formState = reactive({
    name: '',
    description: '',
    modelType: '' as string | number,    //向量类型
    llmModelId: '' as string,            // LLM（Agent AIConfig.Id）
    type: '',    //通用型或者WEB型
    url: '', 
    scope: ''
})

async function loadLlmModels() {
    llmLoading.value = true
    try {
        const response = await agent.model.list({ type: 1, pageSize: 200 })
        const list = response?.data ?? response ?? []
        const rows = Array.isArray(list) ? list : (list.items ?? list.list ?? [])
        llmModels.value = (rows as any[])
            .filter((x) => Number(x.type) === 1 || x.type == null)
            .map((x) => ({
                value: String(x.id),
                label: x.description || x.modelId || x.id,
            }))
    } catch (e) {
        console.error('加载LLM模型失败:', e)
        message.error('加载大语言模型列表失败，请先在「模型管理」注册类型为大语言模型的模型')
        llmModels.value = []
    } finally {
        llmLoading.value = false
    }
}

watch(() => props.visible, (val) => {
    if (val) {
        loadLlmModels()
        if (props.isEdit && props.currentItem) {
            formState.name = props.currentItem.name
            formState.modelType = props.currentItem.modelType || ''
            formState.llmModelId = props.currentItem.llmModelId || ''
            formState.description = props.currentItem.description || ''
            formState.type = props.currentItem.type || ''
            formState.url = props.currentItem.url || ''
            formState.scope = props.currentItem.scope || ''
        } else {
            formState.name = ''
            formState.modelType = ''
            formState.llmModelId = ''
            formState.description = ''
            formState.type = ''
            formState.url = ''
            formState.scope = ''
        }
    } else if (!val) {
        formState.name = ''
        formState.modelType = ''
        formState.llmModelId = ''
        formState.description = ''
        formState.url = ''
        formState.scope = ''
    }
})

const handleOk = async () => {
    if (!formState.name ||!formState.modelType ||!formState.description || !formState.llmModelId) {
        message.error('请填写知识库名称、描述，并选择向量模型与LLM模型');
        return;
    }
    if (formState.type === '2' && (!formState.url ||!formState.scope)) {
        message.error('请填写 Web 根地址和选择器内容');
        return;
    }
    try {
        const body = {
            knowledgeBaseId: props.isEdit ? props.currentItem.knowledgeBaseId : '', 
            name: formState.name,
            description: formState.description,
            modelType: Number(formState.modelType),
            llmModelId: formState.llmModelId,
            type: formState.type == '2'? 2 : 1,
            url: formState.type == '2'? formState.url : '',
            scope: formState.type == '2'? formState.scope : ''
        };
        if (props.isEdit) {
            await api.updateKnowledgeBase(body); // 编辑时调用更新 API
            message.success('知识库编辑成功');
        } else {
            await api.createKnowledgeBase(body); // 创建时调用创建 API
            message.success('知识库创建成功');
        }
        emit('success', {
            name: formState.name,
            modelType: formState.modelType,
            llmModelId: formState.llmModelId,
            description: formState.description,
            selectedType: formState.type,
            url: formState.url,
            scope: formState.scope
        });
        emit('update:visible', false);
    } catch (error) {
        message.error(props.isEdit ? '知识库编辑失败，请稍后重试' : '知识库创建失败，请稍后重试');
        console.error(props.isEdit ? '编辑知识库时出错:' : '创建知识库时出错:', error);
    }
}

const handleCancel = () => {
    emit('update:visible', false)
}
</script>

<style scoped lang="scss">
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
</style>
