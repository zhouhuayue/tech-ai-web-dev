<template>
  <div
    v-if="isPanelRunning"
    id="draggable-chat-widget"
    class="workflow-preview-window"
  >
    <div class="workflow-preview-window__handle" title="拖动移动">
      <span class="workflow-preview-window__handle-text"
        >对话预览 · {{ displayProjectName }}</span
      >
    </div>
    <iframe
      :src="chatIframeSrc"
      class="workflow-preview-window__iframe"
      width="100%"
      height="100%"
      frameborder="0"
      allowfullscreen
    ></iframe>
  </div>
  <div class="workflow-page">
    <header class="workflow-topbar">
      <div class="workflow-topbar__meta">
        <span class="workflow-topbar__badge">工作流</span>
        <h1 class="workflow-topbar__title">{{ displayProjectName }}</h1>
        <span v-if="projectid" class="workflow-topbar__id"
          >ID {{ projectid }}</span
        >
      </div>
      <p class="workflow-topbar__tips">
        编排执行路径：自「开始」经 AI / 知识库 / 子应用，
        「多路分支」可按上轮输出或用户话分流，最后到达「输出」。
      </p>
    </header>
    <div class="editor-container">
    <LeftPanel
      :nodeTypes="nodeTypes"
      :isPanelRunning="isPanelRunning"
      @onNodeClick="onNodeClick"
      @onRun="handleRun"
    />

    <div class="canvas-shell">
      <Canvas
        ref="canvasRef"
        :nodes="nodes"
        :edges="edges"
        @update:nodes="updateNodes"
        @update:edges="updateEdges"
        @nodeDragStop="onNodePositionUpdate"
        @nodeClick="onCanvasElementClick"
        @edgeClick="onCanvasElementClick"
        @connect="onCanvasConnect"
      />
    </div>

    <!-- <AIchatPanel v-if="isPanelRunning" :projectid="projectid" /> -->
    <RightPanel
      v-if="!isPanelRunning"
      :selectedElement="selectedElement"
      :nodes="nodes"
      @updateElement="onElementUpdate"
      @deleteElement="deleteSelectedElement"
      @deleteCondition="handleDeleteConditionEdge"
      @openKnowledgeSelector="handleOpenKnowledgeSelector"
      :loading="deleteLoading"
    />
    <KnowledgeSelector
      :isVisible="showKnowledgeSelector"
      :initialSelectedKbs="currentKnowledgeNodeKbs"
      @update:isVisible="showKnowledgeSelector = $event"
      @selectKnowledgeBases="handleSelectedKnowledgeBases"
    />

    <promptBox
      :visible="promptBoxVisible"
      :workflowId="workFlowId"
      @workflowFinished="handleWorkflowFinished"
    />
  </div>
  </div>
</template>

<script setup>
import { message } from "ant-design-vue";
import { ref, onMounted, watch, nextTick, computed } from "vue";
import { useRoute } from "vue-router";
import { useVueFlow } from "@vue-flow/core";
import { v4 as uuidv4 } from "uuid";
import promptBox from "./components/promptBox.vue";
import LeftPanel from "./components/LeftPanel.vue";
import RightPanel from "./components/RightPanel.vue";
import AIchatPanel from "./components/AIchatPanel.vue";
import Canvas from "./components/Canvas.vue";
import { nodeTypes } from "./NodeTypes";
import KnowledgeSelector from "./components/KnowledgeSelector.vue";
import agent from "@/api/agent";
import { safeDecodeRouteParam } from "@/utils/textEncoding";
const route = useRoute();
const workFlowId = ref(null);
const promptBoxVisible = ref(false); // 工作流连通性展示框的显示与隐藏

const projectid = ref(route.params.projectId);
const projectName = ref(route.params.projectName);
const isPanelRunning = ref(false);
const selectedElement = ref(null);
const nodes = ref([]);
const edges = ref([]);

const canvasRef = ref(null); // 引用 Canvas 组件实例
const showKnowledgeSelector = ref(false); // 知识库选择器框的显示与隐藏
const currentKnowledgeNodeKbs = ref([]); // 当前知识库节点已关联的知识库列表
const deleteLoading = ref(false); // 删除操作的加载状态

// 声明变量来存储当前要传递给 iframe 的 ID 和名称
const currentProjectId = projectid.value || "";
const currentAgentName = projectName.value || "AI 助手";

const iframeBase =
  import.meta.env.VITE_CHAT_IFRAME_BASE ||
  "https://123.249.37.244:19808/ai/chat/iframe";

