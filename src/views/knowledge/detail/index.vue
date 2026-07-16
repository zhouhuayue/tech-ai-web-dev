<template>
	<a-layout class="knowledge-detail">
		<a-layout-sider width="240" class="detail-sider">
			<div class="sider-header">
				<a-button type="link" @click="goBack">
					<template #icon><ArrowLeftOutlined /></template>
				</a-button>
				<h2 class="knowledge-title">{{ route.params.name }}</h2>
			</div>
			<a-menu
				v-model:selectedKeys="selectedKeys"
				mode="inline"
				:style="{ borderRight: 0 }"
			>
				<a-menu-item key="overview">
					<template #icon><DashboardOutlined /></template>
					概览
				</a-menu-item>
				<a-menu-item key="documents">
					<template #icon><FileTextOutlined /></template>
					文档
				</a-menu-item>
				<a-menu-item key="ask">
					<template #icon><MessageOutlined /></template>
					知识问答
				</a-menu-item>
				<a-menu-item key="questions">
					<template #icon><QuestionCircleOutlined /></template>
					问题
				</a-menu-item>
				<a-menu-item key="hybrid-search">
					<template #icon><SearchOutlined /></template>
					混合检索
				</a-menu-item>
				<a-menu-item key="eval">
					<template #icon><ExperimentOutlined /></template>
					检索评测
				</a-menu-item>
				<a-menu-item key="hybrid-graph">
					<template #icon><ApartmentOutlined /></template>
					图谱
				</a-menu-item>
			</a-menu>
		</a-layout-sider>
		<a-layout-content class="detail-content">
			<overview v-if="selectedKeys[0] === 'overview'" :knowledge-id="knowledgeBaseId" />
			<documents
				v-if="selectedKeys[0] === 'documents'"
				:knowledge-id="knowledgeBaseId"
				@goto-questions="selectedKeys = ['questions']"
			/>
			<knowledge-ask v-if="selectedKeys[0] === 'ask'" :knowledge-base-name="knowledgeBaseName" />
			<questions v-if="selectedKeys[0] === 'questions'" :knowledge-id="knowledgeBaseId" />
			<hybrid-search
				v-if="selectedKeys[0] === 'hybrid-search'"
				:knowledge-base-name="knowledgeBaseName"
			/>
			<retrieval-eval v-if="selectedKeys[0] === 'eval'" :knowledge-id="knowledgeBaseId" />
			<hybrid-graph
				v-else-if="selectedKeys[0] === 'hybrid-graph'"
				:knowledge-base-id="knowledgeBaseId"
				:knowledge-base-name="knowledgeBaseName"
			/>
		</a-layout-content>
	</a-layout>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useKnowledgeStore } from '@/stores/knowledgeStore'
import { ArrowLeftOutlined, FileTextOutlined, QuestionCircleOutlined, SearchOutlined, ApartmentOutlined, DashboardOutlined, MessageOutlined, ExperimentOutlined } from '@ant-design/icons-vue'
import Documents from './components/documents.vue'
import Questions from './components/questions.vue'
import HybridSearch from './components/hybrid-search.vue'
import HybridGraph from './components/hybrid-graph.vue'
import Overview from './components/overview.vue'
import KnowledgeAsk from './components/knowledge-ask.vue'
import RetrievalEval from './components/retrieval-eval.vue'

const route = useRoute()
const router = useRouter()
const knowledgeStore = useKnowledgeStore()

const knowledgeBaseId = ref(route.params.knowledgeBaseId as string)
/** 与后端 HybridSearch / Milvus 集合一致，使用路由中的知识库名称 */
const knowledgeBaseName = ref(String(route.params.name ?? ''))
const selectedKeys = ref<string[]>(['overview'])

watch(
	() => route.params,
	(p) => {
		knowledgeBaseId.value = String(p.knowledgeBaseId ?? '')
		let name = String(p.name ?? '')
		try {
			name = decodeURIComponent(name)
		} catch {
			/* keep raw */
		}
		knowledgeBaseName.value = name
		knowledgeStore.setKnowledgeBase({
			name: knowledgeBaseName.value,
			knowledgeBaseId: knowledgeBaseId.value,
		})
	},
	{ immediate: true }
)

const goBack = () => {
	router.back()
}

</script>

<style scoped lang="scss">
@use "@/styles/brand.scss" as brand;

.knowledge-detail {
	min-height: 100vh;
	background: linear-gradient(135deg, #f4f6ff 0%, #eef1fb 50%, #f7f0fc 100%);

	.detail-sider {
		background: rgba(255, 255, 255, 0.85);
		backdrop-filter: blur(12px);
		border-right: 1px solid rgba(99, 102, 241, 0.12);

		.sider-header {
			padding: 16px;
			border-bottom: 1px solid rgba(99, 102, 241, 0.12);

			.knowledge-title {
                display: inline-block;
				margin: 8px 0 0;
				font-size: 16px;
				font-weight: 700;
				@include brand.grad-text;
			}
		}
	}

	.detail-content {
		padding: 24px;
		background: transparent;
	}
}
</style>
