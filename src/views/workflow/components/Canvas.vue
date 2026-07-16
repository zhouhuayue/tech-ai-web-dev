<template>
  <div class="canvas-container">
    <VueFlow
      :nodes="nodes"
      :edges="edges"
      :node-types="nodeTypesMap"
      :default-edge-options="defaultEdgeOptions"
      class="workflow-vue-flow"
      @update:nodes="updateNodes"
      @update:edges="updateEdges"
      @connect="onConnect"
      @node-drag-stop="onNodeDragStop"
      @node-click="onNodeClick"
      @edge-click="onEdgeClick"
      @pane-click="onPaneClick"
      fit-view-on-init
    >
      <Controls class="workflow-controls" />
      <MiniMap
        class="workflow-minimap"
        :node-color="minimapNodeColor"
        :mask-color="'rgba(15, 23, 42, 0.12)'"
        pannable
        zoomable
      />
      <Background
        variant="dots"
        :gap="22"
        :size="1.25"
        color="#a8b8d0"
      />
    </VueFlow>
  </div>
</template>

<script setup>
import { VueFlow, useVueFlow } from "@vue-flow/core";
import { Controls } from "@vue-flow/controls";
import { MiniMap } from "@vue-flow/minimap";
import { Background } from "@vue-flow/background";
import { nodeTypesMap } from "../NodeTypes";
import agent from "@/api/agent";

import "@vue-flow/core/dist/style.css";
import "@vue-flow/controls/dist/style.css";
import "@vue-flow/minimap/dist/style.css";

const defaultEdgeOptions = {
  type: "smoothstep",
  animated: false,
  style: { stroke: "#94a3b8", strokeWidth: 2 },
  interactionWidth: 28,
};

const minimapNodeColor = (n) => n.data?.color || "#64748b";

const props = defineProps({
  nodes: {
    type: Array,
    required: true,
  },
  edges: {
    type: Array,
    required: true,
  },
});

const emit = defineEmits([
  "update:nodes",
  "update:edges",
  "nodeClick",
  "edgeClick",
  "connect",
  "nodeDragStop",
]);

const {
  addEdges,
  removeNodes,
  removeEdges,
  getSelectedNodes,
  getSelectedEdges,
} = useVueFlow();

const updateNodes = (newNodes) => {
  emit("update:nodes", newNodes);
};

const updateEdges = (newEdges) => {
  emit("update:edges", newEdges);
};

const onConnect = (params) => {
  emit("connect", params);
};

const onNodeClick = (event) => {
  emit("nodeClick", event.node);
};

const onEdgeClick = (event) => {
  emit("edgeClick", event.edge);
};

const onNodeDragStop = (event) => {
  emit("nodeDragStop", event.node);
};

const onPaneClick = () => {
  emit("nodeClick", null);
};

const handleRemoveSelected = async () => {
  const selectedNs = getSelectedNodes.value;
  const selectedEs = getSelectedEdges.value;

  if (selectedNs.length > 0) {
    for (const node of selectedNs) {
      try {
        await agent.node.delete(node.id);
      } catch (error) {
        console.error(`Canvas - 后端删除节点失败: ${node.id}`, error);
      }
    }
    removeNodes(selectedNs);
  }

  if (selectedEs.length > 0) {
    for (const edge of selectedEs) {
      try {
        await agent.edge.delete(edge.id);
      } catch (error) {
        console.error(`Canvas - 后端删除连线失败: ${edge.id}`, error);
      }
    }
    removeEdges(selectedEs);
  }

  emit("nodeClick", null);
};

defineExpose({
  handleRemoveSelected,
});
</script>

<style scoped>
.canvas-container {
  flex: 1;
  height: 100%;
  min-height: 0;
  position: relative;
}

:deep(.workflow-vue-flow.vue-flow) {
  height: 100%;
  min-height: 0;
  --vf-handle-size: 11px;
}

/* 画布底：略提亮，与点阵背景协调 */
:deep(.workflow-vue-flow .vue-flow__background) {
  opacity: 0.55;
}

