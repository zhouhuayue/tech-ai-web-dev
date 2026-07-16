<template>
	<a-card class="questions-container" :bordered="false">
		<template #title>
			<a-space style="width: 100%; justify-content: space-between;">
				<a-space>
					<a-button type="primary" @click="showCreateModal">
						<template #icon>
							<PlusOutlined />
						</template>
						新建问题
					</a-button>
					<a-button danger :disabled="selectedRowKeys.length === 0" @click="handleBatchDelete">
						<template #icon>
							<DeleteOutlined />
						</template>
						批量删除
					</a-button>
				</a-space>
			</a-space>
		</template>

		<a-table :columns="columns" :data-source="questions" rowKey="questionsId"
			:row-selection="{ selectedRowKeys, onChange: onSelectChange }" :pagination="pagination" :loading="loading"
			@change="handleTableChange">
			<template #bodyCell="{ column, record }">
				<template v-if="column.key === 'content'">
					<div class="question-content" @click="handleDetail(record)">{{ record.content }}</div>
				</template>
				<template v-else-if="column.key === 'paragraphNumber'">
					<a-tag v-if="(record.paragraphNumber ?? 0) > 0" color="blue">
						{{ record.paragraphNumber }} 段
					</a-tag>
					<span v-else style="color: #999">未关联</span>
				</template>
				<template v-if="column.key === 'action'">
					<a-dropdown>
						<a-button type="text">
							<template #icon>
								<MoreOutlined />
							</template>
						</a-button>
						<template #overlay>
							<a-menu>
								<a-menu-item key="edit" @click="handleLinkSegments(record)">
									<template #icon>
										<EditOutlined />
									</template>
									关联分段
								</a-menu-item>
								<a-menu-item key="delete" @click="handleDelete(record)">
									<template #icon>
										<DeleteOutlined />
									</template>
									删除
								</a-menu-item>
							</a-menu>
						</template>
					</a-dropdown>
				</template>
			</template>
		</a-table>

		<CreateQuestion :visible="createModalVisible" @confirm="handleCreateConfirm" :width="800"
			@update:visible="(val) => createModalVisible = val" />

		<LinkSegments :visible="linkModalVisible" :segments="segments" @confirm="handleLinkConfirm" :knowledge-id="props.knowledgeId"
			:selectedQuestionId="selectedQuestionId" @update:visible="(val) => linkModalVisible = val" />

		<QuestionDetail ref="questionDetailRef" :visible="questionDetailVisible" @close="closeQuestionDetail" />
	</a-card>
</template>

<script setup lang="ts">
import api from '@/api/api'
import { ref, reactive } from 'vue'
import { message, Modal } from 'ant-design-vue'
import type { TablePaginationConfig } from 'ant-design-vue'
import { PlusOutlined, DeleteOutlined, MoreOutlined, EditOutlined } from '@ant-design/icons-vue'
import { questionColumns } from '../config'
import CreateQuestion from '../popup/create.vue'
import LinkSegments from '../popup/link.vue'
import QuestionDetail from '../popup/QuestionDetail.vue'
import { useKnowledgeStore } from '@/stores/knowledgeStore';
import { onMounted } from 'vue';
import { defineProps } from 'vue';

const props = defineProps<{
  knowledgeId: string;
}>();

const knowledgeStore = useKnowledgeStore();
const currentKnowledge = knowledgeStore.getKnowledgeBase;
const loading = ref(false)
const questions = ref<any[]>([
	// {'content': '问题1',
	// 'questionsId': '1',
	// 'paragraphNumber': 1,}
])
const selectedRowKeys = ref<string[]>([])
const createModalVisible = ref(false)
const linkModalVisible = ref(false)
const selectedQuestionId = ref<string>('')
const questionDetailVisible = ref(false)
const questionDetailRef = ref<InstanceType<typeof QuestionDetail>>()

