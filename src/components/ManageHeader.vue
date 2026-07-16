<template>
  <header class="manage-header">
    <div class="manage-header__nav">
      <ModuleNav />
    </div>
    <div class="manage-header__bar">
      <div class="manage-header__title-wrap">
        <h1 class="manage-header__title">{{ title }}</h1>
        <p v-if="subtitle" class="manage-header__subtitle">{{ subtitle }}</p>
      </div>
      <div class="manage-header__actions">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import ModuleNav from "./ModuleNav.vue";

defineProps<{
  title: string;
  subtitle?: string;
}>();
</script>

<style scoped>
.manage-header {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 32px 18px;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(99, 102, 241, 0.12);
  box-shadow: 0 6px 24px rgba(99, 102, 241, 0.08);
  border-bottom-left-radius: 18px;
  border-bottom-right-radius: 18px;
}

.manage-header__nav {
  display: flex;
}

.manage-header__bar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.manage-header__title-wrap {
  min-width: 0;
}

.manage-header__title {
  margin: 0;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.01em;
  line-height: 1.2;
  background: linear-gradient(120deg, #4f46e5, #38bdf8 70%, #d946ef);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.manage-header__subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: #6b7290;
}

.manage-header__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .manage-header {
    padding: 14px 16px 16px;
  }
  .manage-header__title {
    font-size: 22px;
  }
}
</style>
