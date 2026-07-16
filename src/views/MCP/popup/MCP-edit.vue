<template>
    <a-modal
        :open="visible"
        :title="isEdit ? '编辑 MCP 服务器配置' : '新建 MCP 服务器配置'"
        @ok="handleOk"
        @cancel="handleCancel"
        :okButtonProps="{ loading: okLoading }"
        width="800px"
    >
        <a-spin :spinning="loading">
            <div class="modal-content">
                <a-form :model="formState" ref="formRef" layout="vertical">
                    <a-form-item label="备注（说明这个 MCP 是做什么的，供维护与 AI 查询展示）" name="remark">
                        <a-textarea
                            v-model:value="formState.remark"
                            :rows="2"
                            :maxlength="500"
                            show-count
                            placeholder="例如：高德地图 MCP，提供地理编码、路径规划等工具"
                        />
                    </a-form-item>
                    <a-form-item
                        label="完整的 MCP 服务器配置 (JSON 对象)"
                        name="mcpServersJsonString"
                        :rules="[{ required: true, message: '请输入完整的 JSON 配置' }]"
                    >
                        <a-textarea 
                            v-model:value="formState.mcpServersJsonString" 
                            :rows="15"
                            placeholder='支持 Cursor 完整格式或仅服务器 map，例如: { "mcpServers": { "My-MCP": { "type": "sse", "url": "..." } } }' 
                        />
                    </a-form-item>
                    <p v-if="isEdit" class="edit-tip">
                        编辑模式下仅更新当前这一个 MCP；若填写了多个服务器，仅第一个生效。
                    </p>
                </a-form>
            </div>
        </a-spin>
    </a-modal>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue';
import { message } from 'ant-design-vue';
import agent from '@/api/agent';

const props = defineProps<{
    visible: boolean;
    isEdit?: boolean;
    currentItem?: any;
}>();

const emit = defineEmits(['update:visible', 'success']);
const formRef = ref();
const okLoading = ref(false);
const loading = ref(false);

const DEFAULT_JSON = '{\n  "mcpServers": {\n    "My-MCP": {\n      "type": "sse",\n      "url": "https://example.com/sse"\n    }\n  }\n}';

const formState = reactive<{
    mcpServersJsonString: string;
    remark: string;
}>({
    mcpServersJsonString: DEFAULT_JSON,
    remark: '',
});

// 打开时按模式预填：编辑模式回填当前项的 metadata 与备注
watch(
    () => props.visible,
    (open) => {
        if (!open) return;
        if (props.isEdit && props.currentItem) {
            const item = props.currentItem;
            const name = item.name || 'My-MCP';
            const config = typeof item.metadata === 'object' && item.metadata
                ? { ...item.metadata }
                : {};
            delete (config as any).remark;
            formState.mcpServersJsonString = JSON.stringify({ mcpServers: { [name]: config } }, null, 2);
            formState.remark = item.remark || (item.metadata && item.metadata.remark) || '';
        } else {
            formState.mcpServersJsonString = DEFAULT_JSON;
            formState.remark = '';
        }
    },
    { immediate: true }
);

const handleOk = async () => {
    try {
        await formRef.value.validateFields();
    } catch (error) {
        message.error('请输入完整的 JSON 配置');
        return;
    }

    okLoading.value = true;

    try {
        const parsed = JSON.parse(formState.mcpServersJsonString);

        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
             throw new Error("Invalid JSON format: expected a JSON object.");
        }

        const servers = parsed.mcpServers ?? parsed;
        if (typeof servers !== 'object' || servers === null || Array.isArray(servers)) {
            throw new Error("Invalid JSON format: mcpServers must be an object.");
        }

        // 把备注注入到每个 server 配置（后端从 server 配置里读取 remark 字段）
        const remark = (formState.remark || '').trim();
        Object.keys(servers).forEach((key) => {
            const s = servers[key];
            if (s && typeof s === 'object') {
                s.remark = remark;
            }
        });

        const finalBody = { mcpServers: servers };

        if (props.isEdit && props.currentItem?.id) {
            await agent.mcp.update(props.currentItem.id, finalBody);
            message.success('更新成功');
        } else {
            await agent.mcp.add(finalBody);
            message.success('添加成功');
        }

        emit('success', finalBody);
        emit('update:visible', false);

    } catch (error) {
        message.error('JSON 格式错误，请检查输入是否为有效的 JSON 对象');
        console.error('处理数据时出错:', error);
    } finally {
        okLoading.value = false;
    }
};

const handleCancel = () => {
    emit('update:visible', false);
};
</script>

<style scoped>
.modal-content {
    max-height: 70vh;
    overflow-y: auto;
    padding-right: 12px;
}

.servers-container {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.edit-tip {
    margin: 4px 0 0;
    font-size: 12px;
    color: #8c8c8c;
}
</style>