:deep(.workflow-vue-flow .vue-flow__pane) {
  cursor: grab;
}

:deep(.workflow-vue-flow .vue-flow__pane:active) {
  cursor: grabbing;
}

/* 普通节点：玻璃浅底 + 渐变顶条 + 图标凹槽 + 类型角标 */
:deep(.workflow-vue-flow .wf-node-card) {
  position: relative;
  z-index: 1;
  isolation: isolate;
  min-width: 152px;
  max-width: 220px;
  border-radius: 16px;
  background: linear-gradient(165deg, #ffffff 0%, #f8fafc 52%, #f1f5f9 100%);
  border: 1px solid rgba(148, 163, 184, 0.42);
  box-shadow:
    0 1px 2px rgba(255, 255, 255, 0.85) inset,
    0 12px 32px rgba(15, 23, 42, 0.09),
    0 2px 6px rgba(15, 23, 42, 0.04);
  overflow: visible;
  transition:
    transform 0.22s cubic-bezier(0.34, 1.2, 0.64, 1),
    box-shadow 0.22s ease,
    border-color 0.22s ease;
}

/* 右上角淡色晕（体量感） */
:deep(.workflow-vue-flow .wf-node-card::after) {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: radial-gradient(
    ellipse 120% 70% at 100% -20%,
    color-mix(in srgb, var(--wf-accent) 16%, transparent),
    transparent 55%
  );
  opacity: 0.95;
  z-index: -1;
}

@supports not (color: color-mix(in srgb, white 50%, black)) {
  :deep(.workflow-vue-flow .wf-node-card::after) {
    background: radial-gradient(
      ellipse 120% 70% at 100% -20%,
      rgba(148, 163, 184, 0.12),
      transparent 55%
    );
  }
}

:deep(.workflow-vue-flow .wf-node-card::before) {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 5px;
  border-radius: 15px 15px 0 0;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    var(--wf-accent) 0%,
    color-mix(in srgb, var(--wf-accent) 72%, #ffffff) 52%,
    var(--wf-accent) 100%
  );
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.35) inset;
}

@supports not (color: color-mix(in srgb, white 50%, black)) {
  :deep(.workflow-vue-flow .wf-node-card::before) {
    background: var(--wf-accent);
  }
}

:deep(.workflow-vue-flow .wf-node-card--selected) {
  border-color: rgba(99, 102, 241, 0.65);
  box-shadow:
    0 0 0 3px rgba(99, 102, 241, 0.22),
    0 18px 40px rgba(99, 102, 241, 0.18),
    0 1px 2px rgba(255, 255, 255, 0.9) inset;
  transform: scale(1.03) translateY(-1px);
}

:deep(
  .workflow-vue-flow
    .vue-flow__node:hover
    .wf-node-card:not(.wf-node-card--selected)
) {
  border-color: rgba(100, 116, 139, 0.45);
  box-shadow:
    0 16px 36px rgba(15, 23, 42, 0.11),
    0 1px 2px rgba(255, 255, 255, 0.9) inset;
  transform: translateY(-1px);
}

:deep(.workflow-vue-flow .wf-node-card__body) {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 16px 13px 13px;
}

:deep(.workflow-vue-flow .wf-node-card__icon-bg) {
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(160deg, #ffffff 0%, #f1f5f9 100%);
  border: 1px solid rgba(226, 232, 240, 0.95);
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.9),
    0 0 0 1px color-mix(in srgb, var(--icon-tint, var(--wf-accent)) 22%, transparent),
    0 4px 12px rgba(15, 23, 42, 0.06);
}

@supports not (color: color-mix(in srgb, white 50%, black)) {
  :deep(.workflow-vue-flow .wf-node-card__icon-bg) {
    border: 1px solid #e2e8f0;
    box-shadow:
      inset 0 1px 1px rgba(255, 255, 255, 0.9),
      0 4px 12px rgba(15, 23, 42, 0.06);
  }
}

