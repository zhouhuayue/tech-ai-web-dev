<template>
  <div
    class="router-node"
    :class="{ 'router-node--selected': selected }"
    :style="{ '--accent': node?.data?.color || '#0d9488' }"
  >
    <div class="router-node__header">
      <span class="router-node__icon" aria-hidden="true">🚥</span>
      <span class="router-node__title">{{
        node?.data?.label || "多路分支"
      }}</span>
    </div>

    <Handle
      type="source"
      :position="Position.Left"
      :id="node.id + '-input'"
      class="router-node__in"
    />

    <div class="router-node__branches">
      <div
        v-for="branch in node?.data?.data || []"
        :key="branch.id"
        class="router-node__row"
        :class="{ 'router-node__row--default': branch.id === 'branch_default' }"
      >
        <span class="router-node__label">{{ branch.label }}</span>
        <Handle
          type="target"
          :position="Position.Right"
          :id="branch.id"
          class="router-node__out"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { Handle, Position, useVueFlow } from "@vue-flow/core";
import { computed } from "vue";

const props = defineProps({
  id: String,
  type: String,
  data: Object,
  selected: Boolean,
});

const { findNode } = useVueFlow();
const node = computed(() => findNode(props.id));
</script>

<style scoped>
.router-node {
  --accent: #0d9488;
  min-width: 200px;
  max-width: 248px;
  border-radius: 16px;
  background: linear-gradient(165deg, #ffffff 0%, #f8fafc 100%);
  border: 1px solid rgba(148, 163, 184, 0.42);
  box-shadow:
    0 1px 2px rgba(255, 255, 255, 0.85) inset,
    0 12px 32px rgba(15, 23, 42, 0.09),
    0 2px 6px rgba(15, 23, 42, 0.04);
  color: #0f172a;
  text-align: left;
  position: relative;
  overflow: visible;
  isolation: isolate;
  transition:
    box-shadow 0.22s ease,
    transform 0.22s cubic-bezier(0.34, 1.2, 0.64, 1),
    border-color 0.22s ease;
}

.router-node--selected {
  border-color: rgba(59, 130, 246, 0.62);
  box-shadow:
    0 0 0 3px rgba(59, 130, 246, 0.2),
    0 18px 40px rgba(15, 23, 42, 0.14),
    0 1px 2px rgba(255, 255, 255, 0.9) inset;
  transform: scale(1.03) translateY(-1px);
}

.router-node__header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 13px;
  background: linear-gradient(
    90deg,
    var(--accent) 0%,
    color-mix(in srgb, var(--accent) 75%, #ffffff) 48%,
    var(--accent) 100%
  );
  border-bottom: 1px solid rgba(255, 255, 255, 0.28);
  color: #fff;
  font-weight: 700;
  font-size: 13px;
  border-radius: 15px 15px 0 0;
  letter-spacing: -0.01em;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.22) inset;
}

@supports not (color: color-mix(in srgb, white 50%, black)) {
  .router-node__header {
    background: var(--accent);
  }
}

.router-node__icon {
  font-size: 14px;
  line-height: 1;
  flex-shrink: 0;
}

.router-node__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.router-node__branches {
  padding: 8px 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.router-node__row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-height: 28px;
  padding: 4px 4px 4px 8px;
  border-radius: 8px;
  background: rgba(241, 245, 249, 0.9);
  border: 1px solid rgba(226, 232, 240, 0.9);
  position: relative;
}

.router-node__row--default {
  background: rgba(248, 250, 252, 0.95);
  border-style: dashed;
  border-color: rgba(148, 163, 184, 0.5);
}

.router-node__label {
  flex: 1;
  min-width: 0;
  text-align: right;
  font-size: 11px;
  font-weight: 600;
  color: #334155;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.router-node__row--default .router-node__label {
  color: #64748b;
  font-style: italic;
  font-weight: 500;
}

/* 左侧入口桩 */
.router-node__in {
  left: -6px !important;
  top: 50% !important;
  transform: translateY(-50%);
  width: 11px !important;
  height: 11px !important;
  border: 2px solid var(--accent) !important;
  background: linear-gradient(180deg, #fff, #f1f5f9) !important;
  opacity: 1 !important;
}

/* 右侧分支桩 — 与各 row 对齐由 Vue Flow 占位；略放大便于连线 */
.router-node__out {
  width: 11px !important;
  height: 11px !important;
  border: 2px solid var(--accent) !important;
  background: linear-gradient(180deg, #fff, #f1f5f9) !important;
  opacity: 1 !important;
  right: -7px !important;
}
.router-node__out:hover {
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25);
}
</style>
