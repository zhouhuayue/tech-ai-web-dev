<template>
  <div class="module-nav">
    <button class="module-nav__home" title="返回首页" @click="goHome">
      <HomeOutlined />
      <span>首页</span>
    </button>
    <span class="module-nav__divider"></span>
    <nav class="module-nav__list">
      <button
        v-for="m in modules"
        :key="m.name"
        type="button"
        class="module-nav__item"
        :class="{ active: isActive(m.name) }"
        @click="go(m.name)"
      >
        <component :is="m.icon" class="module-nav__icon" />
        <span>{{ m.label }}</span>
      </button>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { useRouter, useRoute } from "vue-router";
import {
  HomeOutlined,
  AppstoreOutlined,
  DatabaseOutlined,
  RobotOutlined,
  ApiOutlined,
} from "@ant-design/icons-vue";

const router = useRouter();
const route = useRoute();

const modules = [
  { name: "chat", label: "对话", icon: AppstoreOutlined, path: "/chat" },
  { name: "project-manager", label: "应用", icon: AppstoreOutlined, path: "/project" },
  { name: "knowledge-manager", label: "知识库", icon: DatabaseOutlined, path: "/knowledge" },
  { name: "model-manager", label: "模型", icon: RobotOutlined, path: "/model" },
  { name: "MCP", label: "MCP", icon: ApiOutlined, path: "/MCP" },
];

const isActive = (name: string) => route.name === name;

const go = (name: string) => {
  if (route.name === name) return;
  const target = modules.find((m) => m.name === name);
  if (target) router.push(target.path);
};

const goHome = () => router.push("/home");
</script>

<style scoped>
.module-nav {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(99, 102, 241, 0.14);
  backdrop-filter: blur(8px);
}

.module-nav__home {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #4f46e5;
  background: rgba(99, 102, 241, 0.1);
  border: none;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.22s ease;
}
.module-nav__home:hover {
  background: rgba(99, 102, 241, 0.18);
  transform: translateY(-1px);
}

.module-nav__divider {
  width: 1px;
  height: 22px;
  background: rgba(99, 102, 241, 0.18);
}

.module-nav__list {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.module-nav__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #6b7290;
  background: transparent;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.22s ease;
}
.module-nav__icon {
  font-size: 14px;
}
.module-nav__item:hover {
  color: #4f46e5;
  background: rgba(99, 102, 241, 0.08);
}
.module-nav__item.active {
  color: #fff;
  background: linear-gradient(120deg, #6366f1, #818cf8);
  box-shadow: 0 6px 16px rgba(99, 102, 241, 0.35);
}

@media (max-width: 720px) {
  .module-nav__item span,
  .module-nav__home span {
    display: none;
  }
}
</style>
