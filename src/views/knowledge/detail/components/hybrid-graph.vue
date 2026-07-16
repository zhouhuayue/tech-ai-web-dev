<template>
  <div class="hybrid-graph-page">
    <a-card title="知识图谱预览" :bordered="false">
      <template #extra>
        <a-space>
          <a-button size="small" :loading="loading" type="primary" @click="loadGraph">
            刷新图谱
          </a-button>
        </a-space>
      </template>

      <a-alert
        type="info"
        show-icon
        class="mb-16"
        message="结构说明"
        description="基于当前知识库下的文档与分段列表构造只读视图：知识库 → 文档 → 段落。数据量较大时仅加载前若干篇文档与每篇前若干段，可在代码中调整上限。"
      />

      <div v-if="hint" class="hint-text">{{ hint }}</div>

      <div class="graph-shell">
        <VueFlow
          id="knowledge-hybrid-graph"
          :nodes="nodes"
          :edges="edges"
          :default-edge-options="defaultEdgeOptions"
          :nodes-draggable="true"
          :nodes-connectable="false"
          :elements-selectable="true"
          fit-view-on-init
          class="graph-vue-flow"
          :min-zoom="0.15"
          :max-zoom="1.6"
        >
          <Controls />
          <MiniMap
            class="graph-minimap"
            :node-color="minimapNodeColor"
            :mask-color="'rgba(15, 23, 42, 0.08)'"
            pannable
            zoomable
          />
          <Background variant="dots" :gap="18" :size="1" color="#c5cdd9" />
        </VueFlow>
      </div>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { VueFlow } from "@vue-flow/core";
import { Controls } from "@vue-flow/controls";
import { MiniMap } from "@vue-flow/minimap";
import { Background } from "@vue-flow/background";
import type { Edge, Node } from "@vue-flow/core";
import { message } from "ant-design-vue";
import api from "@/api/api";

import "@vue-flow/core/dist/style.css";
import "@vue-flow/controls/dist/style.css";
import "@vue-flow/minimap/dist/style.css";

const props = defineProps<{
  knowledgeBaseId: string;
  knowledgeBaseName: string;
}>();

const defaultEdgeOptions = {
  type: "smoothstep",
  animated: false,
  style: { stroke: "#94a3b8", strokeWidth: 1.5 },
};

const loading = ref(false);
const nodes = ref<Node[]>([]);
const edges = ref<Edge[]>([]);
const hint = ref("");

const MAX_DOCS = 24;
const MAX_PARAS_PER_DOC = 20;

function minimapNodeColor(n: Node) {
  const t = n.data?.nodeType as string | undefined;
  if (t === "kb") return "#722ed1";
  if (t === "doc") return "#1677ff";
  return "#52c41a";
}