const chatIframeSrc = computed(() => {
  const qs = new URLSearchParams({
    projectId: currentProjectId,
    agentName: currentAgentName,
  });
  return `${iframeBase}?${qs.toString()}`;
});

const displayProjectName = computed(() =>
  safeDecodeRouteParam(route.params.projectName) ||
  safeDecodeRouteParam(currentAgentName) ||
  "未命名应用"
);

/** 旧画布数据可能缺少 data.data，补全后右侧面板才可绑定。 */
const normalizeStartOutputNodePayload = (node) => {
  if (!node || !node.type) return;
  if (node.type === "start") {
    if (!node.data) node.data = { label: "", color: "", data: {} };
    const inner = node.data.data;
    if (inner == null || typeof inner !== "object" || Array.isArray(inner)) {
      node.data.data = {
        FlowSystemPrompt: "",
        InitialContextTemplate: "",
      };
    } else {
      if (inner.FlowSystemPrompt == null) inner.FlowSystemPrompt = "";
      if (inner.InitialContextTemplate == null) inner.InitialContextTemplate = "";
    }
    return;
  }
  if (node.type === "output") {
    if (!node.data) node.data = { label: "", color: "", data: {} };
    const inner = node.data.data;
    if (inner == null || typeof inner !== "object" || Array.isArray(inner)) {
      node.data.data = { Template: "", SuppressHybridFinalSse: false };
    } else {
      if (inner.Template == null) inner.Template = "";
      if (inner.SuppressHybridFinalSse == null)
        inner.SuppressHybridFinalSse = false;
    }
  }
};

// --- 获取工作流数据的方法 ---
const fetchWorkflowData = async () => {
  if (!projectid.value) {
    console.error("Project ID is missing from route parameters.");
    return;
  }

  try {
    const response = await agent.workflow.getByProject(projectid.value);

    const workflowData = response;

    if (workflowData && workflowData.workFlowId) {
      workFlowId.value = workflowData.workFlowId;
    }

    if (workflowData && Array.isArray(workflowData.nodes)) {
      nodes.value = workflowData.nodes.map((node) => {
        if (typeof node.data === "string") {
          try {
            node.data = JSON.parse(node.data);
          } catch (e) {
            node.data = {};
          }
        }
        if (
          node &&
          typeof node.type === "string" &&
          (node.type === "start" || node.type === "output")
        ) {
          normalizeStartOutputNodePayload(node);
        }
        return node;
      });
    } else {
      nodes.value = [];
    }

    if (workflowData && Array.isArray(workflowData.edges)) {
      edges.value = workflowData.edges.map((edge) => {
        const t = edge.type === "default" || !edge.type ? "smoothstep" : edge.type;
        return { ...edge, type: t, animated: true };
      });
    } else {
      edges.value = [];
    }

    console.log("工作流数据加载成功:", workflowData);

    // 后台预热本项目 AI 节点绑定的 MCP，避免首次对话现场建连
    agent.mcp.warmup({ projectId: projectid.value }).catch((err) => {
      console.warn("MCP 预热（可忽略）:", err);
    });
  } catch (error) {
    console.error("获取工作流数据失败:", error);
    // 根据错误类型，可能需要给用户提示或进行其他错误处理
  }
};

// --- 处理节点位置更新的方法 ---
const onNodePositionUpdate = async (node) => {
  //console.log('index.vue - 节点位置更新，准备同步到后端:', node);

  // 构造要发送给后端的数据，通常只需要节点的 ID 和新的位置
  const nodeUpdateData = {
    id: node.id,
    workFlowId: node.workFlowId,
    type: node.type,
    position: node.position,
    data: JSON.stringify(node.data),
  };

  try {
    await agent.node.update(nodeUpdateData); // 假设 updateNode 也能处理位置更新
    console.log(`index.vue - 节点 ${node.id} 位置已成功同步到后端。`);
  } catch (error) {
    console.error(`index.vue - 同步节点 ${node.id} 位置失败:`, error);
    // 可以在这里给用户一个提示，或者回滚节点位置（如果需要）
  }
};

// --- 在组件挂载时调用接口 ---
onMounted(() => {
  fetchWorkflowData();
});

// ... 保持其他代码不变

