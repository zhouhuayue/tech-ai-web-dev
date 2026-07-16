<template>
	<a-layout class="document-container">
		<a-layout-header class="document-header">
			<a-page-header :title="route.params.name" :sub-title="`共 ${segments.length} 个分段`" @back="goBack">
				<template #extra>
					<a-space>
						<a-button type="primary" :loading="generating" @click="handleGenerateSegments">
							<template #icon>
								<ScissorOutlined />
							</template>
							{{ segments.length ? '重新分段' : '生成分段' }}
						</a-button>
						<a-button @click="handleCreate">
							<template #icon>
								<PlusOutlined />
							</template>
							新建分段
						</a-button>
					</a-space>
				</template>
			</a-page-header>
		</a-layout-header>

		<a-layout-content class="document-content">
			<a-spin :spinning="generating || loading">
			<a-row :gutter="[16, 16]">
				<a-col :xs="24" :sm="12" :md="8" :lg="6" v-for="segment in filteredSegments" :key="segment.paragraphId">
					<a-card class="segment-card" :bordered="false">
						<template #extra>
							<a-switch v-model:checked="segment.paragraphStatus"
								@change="(checked: boolean) => handleStatusChange(segment, checked)" />
						</template>
						<template #title>
							<div class="segment-title">{{ segment.paragraphTitle }}</div>
						</template>
						<a-image
							v-if="segment.mediaPath"
							:src="resolveKnowledgeStaticUrl(segment.mediaPath)"
							:height="120"
							style="border-radius: 6px; margin-bottom: 8px; object-fit: contain"
						/>
						<div class="segment-content">{{ segment.content }}</div>
						<div class="segment-footer">
							<div class="char-count">
								<FileTextOutlined />
								{{ segment.literalNumber }} 字符
							</div>
							<a-dropdown>
								<a-button type="text">
									<template #icon>
										<MoreOutlined />
									</template>
								</a-button>
								<template #overlay>
									<a-menu>
										<a-menu-item key="edit" @click="handleEdit(segment)">
											<template #icon>
												<EditOutlined />
											</template>
											编辑
										</a-menu-item>
										<a-menu-item key="delete" @click="handleDelete(segment)">
											<template #icon>
												<DeleteOutlined />
											</template>
											删除
										</a-menu-item>
									</a-menu>
								</template>
							</a-dropdown>
						</div>
					</a-card>
				</a-col>
			</a-row>

			<a-empty v-if="!loading && !generating && filteredSegments.length === 0" description="暂无分段内容，请点击「生成分段」解析文档">
				<template #image>
					<FileTextOutlined style="font-size: 48px; color: #bfbfbf;" />
				</template>
				<a-button type="primary" :loading="generating" @click="handleGenerateSegments">
					<template #icon>
						<ScissorOutlined />
					</template>
					生成分段
				</a-button>
			</a-empty>
			</a-spin>
		</a-layout-content>

		<!-- 编辑分段弹窗 -->
		<a-modal v-model:open="editModalVisible" :title="isEdit ? '编辑分段' : '新建分段'" @ok="handleEditConfirm"
			:confirmLoading="submitting">
			<a-form :model="segmentForm" :rules="rules" ref="formRef">
				<a-form-item label="分段名称" name="paragraphTitle">
					<a-input v-model:value="segmentForm.paragraphTitle" placeholder="请输入分段名称" />
				</a-form-item>
				<a-form-item label="分段内容" name="content">
					<a-textarea v-model:value="segmentForm.content" :rows="6" placeholder="请输入分段内容" />
				</a-form-item>
			</a-form>
		</a-modal>
	</a-layout>
</template>

<script setup lang="ts">
import api from '@/api/api'
import { resolveKnowledgeStaticUrl } from '@/utils/knowledgeFileUrl'
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message, Modal } from 'ant-design-vue'
import type { FormInstance } from 'ant-design-vue'
import {
	FileTextOutlined,
	MoreOutlined,
	EditOutlined,
	DeleteOutlined,
	ScissorOutlined,
	PlusOutlined,
} from '@ant-design/icons-vue'

