<template>
    <a-modal :open="visible" :title="getModalTitle"
        @ok="handleConfirm" @cancel="handleCancel" :confirmLoading="submitting">
        <a-form :model="form" :rules="rules" ref="formRef">
            <a-form-item label="问题内容" name="content">
                <a-textarea v-model:value="form.content" :rows="16" placeholder="请输入问题内容" />
            </a-form-item>
        </a-form>
    </a-modal>
</template>

<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue'
import type { FormInstance } from 'ant-design-vue'

const props = defineProps<{
    visible: boolean
    editQuestion?: { content: string }
}>()

const emit = defineEmits<{
    (e: 'update:visible', value: boolean): void
    (e: 'confirm', value: { content: string }, isEdit: boolean): void
}>()

const formRef = ref<FormInstance>()
const submitting = ref(false)

const form = reactive({
    content: ''
})

const rules = {
    content: [
        { required: true, message: '请输入问题内容', trigger: 'blur' },
        { min: 5, message: '问题内容不能少于5个字符', trigger: 'blur' }
    ]
}

// 监听 visible 和 editQuestion 的变化
watch([() => props.visible, () => props.editQuestion], () => {
    if (props.visible && props.editQuestion) {
        form.content = props.editQuestion.content
    } else if (props.visible && !props.editQuestion) {
        form.content = ''
    }
})

const getModalTitle = computed(() => {
    return props.editQuestion ? '编辑问题' : '新建问题'
})

const handleCancel = () => {
    form.content = ''
    emit('update:visible', false)
}

const handleConfirm = async () => {
    try {
        await formRef.value?.validate()
        submitting.value = true
        const isEdit = !!props.editQuestion
        emit('confirm', { content: form.content }, isEdit)
        form.content = ''
        emit('update:visible', false)
    } catch (error) {
        console.error('Validation failed:', error)
    } finally {
        submitting.value = false
    }
}
</script>    