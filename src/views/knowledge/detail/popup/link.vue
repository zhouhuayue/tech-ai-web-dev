<template>
	<a-modal :open="visible" title="关联分段" @cancel="handleCancel" :confirmLoading="submitting" width="80vw"
		:footer="null">
		<a-layout class="link-container">
			<a-layout-sider width="300" class="link-sider">
				<a-input-search v-model:value="searchText" placeholder="搜索文档" style="margin-bottom: 16px"
					@search="handleSearch" allowClear />
				<a-menu v-model:selectedKeys="selectedDocKeys" mode="inline"
					:style="{ height: 'calc(100vh - 300px)', overflow: 'auto' }">
					<a-menu-item v-for="doc in filteredDocs" :key="doc.documentGuid" @click="handleDocSelect(doc)">
						<template #icon>
							<FileTextOutlined />
						</template>
						{{ doc.fileName }}
					</a-menu-item>
				</a-menu>
			</a-layout-sider>

			<a-layout-content class="link-content">
				<div class="content-header">
					<h3>{{ currentDoc?.fileName || '请选择文档' }}</h3>
					<a-space>
						<a-input-search v-model:value="segmentSearchText" placeholder="搜索分段内容" style="width: 200px"
							@search="handleSegmentSearch" allowClear />
						<a-button type="primary" @click="handleConfirm" :loading="submitting">
							确认关联
						</a-button>
					</a-space>
				</div>

				<div class="segments-container">
					<a-row :gutter="[16, 16]">
						<a-col :span="8" v-for="segment in filteredSegments" :key="segment.paragraphId">
							<a-card :class="['segment-card', { 'segment-selected': isSegmentSelected(segment.id) }]"
								:bordered="false">
								<div class="segment-header">
									<div class="segment-title">{{ segment.paragraphTitle || '未命名分段' }}</div>
									<a-checkbox :checked="isSegmentSelected(segment.paragraphId)"
										@change="() => handleSegmentSelect(segment)" />
								</div>
								<div class="segment-content">{{ segment.content }}</div>
								<div class="segment-footer">
									<span class="char-count">
										<FileTextOutlined />
										{{ segment.literalNumber }} 字符
									</span>
								</div>
							</a-card>
						</a-col>
					</a-row>

					<a-empty v-if="filteredSegments.length === 0" description="暂无分段内容">
						<template #image>
							<FileTextOutlined style="font-size: 48px; color: #bfbfbf;" />
						</template>
					</a-empty>
				</div>
			</a-layout-content>
		</a-layout>
	</a-modal>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { FileTextOutlined } from '@ant-design/icons-vue'
import api from '@/api/api'
import { useKnowledgeStore } from '@/stores/knowledgeStore';
import { message, Modal } from 'ant-design-vue'
import { defineProps } from 'vue';

const props = defineProps<{
	visible: boolean
	segments: any[]
	knowledgeId: string;
	selectedQuestionId: string
}>()

const emit = defineEmits<{
	(e: 'update:visible', value: boolean): void
	(e: 'confirm', value: { segmentIds: string[] }): void
}>()
const knowledgeStore = useKnowledgeStore();
const submitting = ref(false)
const searchText = ref('')
const segmentSearchText = ref('')
const selectedDocKeys = ref<string[]>([])
const selectedSegments = ref<any[]>([])
const docs = ref<any[]>([]) // 文档数据
const loading = ref(false) // 数据加载状态
const currentDoc = ref<any>(null) // 当前选中的文档
const currentKnowledge = knowledgeStore.getKnowledgeBase;




// 过滤后的文档列表
const filteredDocs = computed(() => {
	if (!searchText.value) return docs.value
	return docs.value.filter(doc =>
		doc.name.toLowerCase().includes(searchText.value.toLowerCase())
	)
})

// 过滤后的分段列表
const filteredSegments = computed(() => {
	if (!currentDoc.value) return []
	let segments = currentDoc.value.segments || []
	if (segmentSearchText.value) {
		segments = segments.filter(segment =>
			segment.content.toLowerCase().includes(segmentSearchText.value.toLowerCase())
		)
	}
	return segments
})

// 搜索文档
const handleSearch = (value: string) => {
	searchText.value = value
}

// 搜索分段
const handleSegmentSearch = (value: string) => {
	segmentSearchText.value = value
}

// 选择文档
const handleDocSelect = async (doc: any) => {
	selectedDocKeys.value = [doc.documentGuid	]
	segmentSearchText.value = ''
	loading.value = true
	try {
		const response = await api.getKnowledgeBaseFileSplit(doc.documentGuid		) // 获取文档段落
		currentDoc.value = { ...doc, segments: response.data }
	} catch (error) {
		console.error('获取文档段落数据失败:', error)
	} finally {
		loading.value = false
	}
}