watch(
  () => isPanelRunning.value,
  (newVal) => {
    if (newVal) {
      nextTick(() => {
        // ... (保持获取 widget 和 handle 元素的逻辑不变)
        const widget = document.getElementById("draggable-chat-widget");
        const handle = widget.querySelector(".workflow-preview-window__handle");
        if (!widget || !handle) return;

        let isDragging = false;
        let offsetX, offsetY;

        // 1. **先定义所有事件处理函数** (handleMouseDown, handleMouseMove, handleMouseUp)

        const handleMouseDown = (e) => {
          // ⚠️ 仅响应鼠标左键 (button === 0)
          if (e.button !== 0) return; 

          isDragging = true;
          // 记录鼠标在 handle 上的偏移量
          offsetX = e.clientX - widget.getBoundingClientRect().left;
          offsetY = e.clientY - widget.getBoundingClientRect().top;
          handle.style.cursor = "grabbing";
          
          // 优化：阻止默认行为，防止浏览器进行不必要的拖动操作或选中文字
          e.preventDefault(); 
        };

        const handleMouseMove = (e) => {
          // 确保只有在拖动状态下才执行移动
          if (!isDragging) return;

          // 1. 计算新的位置
          let newLeft = e.clientX - offsetX;
          let newTop = e.clientY - offsetY;

          // 2. 获取边界限制
          // 确保窗口不会超出视口
          const maxX = window.innerWidth - widget.offsetWidth;
          const maxY = window.innerHeight - widget.offsetHeight;

          // 3. 限制位置在边界内 (Math.min/Math.max)
          // X轴限制：左边不能小于 0，右边不能大于 maxX
          newLeft = Math.min(Math.max(0, newLeft), maxX); 
          // Y轴限制：上边不能小于 0，下边不能大于 maxY
          newTop = Math.min(Math.max(0, newTop), maxY); 

          // 4. 应用样式
          widget.style.left = `${newLeft}px`;
          widget.style.top = `${newTop}px`;
          
          // ⚠️ 清除 right 和 bottom，确保只通过 left/top 控制位置
          widget.style.right = "auto";
          widget.style.bottom = "auto"; 
        };

        const handleMouseUp = () => {
          // 确保只有在正在拖动时才执行结束操作
          if (isDragging) {
            isDragging = false;
            handle.style.cursor = "move";
          }
        };

        // 2. **定义清理函数**
        const cleanupDragListeners = () => {
          // 清理监听器：始终监听 document
          document.removeEventListener("mousemove", handleMouseMove, { capture: true });
          document.removeEventListener("mouseup", handleMouseUp, { capture: true });
          
          // 清理 handle 上的 mousedown
          handle.removeEventListener("mousedown", handleMouseDown, { capture: true });
        };

        // 3. **执行清理**
        cleanupDragListeners();

        // 4. **重新绑定事件**
        // 拖动开始只监听 handle 上的 mousedown
        handle.addEventListener("mousedown", handleMouseDown, { capture: true });
        
        // 移动和松开始终监听 document
        // 这样即使鼠标移到 iframe 之外，松开鼠标时也能被 document 捕获
        document.addEventListener("mousemove", handleMouseMove, { capture: true });
        document.addEventListener("mouseup", handleMouseUp, { capture: true });
      });
    }
  }
);

// 添加节点方法
const addNode = async (nodeType, nodes, edges) => {
  const { project } = useVueFlow();

  const position = {
    x: 100 + Math.random() * 200,
    y: 100 + Math.random() * 200,
  };

  const initialDataCopy = JSON.parse(JSON.stringify(nodeType.initialData));

  if (nodeType.id === "ai" && !initialDataCopy.data?.id) {
    try {
      const res = await agent.model.default();
      if (res?.data?.id) {
        initialDataCopy.data.id = res.data.id;
      }
    } catch (e) {
      console.warn("获取基座模型失败，将依赖后端回退", e);
    }
  }

  const newNode = {
    id: uuidv4(),
    type: nodeType.id,
    position,
    workFlowId: workFlowId.value,
    //data: { ...nodeType.initialData },
    data: initialDataCopy,
  };
  console.log("新节点数据newNode:", newNode);
  const nnn = {
    workFlowId: workFlowId.value,
    id: newNode.id,
    type: newNode.type,
    position: newNode.position,
    data: JSON.stringify(newNode.data),
  };
  console.log("新节点数据nnn:", nnn);
  agent.node.create(nnn);
  //console.log('新节点已创建:', newNode);

  // 将新节点添加到现有节点列表
  nodes.value = [...nodes.value, newNode];
};

