<template>
  <aside class="left-panel">
    <div class="left-panel__brand">
      <h2 class="left-panel__title">节点库</h2>
      <p class="left-panel__subtitle">
        点击下方卡片将节点加入画布，再拖拽连线定义执行顺序与分支。
      </p>
    </div>

    <div class="left-panel__scroll">
      <section
        v-for="group in groupedNodeTypes"
        :key="group.name"
        class="node-group"
      >
        <h3 class="node-group__label">{{ group.name }}</h3>
        <button
          v-for="nodeType in group.items"
          :key="nodeType.id"
          type="button"
          class="node-card"
          @click="handleNodeClick(nodeType)"
        >
          <span class="node-card__icon" aria-hidden="true">{{ nodeType.icon }}</span>
          <span class="node-card__main">
            <span class="node-card__name">{{ nodeType.name }}</span>
            <span v-if="nodeType.description" class="node-card__desc">{{
              nodeType.description
            }}</span>
          </span>
        </button>
      </section>
    </div>

    <div class="left-panel__actions">
      <a-button block class="ghost-btn" @click="navigateTo">返回应用</a-button>
      <a-button
        block
        type="primary"
        :danger="isPanelRunning"
        class="run-btn"
        @click="handleRunClick"
      >
        <template v-if="isPanelRunning">停止预览</template>
        <template v-else>运行 · 对话预览</template>
      </a-button>
      <p class="hint">
        {{
          isPanelRunning
            ? "预览窗口可在标题栏拖拽；关闭请先点「停止预览」。"
            : "运行后右侧属性面板收起，腾出空间给预览。"
        }}
      </p>
    </div>
  </aside>
</template>

<script setup>
import { computed } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();

const GROUP_ORDER = ["流程", "认知与数据", "路由", "其他"];

const props = defineProps({
  nodeTypes: {
    type: Array,
    default: () => [],
  },
  isPanelRunning: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["onNodeClick", "onRun"]);

const groupedNodeTypes = computed(() => {
  const map = new Map();
  for (const nt of props.nodeTypes || []) {
    const g = nt.group || "其他";
    if (!map.has(g)) map.set(g, []);
    map.get(g).push(nt);
  }
  return GROUP_ORDER.filter((name) => map.has(name)).map((name) => ({
    name,
    items: map.get(name),
  }));
});

const handleNodeClick = (nodeType) => {
  emit("onNodeClick", nodeType);
};

const handleRunClick = () => {
  emit("onRun");
};

const navigateTo = () => {
  router.push("/project");
};
</script>

<style scoped>
.left-panel {
  --lp-bg: #f4f6fa;
  --lp-border: #e2e8f0;
  --lp-text: #0f172a;
  --lp-muted: #64748b;
  width: 268px;
  min-width: 268px;
  height: 100%;
  padding: 0;
  background: linear-gradient(180deg, #fafbfd 0%, var(--lp-bg) 48%);
  border-right: 1px solid var(--lp-border);
  display: flex;
  flex-direction: column;
  box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.6);
}

.left-panel__brand {
  padding: 20px 18px 12px;
  border-bottom: 1px solid var(--lp-border);
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(8px);
}

.left-panel__title {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.02em;
  background: linear-gradient(120deg, #4f46e5, #38bdf8);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.left-panel__subtitle {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--lp-muted);
}

.left-panel__scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 14px 8px;
}

.node-group + .node-group {
  margin-top: 18px;
}

.node-group__label {
  margin: 0 0 8px 4px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #94a3b8;
}

.node-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  margin-bottom: 8px;
  text-align: left;
  cursor: pointer;
  border: 1px solid var(--lp-border);
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease;
}

.node-card:hover {
  transform: translateY(-2px);
  border-color: rgba(99, 102, 241, 0.45);
  box-shadow: 0 10px 22px rgba(99, 102, 241, 0.16);
}

.node-card:active {
  transform: translateY(0);
}

.node-card__icon {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  font-size: 18px;
  background: linear-gradient(
    145deg,
    rgba(99, 102, 241, 0.12),
    rgba(56, 189, 248, 0.12)
  );
  border: 1px solid rgba(99, 102, 241, 0.2);
}

.node-card__main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.node-card__name {
  font-size: 13px;
  font-weight: 600;
  color: var(--lp-text);
}

.node-card__desc {
  font-size: 11px;
  line-height: 1.45;
  color: var(--lp-muted);
}

.left-panel__actions {
  padding: 14px 16px 18px;
  border-top: 1px solid var(--lp-border);
  background: rgba(255, 255, 255, 0.85);
}

.ghost-btn {
  margin-bottom: 8px;
}

.run-btn {
  font-weight: 600;
}

.hint {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.45;
  color: #94a3b8;
}
</style>