// 判断分段是否被选中
const isSegmentSelected = (segmentId: string) => {
	return selectedSegments.value.some(segment => segment.paragraphId === segmentId)
}

// 选择或取消选择分段
const handleSegmentSelect = (segment: any) => {
	const index = selectedSegments.value.findIndex((s) => s.paragraphId === segment.paragraphId)
	if (index === -1) {
		selectedSegments.value.push(segment)
	} else {
		selectedSegments.value.splice(index, 1)
	}
}

// 确认关联
const handleConfirm = async () => {
    submitting.value = true;
    try {
        const segmentIds = selectedSegments.value.map(s => s.paragraphId);
        const body = {
            id: 0, 
            paragraphId: segmentIds.join(','), 
            questionsId: props.selectedQuestionId
        };
        await api.confirmAssociation(body);
        emit('confirm', { segmentIds });
        selectedSegments.value = [];
        emit('update:visible', false);
    } catch (error) {
        console.error('确认关联失败:', error);
    } finally {
        submitting.value = false;
    }
};

// 取消关联
const handleCancel = () => {
	selectedSegments.value = []
	selectedDocKeys.value = []
	searchText.value = ''
	segmentSearchText.value = ''
	currentDoc.value = null
	emit('update:visible', false)
}

const fetchDocs = async () => {
	loading.value = true
	try {
		let state = -1
		const body = {
			pageIndex: 1,
			pageSize: 10000,
			sortedBy: 'name',
			sortType: 'asc',
			knowledgeBaseId: props.knowledgeId,
			documentName: '',
			state: state
		}
		const response = await api.getKnowledgeBaseFiles(body)
		docs.value = response.data.pageList
	} catch (error) {
		console.error('获取知识库文件失败:', error)
		message.error('获取文档失败，请稍后重试')
	} finally {
		loading.value = false
	}
}

onMounted(() => {
	fetchDocs()
})
</script>

<style scoped lang="scss">
.link-container {
	background: #fff;
	height: calc(100vh - 200px);
	overflow: hidden;
	border-radius: 8px;
	box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);

	.link-sider {
		background: #fafafa;
		border-right: 1px solid #e8e8e8;
		padding: 16px;
		height: 100%;
		overflow: hidden;

		:deep(.ant-menu) {
			background: transparent;
			border-right: none;
		}

		:deep(.ant-menu-item) {
			margin: 4px 0;
			border-radius: 4px;

			&:hover {
				background: #e6f7ff;
			}

			&.ant-menu-item-selected {
				background: #e6f7ff;
				color: #1890ff;
			}
		}
	}

	.link-content {
		padding: 16px;
		height: 100%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		background: #fff;

		.content-header {
			display: flex;
			justify-content: space-between;
			align-items: center;
			margin-bottom: 8px;
			flex-shrink: 0;
			padding: 12px 16px;
			background: #fafafa;
			border-radius: 6px;
			border: 1px solid #f0f0f0;

			h3 {
				margin: 0;
				color: #1f2329;
				font-weight: 500;
			}
		}

		.segments-container {
			flex: 1;
			overflow-y: auto;
			padding: 8px;
			margin-top: 12px;
			background: #fafafa;
			border-radius: 6px;

			&::-webkit-scrollbar {
				width: 6px;
			}

			&::-webkit-scrollbar-thumb {
				background-color: #d9d9d9;
				border-radius: 3px;
			}

			&::-webkit-scrollbar-track {
				background-color: #f0f0f0;
			}
		}

		.segment-card {
			height: 100%;
			transition: all 0.3s;
			position: relative;
			background: #fff;
			border-radius: 6px;
			border: 1px solid #f0f0f0;

			&:hover {
				transform: translateY(-4px);
				box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
				border-color: #91d5ff;
			}

			&.segment-selected {
				border: 1px solid #1890ff;
				background: #e6f7ff;
			}

			.segment-header {
				display: flex;
				justify-content: space-between;
				align-items: center;
				margin-bottom: 8px;
				padding-bottom: 8px;
				border-bottom: 1px solid #f0f0f0;
			}

			.segment-title {
				font-size: 14px;
				font-weight: 500;
				color: #1f2329;
			}

			.segment-content {
				margin-bottom: 12px;
				display: -webkit-box;
				-webkit-line-clamp: 3;
				-webkit-box-orient: vertical;
				overflow: hidden;
				text-overflow: ellipsis;
				height: 60px;
				color: #262626;
				line-height: 1.6;
			}

			.segment-footer {
				display: flex;
				justify-content: space-between;
				align-items: center;
				padding-top: 8px;
				border-top: 1px dashed #f0f0f0;

				.char-count {
					color: #8c8c8c;
					font-size: 12px;
					display: flex;
					align-items: center;
					gap: 4px;

					.anticon {
						color: #bfbfbf;
					}
				}
			}
		}
	}
}
</style>