/////////////连线----连线----连线////////////////
const onCanvasConnect = (connectionParams) => {
  // 1. 检查连接的源和目标节点是否相同
  if (connectionParams.target === connectionParams.source) {
    console.warn("连接的源和目标节点相同，无法创建边。");
    message.error("无法创建连线：起点和终点不能是同一个节点。");
    return; // 如果源和目标相同，则不创建边
  }

  // >>> 获取分支标签信息 <<<
  let branchLabel = "默认连线"; // 默认标签
  const sourceNode = nodes.value.find((n) => n.id === connectionParams.source);
  if (sourceNode && sourceNode.type === "multiConditional") {
    // 尝试在 conditions 中查找匹配的 sourceHandle
    const connectedCondition = sourceNode.data.data.find(
      (cond) => cond.id === connectionParams.sourceHandle
    );
    if (connectedCondition) {
      branchLabel = connectedCondition.label;
    } else if (
      sourceNode.data.defaultBranch &&
      sourceNode.data.defaultBranch.id === connectionParams.sourceHandle
    ) {
      // 如果没有在 conditions 中找到，检查是否是默认分支
      branchLabel = sourceNode.data.defaultBranch.label;
    }
  }
  // 生成一个新的边对象，包含 Vue Flow 要求的 id, source, target 等
  const newEdge = {
    id: uuidv4(),
    source: connectionParams.target,
    target: connectionParams.source,
    sourceHandle: connectionParams.targetHandle,
    targetHandle: connectionParams.sourceHandle,
    type: "smoothstep",
    animated: true, // 如果需要动画
    workFlowId: workFlowId.value, // 如果边也需要关联 workFlowId
  };

  // 2. 检查是否存在同起点同终点的边
  const isDuplicateEdge = edges.value.some(
    (edge) => edge.source === newEdge.source && edge.target === newEdge.target
  );

  if (isDuplicateEdge) {
    console.warn("已存在相同起点和终点的连线，无法重复创建。");
    message.error("无法创建连线：已存在从该起点到该终点的连线。"); // 弹出错误提示
    return; // 阻止创建重复的边
  }

  // 可选：如果需要后端保存边
  if (workFlowId.value) {
    const edgeDataForApi = {
      workFlowId: workFlowId.value,
      id: newEdge.id,
      source: newEdge.source,
      target: newEdge.target,
      sourceHandle: newEdge.sourceHandle,
      targetHandle: newEdge.targetHandle,
      type: newEdge.type,
    };
    agent.edge
      .create(edgeDataForApi)
      .then(() => {
        console.log("后端：连线创建成功", edgeDataForApi);
      })
      .catch((error) => {
        console.error("后端：创建连线失败", error);
        message.error("后端保存连线失败，请重试。");
      });
  } else {
    console.warn("工作流 ID 尚未加载，无法在后端创建连线。");
    message.warn("工作流 ID 尚未加载，连线未保存到后端。"); // 提示用户未保存到后端
  }

  edges.value = [...edges.value, newEdge];
  console.log("父组件：新连接已添加到 edges:", newEdge);
};

// 处理左栏的节点点击事件
const onNodeClick = (nodeType) => {
  addNode(nodeType, nodes, edges);
  selectedElement.value = null; // 添加新节点后，清空选中状态
};

// 处理左栏 'onRun' 运行事件
const handleRun = async () => {
  console.log("index.vue - 运行按钮被点击了！");

  if (isPanelRunning.value) {
    // 当前状态：面板正在运行，用户希望停止它。
    isPanelRunning.value = false;
    message.destroy(); // 关闭所有 message 提示 (包括 loading)

    try {
      // 假设有一个停止工作流的 API，具体接口待定
      // await api.stopWorkflow(workFlowId.value); // 示例调用
      console.log("index.vue - 准备调用停止工作流接口..."); // 仅作演示
      message.success("工作流已停止", 1);
    } catch (error) {
      console.error("index.vue - 停止工作流失败:", error);
      message.error(`停止工作流失败: ${error.message || "未知错误"}`, 5);
    }
  } else {
    // 当前状态：面板未运行，用户希望启动它。
    message.success("工作流已运行", 1);
    //promptBoxVisible.value = true; // 显示提示框，等待用户确认
    //message.success('工作流已启动', 3);
    //message.loading('工作流正在运行中...', 0); // 显示全局加载提示，持续显示
    isPanelRunning.value = true;
    // 原有的工作流运行逻辑（保持注释状态，待您实现）
    // try {
    //   const result = await executeWorkflow();
    //   if (result.success) {
    //     message.success('工作流运行成功！', 3);
    //     console.log('工作流运行结果:', result);
    //   } else {
    //     message.error(`工作流运行失败: ${result.message || '未知错误'}`, 5);
    //     console.error('工作流运行失败，详情:', result);
    //   }
    // } catch (error) {
    //   message.error(`工作流运行异常: ${error.message || '请检查网络或后端服务'}`, 5);
    //   console.error('工作流运行发生异常:', error);
    // } finally {
    //   // 只有当工作流实际运行完成或失败时才执行此处的清理
    //   // message.destroy();
    // }
  }
};