const pagination = ref<TablePaginationConfig>({
	total: 0,
	current: 1,
	pageSize: 10,
	showSizeChanger: true,
	showQuickJumper: true
})

const segments = ref<any[]>([])

const columns = questionColumns

const closeQuestionDetail = () => {
	questionDetailVisible.value = false
}

const showCreateModal = () => {
	createModalVisible.value = true
}
const handleLinkSegments = (record) => {
	selectedQuestionId.value = record.questionsId
	linkModalVisible.value = true
}

const handleCreateConfirm = async (data: { content: string }) => {
	try {
		const questionBody = {
			KnowledgeBaseId: props.knowledgeId,
			content: data.content,
			paragraphNumber: 1,
		};
		const response = await api.createQuestion(questionBody);
		if (response.code == 200) {
			message.success('创建成功');
			await fetchQuestions()
		}
	} catch (error) {
		console.error('生成问题时出错:', error);
		message.error('生成问题失败，请稍后重试');
	}
}

const handleLinkConfirm = async (data: { segmentIds: string[] }) => {
	// TODO: 处理关联分段
	message.success('关联成功')
}

const handleDetail = (record) => {
	questionDetailVisible.value = true;
	questionDetailRef.value.setQuestion(record)
}

const handleBatchDelete = () => {
	Modal.confirm({
		title: '确认删除',
		content: `确定要删除选中的 ${selectedRowKeys.value.length} 个文档吗？`,
		okText: '确定',
		cancelText: '取消',
		onOk: async () => {
			try {
				// 调用批量删除方法
				await api.deleteQuestionsBatch(selectedRowKeys.value)
				// 从本地数据中移除已删除的记录
				questions.value = questions.value.filter(
					(doc) => !selectedRowKeys.value.includes(doc.questionsId)
				)
				message.success('删除成功')
				selectedRowKeys.value = [] // 清空选中的文件 ID
				await fetchQuestions()
			} catch (error) {
				console.error('批量删除文件时出错:', error)
				message.error('删除失败，请稍后重试')
			}
		}
	})
}

const handleDelete = async (record: any) => {
	Modal.confirm({
		title: '确认删除',
		content: `确定要删除问题"${record.content}"吗？`,
		okText: '确定',
		cancelText: '取消',
		onOk: async () => {
			try {
				const documentIdsArray = [record.questionsId];
				await api.deleteQuestionsBatch(documentIdsArray);
				const index = questions.value.findIndex(item => item.questionsId === record.questionsId);
				if (index !== -1) {
					questions.value.splice(index, 1);
				}
				message.success('删除成功');
				await fetchQuestions()
			} catch (error) {
				console.error('删除文件时出错:', error);
				message.error('删除失败，请稍后重试');
			}
		}
	})
}

const onSelectChange = (keys: string[]) => {
	selectedRowKeys.value = keys
}

const handleTableChange = async (pag: TablePaginationConfig) => {
	pagination.value = pag
	await fetchQuestions()
}

const fetchQuestions = async () => {
	loading.value = true
	try {
		const body = {
			pageIndex: pagination.value.current,
			pageSize: pagination.value.pageSize,
			sortedBy: 'name',
			sortType: 'asc',
			knowledgeBaseId: props.knowledgeId,
		}
		const response = await api.getQuestionList(body)
		questions.value = response.data.pageList
		pagination.value.total = response.data.totalCount
	} catch (error) {
		console.error('获取知识库问题失败:', error)
		message.error('获取问题失败，请稍后重试')
	} finally {
		loading.value = false
	}
}

onMounted(async () => {
	fetchQuestions()
})

</script>

<style scoped lang="scss">
.questions-container {
	.questions-header {
		margin-bottom: 16px;
	}

	.question-content {
		max-width: 500px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		cursor: pointer;
		color: inherit;
		
	}

	.question-content:hover {
		color: blue;
	}

	.segment-content {
		max-width: 400px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
}
</style>