const route = useRoute()
const router = useRouter()
const documentGuid = ref(route.params.documentGuid as string)

const searchText = ref('')
const editModalVisible = ref(false)
const submitting = ref(false)
const loading = ref(false)
const generating = ref(false)
const isEdit = ref(false)
const currentSegment = ref<any>(null)
const formRef = ref<FormInstance>()
const segmentForm = reactive({
	paragraphTitle: '',
	content: '',
	literalNumber: 0,
})

const rules = {
	paragraphTitle: [
		{ required: true, message: '请输入分段名称', trigger: 'blur' },
		{ min: 2, message: '分段名称不能少于2个字符', trigger: 'blur' }
	],
	content: [
		{ required: true, message: '请输入分段内容', trigger: 'blur' },
		{ min: 10, message: '分段内容不能少于10个字符', trigger: 'blur' }
	]
}

const segments = ref<any[]>([])

const filteredSegments = computed(() => {
	if (!searchText.value) return segments.value
	return segments.value.filter(segment =>
		(segment.paragraphTitle || segment.name || '')
			.toLowerCase()
			.includes(searchText.value.toLowerCase())
	)
})

const goBack = () => {
	router.back()
}

const handleSearch = (value: string) => {
	searchText.value = value
}

const handleCreate = () => {
	isEdit.value = false
	currentSegment.value = null
	segmentForm.paragraphTitle = ''
	segmentForm.content = ''
	segmentForm.literalNumber = 0
	editModalVisible.value = true
}

/** 调用 preview 解析分块，再逐段 crate 落库（与上传流「分段」同一套接口） */
const runGenerateSegments = async () => {
	generating.value = true
	const hide = message.loading('正在解析并生成分段…', 0)
	try {
		const previewRes: any = await api.getSegments({
			documentId: [documentGuid.value],
			paragraphType: 0,
			tag: [],
			max_length: 0,
			dataCleansing: true,
		})
		const previewList = (previewRes?.data ?? []) as any[]
		if (!previewList.length) {
			message.warning('未能生成分段，请确认文档格式是否支持解析')
			return
		}

		// 重新分段：先清掉旧段落，避免重复堆积
		if (segments.value.length) {
			const oldIds = segments.value
				.map((s) => s.paragraphId)
				.filter(Boolean)
			if (oldIds.length) {
				await api.batchDeleteParagraphs(oldIds)
			}
		}

		for (const segment of previewList) {
			await api.createParagraph({
				documentId: documentGuid.value,
				paragraphTitle: segment.paragraphTitle || '',
				content: segment.content || '',
				literalNumber: segment.literalNumber || 0,
				paragraphStatus: segment.paragraphStatus ?? true,
				sectionBreadcrumb: segment.sectionBreadcrumb ?? '',
				embeddingModality: segment.embeddingModality ?? 'text',
				mediaPath: segment.mediaPath ?? null,
				sourceImageBase64: segment.sourceImageBase64 ?? null,
			})
		}

		message.success(`分段完成，共 ${previewList.length} 段`)
		await fetchParagraphs()
	} catch (error: any) {
		console.error('生成分段失败:', error)
		message.error(error?.message || '生成分段失败，请稍后重试')
	} finally {
		hide()
		generating.value = false
	}
}

const handleGenerateSegments = () => {
	if (segments.value.length) {
		Modal.confirm({
			title: '重新分段',
			content: '将清除当前已有分段并重新解析文档，是否继续？',
			okText: '确定',
			cancelText: '取消',
			onOk: () => runGenerateSegments(),
		})
		return
	}
	void runGenerateSegments()
}

