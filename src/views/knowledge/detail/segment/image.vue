<template>
	<a-layout class="document-container">
		<a-layout-header class="document-header">
			<a-page-header :title="route.params.name" @back="goBack">
				</a-page-header>
		</a-layout-header>

		<a-layout-content class="document-content">
			<div v-if="imageUrl" class="image-display-area">
				<img :src="imageUrl" :alt="(route.params.name as string) || '展示图片'" class="responsive-image" />
			</div>
			<a-empty v-else description="图片加载中或无图片" class="empty-image-state" />
		</a-layout-content>
		
	</a-layout>
</template>

<script setup lang="ts">
import { resolveKnowledgeStaticUrl } from '@/utils/knowledgeFileUrl'
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message } from 'ant-design-vue'

const route = useRoute()
const router = useRouter()
const imageUrl = ref<string | null>(null)

const goBack = () => {
	router.back()
}

onMounted(() => {
    try {
        // 优先 query.src（完整签名 URL）；兼容旧路由 path 参数
        const raw =
            (typeof route.query.src === "string" && route.query.src) ||
            (typeof route.params.storedPath === "string" && route.params.storedPath) ||
            "";
        const url = resolveKnowledgeStaticUrl(raw);
        if (url) {
            imageUrl.value = url;
        } else {
            message.error('加载图片失败，请稍后重试');
            imageUrl.value = null;
        }
    } catch {
        message.error('加载图片时发生错误，请稍后重试');
        imageUrl.value = null;
    }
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
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: calc(100vh - 64px);
		overflow: auto;
	}

	.image-display-area {
		max-width: 100%;
		max-height: 100%;
		display: flex;
		justify-content: center;
		align-items: center;
	}

	.responsive-image {
		max-width: 90%;
		max-height: 90%;
		display: block;
		object-fit: contain;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
		border-radius: 8px;
	}

	.empty-image-state {
		padding: 50px;
		color: #999;
	}
}
</style>
