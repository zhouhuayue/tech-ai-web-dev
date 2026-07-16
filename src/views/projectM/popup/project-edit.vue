<template>
    <a-modal :open="visible" :title="isEdit ? '编辑应用' : '新建应用'" @ok="handleOk" @cancel="handleCancel">
        <a-form :model="formState" layout="vertical">
            <a-form-item label="应用名称" name="name" :rules="[{ required: true, message: '请输入应用名称' }]">
                <a-input v-model:value="formState.name" placeholder="请输入应用名称" />
            </a-form-item>
            <a-form-item label="应用描述" name="description" :rules="[{ required: true, message: '请输入应用描述' }]">
                <a-textarea v-model:value="formState.description" placeholder="描述应用的内容" style="text-align: left;" />
            </a-form-item>
        </a-form>
    </a-modal>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue'
import { message } from 'ant-design-vue'
import agent from '@/api/agent';

const props = defineProps<{
    visible: boolean
    isEdit: boolean
    currentItem?: any
}>()

const emit = defineEmits(['update:visible', 'success'])

const formState = reactive({
    name: '',
    description: '',
})

watch(() => props.visible, (val) => {
    if (val && props.isEdit && props.currentItem) {
        formState.name = props.currentItem.name
        formState.description = props.currentItem.description || ''
    } else if (!val) {
        formState.name = ''
        formState.description = ''
    }
})

const handleOk = async () => {
    try {
        const type = props.currentItem?.type || 1;
        if (props.isEdit) {
            await agent.project.update(
                props.currentItem.projectId,
                formState.name,
                formState.description,
                type
            );
            message.success('应用编辑成功');
        } else {
            const porjectID = await agent.project.create(
                formState.name,
                formState.description,
                type
            );
            await agent.workflow.create(porjectID.data);
            message.success('应用创建成功');
        }
        emit('success', {
            name: formState.name,
            description: formState.description,
        });
        emit('update:visible', false);
    } catch (error) {
        message.error(props.isEdit ? '应用编辑失败，请稍后重试' : '应用创建失败，请稍后重试');
        console.error(props.isEdit ? '编辑应用时出错:' : '创建应用时出错:', error);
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

    &.ant-radio-checked {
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