@supports (color: color-mix(in srgb, white 50%, black)) {
  :deep(.workflow-vue-flow .wf-node-card__icon-bg) {
    background: linear-gradient(
      160deg,
      color-mix(in srgb, var(--icon-tint, var(--wf-accent)) 8%, #ffffff) 0%,
      color-mix(in srgb, var(--icon-tint, var(--wf-accent)) 5%, #f1f5f9) 100%
    );
  }
}

:deep(.workflow-vue-flow .wf-node-card__emoji) {
  font-size: 19px;
  line-height: 1;
  filter: drop-shadow(0 1px 1px rgba(15, 23, 42, 0.08));
}

:deep(.workflow-vue-flow .wf-node-card__main) {
  flex: 1;
  min-width: 0;
  padding-top: 3px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

:deep(.workflow-vue-flow .wf-node-card__title) {
  display: block;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.38;
  color: #0f172a;
  letter-spacing: -0.02em;
  word-break: break-word;
}

:deep(.workflow-vue-flow .wf-node-card__kind) {
  display: inline-flex;
  align-self: flex-start;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #475569;
  background: rgba(241, 245, 249, 0.95);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset;
}

/* 连接桩：普通节点上的桩（多分支节点见 IfElseMultiConditionNode 内样式） */
:deep(
  .workflow-vue-flow
    .vue-flow__node:not(:has(.router-node))
    .vue-flow__handle
) {
  width: var(--vf-handle-size);
  height: var(--vf-handle-size);
  background: linear-gradient(145deg, #ffffff, #e8eef5);
  border: 2px solid #64748b;
  border-radius: 50%;
  opacity: 0.45;
  transition:
    opacity 0.2s ease,
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
  z-index: 10;
}

:deep(
  .workflow-vue-flow
    .vue-flow__node:not(:has(.router-node)):hover
    .vue-flow__handle
),
:deep(
  .workflow-vue-flow
    .vue-flow__node:not(:has(.router-node))
    .vue-flow__handle:hover
) {
  opacity: 1;
  transform: scale(1.12);
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.28);
}

:deep(.workflow-vue-flow .vue-flow__node-default),
:deep(.workflow-vue-flow .vue-flow__node-input),
:deep(.workflow-vue-flow .vue-flow__node-output) {
  border: none !important;
  box-shadow: none !important;
  background-color: transparent !important;
}

/* 边线 */
:deep(.workflow-vue-flow .vue-flow__edge-path) {
  stroke: #94a3b8;
  stroke-width: 2;
  stroke-linecap: round;
}

:deep(.workflow-vue-flow .vue-flow__edge.animated .vue-flow__edge-path) {
  stroke-dasharray: none;
  animation: none;
}

:deep(.workflow-vue-flow .vue-flow__edge.selected .vue-flow__edge-path) {
  stroke: #3b82f6;
  stroke-width: 2.5;
  stroke-dasharray: 8 6;
  animation: wf-edge-dash 0.9s linear infinite;
  filter: drop-shadow(0 0 2px rgba(59, 130, 246, 0.35));
}

:deep(.workflow-vue-flow .vue-flow__edge-interaction) {
  stroke-width: 16;
}

@keyframes wf-edge-dash {
  to {
    stroke-dashoffset: -14;
  }
}

:deep(.workflow-vue-flow .vue-flow__edge .vue-flow__edge-text) {
  font-size: 11px;
  font-weight: 600;
  fill: #475569;
}

/* 控件与缩略图 */
:deep(.workflow-controls.vue-flow__controls) {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.45);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
  overflow: hidden;
}

:deep(.workflow-controls .vue-flow__controls-button) {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #334155;
}

:deep(.workflow-controls .vue-flow__controls-button:hover) {
  background: #e2e8f0;
  color: #0f172a;
}

:deep(.workflow-minimap.vue-flow__minimap) {
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.45);
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
  overflow: hidden;
}

:deep(.workflow-minimap .vue-flow__minimap-mask) {
  fill: rgba(59, 130, 246, 0.08);
}

:deep(.workflow-minimap .vue-flow__minimap-node) {
  shape-rendering: geometricPrecision;
}
</style>