async function loadGraph() {
  const kbId = props.knowledgeBaseId?.trim();
  if (!kbId) {
    message.error("缺少知识库 ID，请从知识库列表进入详情页");
    return;
  }

  loading.value = true;
  hint.value = "";
  nodes.value = [];
  edges.value = [];

  try {
    const fileRes = await api.getKnowledgeBaseFiles({
      pageIndex: 1,
      pageSize: MAX_DOCS,
      sortedBy: "name",
      sortType: "asc",
      knowledgeBaseId: kbId,
      documentName: "",
      state: -1,
    });
    const docs = fileRes?.data?.pageList ?? [];
    if (!docs.length) {
      hint.value = "当前知识库下暂无文档。";
      return;
    }

    const kbLabel =
      props.knowledgeBaseName?.trim() ||
      decodeURIComponentSafe(String(props.knowledgeBaseName ?? ""));
    const kbNodeId = `kb-${kbId}`;
    const nextNodes: Node[] = [
      {
        id: kbNodeId,
        position: { x: 120, y: 40 },
        data: {
          label: `知识库\n${kbLabel || kbId}`,
          nodeType: "kb",
        },
        style: {
          padding: "10px 14px",
          borderRadius: "10px",
          background: "#f9f0ff",
          border: "1px solid #d3adf7",
          fontSize: "13px",
          fontWeight: 600,
          whiteSpace: "pre-line",
          textAlign: "center",
          maxWidth: "220px",
        },
      },
    ];
    const nextEdges: Edge[] = [];

    let docCol = 0;
    const colWidth = 260;
    const startX = 40;
    const docY = 200;
    const paraStepY = 72;

    for (const doc of docs) {
      const guid = String(doc.documentGuid ?? "");
      if (!guid) continue;

      const docId = `doc-${guid}`;
      const x = startX + docCol * colWidth;

      nextNodes.push({
        id: docId,
        position: { x, y: docY },
        data: {
          label: String(doc.fileName ?? guid).slice(0, 48),
          nodeType: "doc",
        },
        style: {
          padding: "8px 10px",
          borderRadius: "8px",
          background: "#e6f4ff",
          border: "1px solid #91caff",
          fontSize: "12px",
          maxWidth: "200px",
          wordBreak: "break-all",
        },
      });
      nextEdges.push({
        id: `e-${kbNodeId}-${docId}`,
        source: kbNodeId,
        target: docId,
      });

      const paraRes = await api.getParagraphList({
        pageIndex: 1,
        pageSize: MAX_PARAS_PER_DOC,
        sortedBy: "string",
        sortType: "string",
        documentId: guid,
      });
      const paras = (paraRes?.data ?? []) as any[];

      paras.slice(0, MAX_PARAS_PER_DOC).forEach((p, j) => {
        const pid = String(p.paragraphId ?? `p-${docCol}-${j}`);
        const paraNodeId = `para-${pid}`;
        const title = String(p.paragraphTitle ?? "").trim() || "未命名分段";
        nextNodes.push({
          id: paraNodeId,
          position: { x: x + 10, y: docY + 100 + j * paraStepY },
          data: {
            label: title.length > 36 ? `${title.slice(0, 36)}…` : title,
            nodeType: "para",
          },
          style: {
            padding: "6px 8px",
            borderRadius: "6px",
            background: "#f6ffed",
            border: "1px solid #b3e08d",
            fontSize: "11px",
            maxWidth: "190px",
            wordBreak: "break-all",
          },
        });
        nextEdges.push({
          id: `e-${docId}-${paraNodeId}`,
          source: docId,
          target: paraNodeId,
        });
      });

      docCol += 1;
    }

    nodes.value = nextNodes;
    edges.value = nextEdges;

    const totalDocs = docs.length;
    const truncatedDocs = fileRes?.data?.totalCount > MAX_DOCS;
    hint.value = `已加载 ${totalDocs} 个文档${truncatedDocs ? `（列表共 ${fileRes.data.totalCount} 个，仅展示前 ${MAX_DOCS} 个）` : ""}；每文档最多 ${MAX_PARAS_PER_DOC} 段。`;
  } catch (e: any) {
    console.error(e);
    message.error(e?.message || "加载图谱失败");
    hint.value = "加载失败，请检查网络或知识服务。";
  } finally {
    loading.value = false;
  }
}

function decodeURIComponentSafe(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

watch(
  () => [props.knowledgeBaseId, props.knowledgeBaseName],
  () => {
    void loadGraph();
  },
  { immediate: true }
);
</script>

<style scoped lang="scss">
.hybrid-graph-page {
  max-width: 1280px;
}
.mb-16 {
  margin-bottom: 16px;
}
.hint-text {
  margin-bottom: 12px;
  color: #595959;
  font-size: 13px;
}
.graph-shell {
  height: calc(100vh - 280px);
  min-height: 420px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  overflow: hidden;
  background: #fafafa;
}
.graph-vue-flow {
  width: 100%;
  height: 100%;
}
.graph-minimap {
  transform: scale(0.85);
  transform-origin: bottom right;
}
</style>