// 更新节点和边
const updateNodes = (newNodes) => {
  nodes.value = newNodes;
  //console.log('index.vue - 节点列表更新:', nodes.value);
};

const updateEdges = (newEdges) => {
  edges.value = newEdges;
  //console.log('index.vue - 边列表更新:', edges.value);
};

// 统一处理 Canvas 组件的节点和连线点击事件
const onCanvasElementClick = (element) => {
  if (element && !("source" in element)) {
    normalizeStartOutputNodePayload(element);
  }
  selectedElement.value = element; // 更新选中的元素
};

const onElementUpdate = async (updatedElement) => {
  // 直接接收纯净对象

  if (isNode(updatedElement)) {
    const nodeIndex = nodes.value.findIndex((n) => n.id === updatedElement.id);
    if (nodeIndex !== -1) {
      // 关键改动：创建一个新数组来触发 Vue 的响应式更新
      const newNodes = [...nodes.value];
      newNodes[nodeIndex] = updatedElement;
      nodes.value = newNodes;
      selectedElement.value = nodes.value[nodeIndex];
      // nodes.value[nodeIndex] = updatedElement;
      // selectedElement.value = updatedElement;
    }
    const nodeDataForApi = {
      id: updatedElement.id,
      workFlowId: workFlowId.value,
      type: updatedElement.type,
      position: updatedElement.position,
      data: JSON.stringify(updatedElement.data),
    };
    try {
      await agent.node.update(nodeDataForApi);
      console.log(
        `index.vue - 节点 ${updatedElement.id} 属性已成功同步到后端。`
      );
    } catch (error) {
      console.error(
        `index.vue - 同步节点 ${updatedElement.id} 属性失败:`,
        error
      );
    }
    if (updatedElement.type === "multiConditional") {
    }
  } else if (isEdge(updatedElement)) {
    const edgeIndex = edges.value.findIndex((e) => e.id === updatedElement.id);
    if (edgeIndex !== -1) {
      edges.value[edgeIndex] = updatedElement;
      selectedElement.value = updatedElement;
    }
    const edgeDataForApi = {
      id: updatedElement.id,
      workFlowId: workFlowId.value,
      source: updatedElement.source,
      target: updatedElement.target,
      type: updatedElement.type,
    };
    try {
      await agent.edge.update(edgeDataForApi.id, edgeDataForApi);
      console.log(
        `index.vue - 连线 ${updatedElement.id} 属性已成功同步到后端。`
      );
    } catch (error) {
      console.error(
        `index.vue - 同步连线 ${updatedElement.id} 属性失败:`,
        error
      );
    }
  }
};

// --- 处理知识库选择器相关逻辑 ---
const handleOpenKnowledgeSelector = (currentKbs) => {
  currentKnowledgeNodeKbs.value = currentKbs;
  showKnowledgeSelector.value = true;
};

const handleSelectedKnowledgeBases = async (selectedKbs) => {
  if (selectedElement.value && selectedElement.value.type === "knowledge") {
    selectedElement.value.data.data = selectedKbs;
    await onElementUpdate(selectedElement.value);
  }
};

// 处理删除选中元素 (由 RightPanel 触发)
// const deleteSelectedElement = () => {
//   if (
//     canvasRef.value &&
//     typeof canvasRef.value.handleRemoveSelected === "function"
//   ) {
//     canvasRef.value.handleRemoveSelected(); // 调用 Canvas 组件的删除方法
//     selectedElement.value = null; // 删除后清空选中状态，关闭右侧面板
//   } else {

//   }
// };
const deleteSelectedElement = async () => {
  if (
    canvasRef.value &&
    typeof canvasRef.value.handleRemoveSelected === "function"
  ) {
    deleteLoading.value = true; // 开始删除，显示加载状态
    try {
      // 假设 handleRemoveSelected 可能是异步的，所以使用 await
      // 如果它是同步的，await 也会立即返回
      await canvasRef.value.handleRemoveSelected();
      message.success("删除成功！");
    } catch (error) {
      console.error("删除元素失败:", error);
      message.error("删除失败，请重试。");
    } finally {
      deleteLoading.value = false; // 无论成功或失败，都关闭加载状态
      selectedElement.value = null; // 删除后清空选中状态，关闭右侧面板
    }
  } else {
    // 没有选中元素时，也可能需要给个提示
    message.warn("没有可删除的选中元素。");
  }
};