const handleStatusChange = async (record: any, checked: boolean) => {
	let state = checked
	try {
		const body = {
			paragraphId: record.paragraphId,
			paragraphStatus: state,
			paragraphTitle: record.paragraphTitle,
			content: record.content,
		}
		await api.updateParagraph(body)
		message.success(`${checked ? '启用' : '禁用'}成功`)
		await fetchParagraphs()
	} catch (error) {
		console.error('修改启用状态失败:', error)
		message.error('修改启用状态失败，请稍后重试')
	}
}

const handleEdit = (segment: any) => {
	isEdit.value = true
	currentSegment.value = segment
	segmentForm.paragraphTitle = segment.paragraphTitle
	segmentForm.content = segment.content
	segmentForm.literalNumber = segment.literalNumber
	editModalVisible.value = true
}

const handleDelete = (segment: any) => {
	Modal.confirm({
		title: '确认删除',
		content: `确定要删除分段 "${segment.paragraphTitle}" 吗？`,
		okText: '确定',
		cancelText: '取消',
		onOk: async () => {
			try {
				await api.batchDeleteParagraphs([segment.paragraphId])
				const index = segments.value.findIndex(item => item.paragraphId === segment.paragraphId)
				if (index !== -1) {
					segments.value.splice(index, 1)
					message.success('删除成功')
				}
			} catch (error) {
				console.error('删除分段失败:', error)
				message.error('删除分段失败，请稍后重试')
			}
		}
	})
}

const handleEditConfirm = async () => {
	try {
		await formRef.value?.validate()
		submitting.value = true

		if (isEdit.value) {
			const body = {
				paragraphId: currentSegment.value.paragraphId,
				paragraphTitle: segmentForm.paragraphTitle,
				content: segmentForm.content,
				paragraphStatus: currentSegment.value.paragraphStatus
			}
			await api.updateParagraph(body)
			message.success('修改成功')
			await fetchParagraphs()
		} else {
			const body = {
				documentId: documentGuid.value,
				paragraphTitle: segmentForm.paragraphTitle,
				content: segmentForm.content
			}
			await api.createParagraph(body)
			message.success('创建成功')
			await fetchParagraphs()
		}

		editModalVisible.value = false
	} catch (error) {
		console.error('验证失败:', error)
	} finally {
		submitting.value = false
	}
}

const fetchParagraphs = async () => {
	loading.value = true
	try {
		const body = {
			pageIndex: 1,
			pageSize: 10000,
			sortedBy: "string",
			sortType: "string",
			documentId: documentGuid.value
		}
		const response = await api.getParagraphList(body)
		segments.value = Array.isArray(response.data) ? response.data : []
	} catch (error) {
		console.error('获取知识库文件分段失败:', error)
		message.error('获取分段列表失败')
	} finally {
		loading.value = false
	}
}

onMounted(async () => {
	await fetchParagraphs()
});
</script>

<style scoped lang="scss">
.document-container {
	min-height: 100vh;
	background: #f5f7fa;

	.document-header {
		background: #fff;
		padding: 0;
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);

		:deep(.ant-page-header) {
			padding: 16px 24px;
		}
	}

	.document-content {
		padding: 24px;
	}

	.segment-card {
		height: 100%;
		transition: all 0.3s;
		border-radius: 8px;
		overflow: hidden;

		&:hover {
			transform: translateY(-4px);
			box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
		}

		.segment-title {
			font-size: 16px;
			font-weight: 500;
			color: #1f2329;
			margin-bottom: 8px;
		}

		.segment-content {
			color: #595959;
			margin-bottom: 16px;
			display: -webkit-box;
			// -webkit-line-clamp: 4;
			// -webkit-box-orient: vertical;
			overflow: hidden;
			text-overflow: ellipsis;
			height: 80px;
		}

		.segment-footer {
			display: flex;
			justify-content: space-between;
			align-items: center;
			margin-top: 8px;

			.char-count {
				color: #8c8c8c;
				font-size: 12px;
				display: flex;
				align-items: center;
				gap: 4px;
			}
		}
	}
}
</style>
