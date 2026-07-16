<template>
  <div v-if="items.length" class="quick-chips-wrap">
    <span class="quick-chips-label">快捷选项</span>
    <a-space wrap size="small">
      <a-button
        v-for="it in items"
        :key="it.id"
        size="small"
        type="default"
        class="quick-chip"
        @click="$emit('pick', it.label)"
      >
        {{ it.label }}
      </a-button>
    </a-space>
  </div>
</template>

<script setup lang="ts">
export interface QuickChipItem {
  id: string;
  label: string;
}

defineProps<{
  items: QuickChipItem[];
}>();

defineEmits<{
  pick: [label: string];
}>();
</script>

<style scoped>
.quick-chips-wrap {
  flex-shrink: 0;
  padding: 8px 16px 0;
  background: transparent;
}

.quick-chips-label {
  display: inline-block;
  margin-right: 8px;
  font-size: 12px;
  color: #888;
  vertical-align: middle;
}

.quick-chip {
  border-radius: 999px !important;
}
</style>