// 处理删除条件连线 (由 MultiConditionNode 触发)
const handleDeleteConditionEdge = ({ conditionId, nodeId }) => {
  // 筛选出所有与被删除条件关联的连线
  const edgesToDelete = edges.value.filter(
    (edge) =>
      // 检查连线的起点是否是这个 multiConditional 节点 AND
      // 连线的 sourceHandle 是否与被删除条件的ID匹配
      edge.source === nodeId && edge.sourceHandle === conditionId
  );

  // 如果找到了要删除的连线
  if (edgesToDelete.length > 0) {
    // 从本地的 'edges' 状态中移除这些连线
    edges.value = edges.value.filter(
      (edge) => !(edge.source === nodeId && edge.sourceHandle === conditionId)
    );
    //console.log(`父组件：已从前端移除了 ${edgesToDelete.length} 条关联到条件 ${conditionId} 的连线。`);
    const edgeIdsToDelete = edgesToDelete.map((edge) => edge.id);
    if (edgeIdsToDelete.length > 0) {
      Promise.all(edgeIdsToDelete.map((edgeId) => agent.edge.delete(edgeId)))
        .then(() => {
          //console.log(`后端：成功删除 ${edgeIdsToDelete.length} 条关联连线。`);
        })
        .catch((error) => {
          //console.error(`后端：删除关联连线失败:`, error);
          message.error(`后端删除关联连线失败，请手动检查。`);
        });
    }
  } else {
    //console.log(`父组件：未找到关联到条件 ID ${conditionId} 的连线。`);
  }
};

const isNode = (element) =>
  element && "type" in element && !("source" in element);
const isEdge = (element) =>
  element && "source" in element && "target" in element;
</script>

<style scoped>
.workflow-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  min-height: 0;
  background: linear-gradient(135deg, #f4f6ff 0%, #eef1fb 50%, #f7f0fc 100%);
}

.workflow-topbar {
  flex-shrink: 0;
  padding: 14px 20px 12px 24px;
  background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
  border-bottom: 1px solid #e2e8f0;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8);
}

.workflow-topbar__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px 14px;
}

.workflow-topbar__badge {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #6366f1;
  background: rgba(99, 102, 241, 0.12);
  padding: 3px 10px;
  border-radius: 999px;
}

.workflow-topbar__title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.03em;
  background: linear-gradient(120deg, #4f46e5, #38bdf8);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.workflow-topbar__id {
  font-size: 12px;
  color: #94a3b8;
  font-family: ui-monospace, monospace;
}

.workflow-topbar__tips {
  margin: 8px 0 0;
  max-width: 960px;
  font-size: 13px;
  line-height: 1.55;
  color: #64748b;
}

.workflow-preview-window {
  position: fixed;
  bottom: 48px;
  right: 40px;
  z-index: 9999;
  width: min(1000px, calc(100vw - 48px));
  height: min(700px, calc(100vh - 100px));
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow:
    0 24px 48px rgba(15, 23, 42, 0.18),
    0 0 0 1px rgba(255, 255, 255, 0.6) inset;
  display: flex;
  flex-direction: column;
  background: #fff;
  overflow: hidden;
}

.workflow-preview-window__handle {
  flex-shrink: 0;
  height: 36px;
  padding: 0 12px;
  background: linear-gradient(180deg, #f8fafc, #f1f5f9);
  border-bottom: 1px solid #e2e8f0;
  cursor: move;
  user-select: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.workflow-preview-window__handle-text {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}

.workflow-preview-window__iframe {
  flex: 1;
  min-height: 0;
  border: 0;
  border-radius: 0 0 11px 11px;
}

.editor-container {
  display: flex;
  flex: 1;
  min-height: 0;
}

.canvas-shell {
  position: relative;
  flex: 1;
  min-width: 0;
  margin: 10px 12px 12px 8px;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.45);
  box-shadow:
    0 12px 36px rgba(15, 23, 42, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.75);
  background: linear-gradient(165deg, #f5f7fb 0%, #e8eef6 48%, #dfe6f2 100%);
}
</style>
