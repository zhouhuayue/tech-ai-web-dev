<template>
  <div class="right-panel">
    <div v-if="selectedElement" class="panel-content">
      <header class="panel-header">
        <p class="panel-header__eyebrow">{{ panelKind }}</p>
        <h3 class="panel-header__title">{{ panelHeadline }}</h3>
        <p v-if="panelSubline" class="panel-header__sub">{{ panelSubline }}</p>
      </header>
      <div class="property-form">
        <div class="form-item" v-if="isNode(selectedElement)">
          <label>类型</label>
          <input type="text" :value="selectedElement.type" disabled />
        </div>
        <div class="form-item" v-if="isNode(selectedElement)">
          <label>名称</label>
          <input
            type="text"
            v-model="selectedElement.data.label"
            @input="emitUpdateElement"
          />
        </div>

        <div v-if="isNode(selectedElement)" style="flex-grow: 1">
          <div v-if="selectedElement.type === 'knowledge'">
            <div class="form-item">
              <label>知识库</label>
              <div class="knowledge-list-display">
                <div
                  v-for="(kb, index) in selectedElement.data.data"
                  :key="kb.knowledgeBaseId || index"
                  class="linked-knowledge-item"
                >
                  <div class="kb-info">
                    <span class="kb-name">{{ kb.name }}</span>
                    <span class="kb-description">{{ kb.description }}</span>
                  </div>
                  <button
                    @click="removeKnowledge(index)"
                    class="remove-linked-knowledge-button"
                  >
                    <MinusCircleOutlined />
                  </button>
                </div>
                <p
                  v-if="selectedElement.data.data.length === 0"
                  class="no-linked-knowledge"
                >
                  未关联任何知识库
                </p>
              </div>
              <button
                @click="openKnowledgeSelector"
                class="add-knowledge-button"
              >
                <PlusCircleOutlined /> 添加知识库
              </button>
            </div>
          </div>
          <div v-else-if="selectedElement.type === 'project'">
            <div class="form-item">
              <label>应用 ID</label>
              <select
                v-model="selectedElement.data.data.projectId"
                @change="emitUpdateElement"
              >
                <option value="" disabled>请选择应用</option>
                <option
                  v-for="model in projectOptions"
                  :key="model.projectId"
                  :value="model.projectId"
                >
                  {{ model.name }}
                </option>
              </select>
            </div>
          </div>
          <div v-else-if="selectedElement.type === 'start'">
            <p class="workflow-hint">
              开始节点在本次运行<strong>首先</strong>执行：向会话追加流程级系统提示、用模板生成进入下游的初始文本。
            </p>
            <div class="form-item">
              <label>流程系统提示</label>
              <a-textarea
                v-model:value="selectedElement.data.data.FlowSystemPrompt"
                placeholder="可选，追加到会话系统提示（在默认策略之后）"
                :auto-size="{ minRows: 2, maxRows: 6 }"
                @change="emitUpdateElement"
              />
            </div>
            <div class="form-item">
              <label>初始上下文模板</label>
              <a-textarea
                v-model:value="selectedElement.data.data.InitialContextTemplate"
                :placeholder="startContextTemplatePlaceholder"
                :auto-size="{ minRows: 2, maxRows: 6 }"
                @change="emitUpdateElement"
              />
            </div>
          </div>
          <div v-else-if="selectedElement.type === 'output'">
            <p class="workflow-hint">
              输出节点对工作流<strong>最终结果</strong>做交付，占位符与「引擎」一致：<br />
              <code v-pre>{{result}}</code> / <code v-pre>{{input}}</code> → 管线当前文本，
              <code v-pre>{{user}}</code> → 用户原始提问。
            </p>
            <div class="form-item">
              <label>交付模板（可选）</label>
              <a-textarea
                v-model:value="selectedElement.data.data.Template"
                placeholder="留空则原样输出；非空则按占位符替换后再交给用户"
                :auto-size="{ minRows: 2, maxRows: 6 }"
                @change="emitUpdateElement"
              />
            </div>
            <div class="form-item form-item--inline">
              <label class="checkbox-label">
                <input
                  type="checkbox"
                  v-model="selectedElement.data.data.SuppressHybridFinalSse"
                  @change="emitUpdateElement"
                />
                不发送混合 SSE 的 final 帧（仍返回最终字符串）
              </label>
            </div>
          </div>
          <div v-else-if="selectedElement.type === 'ai'">
            <div class="form-item">
              <label>AI 模型</label>
              <select
                v-model="selectedElement.data.data.id"
                @change="emitUpdateElement"
              >
                <option value="">基座模型（默认）</option>
                <option
                  v-for="model in aiModelOptions"
                  :key="model.id"
                  :value="model.id"
                >
                  {{ model.modelId }}
                </option>
              </select>
            </div>
            <div class="form-item">
              <label>MCP</label>
              <a-select
                v-model:value="selectedElement.data.data.MCPId"
                mode="multiple"
                placeholder="请选择MCP"
                style="width: 100%;"
                @change="emitUpdateElement"
              >
                <a-select-option
                  v-for="model in MCPModelOptions"
                  :key="model.id"
                  :value="model.id"
                >
                  {{ model.name }}
                </a-select-option>
              </a-select>
            </div>
            <div class="form-item">
              <label>采样温度</label>
              <div class="slider-with-value">
                <a-slider
                  v-model:value="selectedElement.data.data.temperature"
                  :min="0"
                  :max="1"
                  :step="0.1"
                  @change="emitUpdateElement"
                />
                <span class="slider-value">{{
                  selectedElement.data.data.temperature
                }}</span>
              </div>
            </div>
            <div class="form-item">
              <label>最大输出字数</label>
              <div class="slider-with-value">
                <a-slider
                  v-model:value="selectedElement.data.data.max_tokens"
                  :min="0"
                  :max="20000"
                  :step="500"
                  @change="emitUpdateElement"
                />
                <span class="slider-value">{{
                  selectedElement.data.data.max_tokens
                }}</span>
              </div>
            </div>
            <div class="form-item">
              <label>设置提示词</label>
              <a-textarea
                v-model:value="selectedElement.data.data.SystemPrompt"
                placeholder="设定角色和任务背景等要求"
                :auto-size="{ minRows: 3, maxRows: 6 }"
                @change="emitUpdateElement"
              />
            </div>
          </div>

          <div v-else-if="selectedElement.type === 'multiConditional'">
            <h4 class="section-title">分支条件</h4>
            <p class="workflow-hint">
              <strong>左值</strong>可选用占位符：<code>$result</code>（上一轮输出）、
              <code>$input</code>（管线输入）、
              <code>$user</code>（用户问题），也可用元数据字段
              projectId / chatId / content。
              画布上请将条件的<strong>手柄</strong>拖到目标节点。
            </p>
            <div class="conditions-manager">
              <div
                v-for="(data, index) in selectedElement.data.data"
                :key="data.id || index"
                class="conditions-config-item"
                :class="{
                  'default-branch-config': data.id === 'branch_default',
                }"
              >
                <div class="control">
                  <!-- 折叠/展开按钮 -->
                  <span
                    v-if="data.id !== 'branch_default'"
                    class="collapse-arrow"
                    :class="{ collapsed: data.collapsed }"
                    @click="data.collapsed = !data.collapsed"
                  ></span>

                  <input
                    v-if="data.id !== 'branch_default'"
                    type="text"
                    v-model="data.label"
                    @input="emitUpdateElement"
                    placeholder="分支显示名称"
                    class="full-width-input"
                  />

                  <span v-else class="default-branch-label-display">
                    {{ data.label }}
                  </span>
                  <button
                    v-if="data.id !== 'branch_default'"
                    @click="removeCondition(index)"
                    class="remove-linked-knowledge-button"
                  >
                    <MinusCircleOutlined />
                  </button>
                </div>

                <div v-show="!data.collapsed" class="foldable-part">
                  <template v-if="data.id !== 'branch_default'">
                    <div class="conditions-logic-input-group">
                      <label class="inline-label">左值</label>
                      <select v-model="data.lvalue" @change="emitUpdateElement">
                        <option value="" disabled>请选择...</option>
                        <option value="$result">$result（上一轮输出）</option>
                        <option value="$input">$input（管线输入）</option>
                        <option value="$user">$user（用户提问）</option>
                        <option disabled>--------</option>
                        <option value="projectId">projectId</option>
                        <option value="chatId">chatId</option>
                        <option value="content">content</option>
                      </select>
                    </div>

                    <div class="conditions-logic-input-group">
                      <label class="inline-label">关系</label>
                      <select
                        v-model="data.operator_string"
                        @change="emitUpdateElement"
                      >
                        <option value="" disabled>请选择关系</option>
                        <option value="为空">为空</option>
                        <option value="不为空">不为空</option>
                        <option value="等于">等于</option>
                        <option value="不等于">不等于</option>
                        <option value="包含">包含</option>
                        <option value="不包含">不包含</option>
                      </select>
                    </div>

                    <div
                      v-if="
                        data.operator_string !== '为空' &&
                        data.operator_string !== '不为空'
                      "
                      class="conditions-logic-input-group"
                    >
                      <label class="inline-label">右值</label>
                      <textarea
                        type="text"
                        v-model="data.rvalue"
                        @input="emitUpdateElement"
                        placeholder="比较值"
                      />
                    </div>
                  </template>
                </div>
              </div>

              <button @click="addCondition" class="add-conditions-button">
                添加新条件
              </button>
            </div>
          </div>

          <div v-else-if="selectedElement.type === 'parallel'">
            <p class="workflow-hint workflow-hint--accent">
              <strong>Fork · 并行意图</strong><br />
              从本节点拉出<strong>多条</strong>下级连线，表示这些支路希望可以<strong>同时进行</strong>（例如多起独立检索或并行调用）。
              真正并发需要执行引擎：<code>Task.WhenAll</code> / 异步
              DAG、限流与错误策略；最后往往还需要「合并/join」节点把多路结果合成一条上下文。
              若后端仍为<strong>顺序单路径</strong>遍历，画布上的并行仅作产品设计示意。
            </p>
          </div>
        </div>

        <div v-else-if="isEdge(selectedElement)">
          <div class="form-item">
            <label>起点节点</label>
            <input
              type="text"
              :value="getDisplayName(selectedElement.source)"
              disabled
            />
          </div>
          <div class="form-item">
            <label>终点节点</label>
            <input
              type="text"
              :value="getDisplayName(selectedElement.target)"
              disabled
            />
          </div>
        </div>

        <div v-else class="empty-panel-placeholder">
          <p>请点击节点或连线进行编辑。</p>
        </div>
      </div>
    </div>
    <a-button
      v-if="selectedElement"
      @click="emitDeleteElement"
      class="delete-button"
      type="danger"
      :loading="loading"
      :disabled="loading"
    >
      <template #icon v-if="loading"> </template>
      删除选中项
    </a-button>
    <div v-else class="empty-panel">
      <div class="empty-panel__inner">
        <span class="empty-panel__mark" aria-hidden="true"></span>
        <p class="empty-panel__title">尚未选中元素</p>
        <p class="empty-panel__text">
          在画布上点击某个节点或连线，即可在此处修改名称、模型、分支条件或与知识库的关联。
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { defineProps, defineEmits, computed, ref, onMounted, watch } from "vue";
import agent from "@/api/agent";
import { PlusCircleOutlined, MinusCircleOutlined } from "@ant-design/icons-vue";
import { Button as AButton } from "ant-design-vue";

const props = defineProps({
  selectedElement: Object,
  nodes: {
    type: Array,
    default: () => [],
  },
  loading: {
    type: Boolean,
    default: false,
  },
});

/** placeholder 内含字面量 {{…}}，须用脚本常量避免被模板当成插值。 */
const startContextTemplatePlaceholder =
  "留空则管线起点 = 用户输入。非空时支持 {{user}} / {{content}}（均为用户输入）；开始时尚无上一轮输出，勿依赖 {{result}}。";

const projectOptions = ref([]);
const aiModelOptions = ref([]);
const defaultAiModelId = ref("");
const MCPModelOptions = ref([]);

const applyDefaultAiModelIfEmpty = (element) => {
  if (
    !element ||
    element.type !== "ai" ||
    !defaultAiModelId.value ||
    element.data?.data?.id
  ) {
    return false;
  }
  element.data.data.id = defaultAiModelId.value;
  return true;
};

const fetchAiModels = async () => {
  try {
    const [listRes, defaultRes] = await Promise.all([
      agent.model.list({ type: 1 }),
      agent.model.default(),
    ]);
    if (listRes.data) {
      aiModelOptions.value = listRes.data;
    }
    if (defaultRes?.data?.id) {
      defaultAiModelId.value = defaultRes.data.id;
    } else if (listRes.data?.length) {
      defaultAiModelId.value = listRes.data[0].id;
    }
    if (
      props.selectedElement &&
      applyDefaultAiModelIfEmpty(props.selectedElement)
    ) {
      emitUpdateElement();
    }
  } catch (error) {
    console.error("获取 AI 模型列表失败:", error);
  }
};
const fetchmcpModels = async () => {
  //获取mcp列表
  try {
    const response = await agent.mcp.list();
    if (response.data) {
      MCPModelOptions.value = response.data;
    }
  } catch (error) {
    console.error("获取 AI 模型列表失败:", error);
  }
  // MCPModelOptions.value = [
  //   { MCPId: 'mcp_001', name: 'MCP模型一' },
  //   { MCPId: 'mcp_002', name: 'MCP模型二' },
  //   { MCPId: 'mcp_003', name: 'MCP模型三' },
  // ];
};
const fetchProjects = async () => {
  // 获取应用列表
  try {
    const response = await agent.project.list();
    if (response.data) {
      projectOptions.value = response.data;
    }
  } catch (error) {
    console.error("获取应用列表失败:", error);
  }
};

const emit = defineEmits([
  "updateElement",
  "deleteElement",
  "deleteCondition",
  "openKnowledgeSelector",
]);

const isNode = (element) =>
  element && "type" in element && !("source" in element);

const isEdge = (element) =>
  element && "source" in element && "target" in element;

const TYPE_LABELS = {
  start: "开始",
  knowledge: "知识库检索",
  ai: "AI 推理",
  output: "输出",
  multiConditional: "多路分支",
  parallel: "并行分支",
  project: "子应用调用",
};

const panelKind = computed(() => {
  const el = props.selectedElement;
  if (!el) return "";
  return isEdge(el) ? "连线" : "节点";
});

const panelHeadline = computed(() => {
  const el = props.selectedElement;
  if (!el) return "";
  if (isEdge(el)) return "连接关系";
  const label = el.data?.label?.trim();
  if (label) return label;
  return TYPE_LABELS[el.type] || el.type || "未命名节点";
});

const panelSubline = computed(() => {
  const el = props.selectedElement;
  if (!el) return "";
  if (isEdge(el)) {
    return `${getDisplayName(el.source)} → ${getDisplayName(el.target)}`;
  }
  if (TYPE_LABELS[el.type])
    return `类型 · ${TYPE_LABELS[el.type]}（${el.type}）`;
  return `类型 · ${el.type}`;
});

const emitUpdateElement = () => {
  emit("updateElement", props.selectedElement);
};

onMounted(() => {
  fetchmcpModels();
  fetchAiModels();
  fetchProjects();
});

watch(
  () => props.selectedElement,
  (el) => {
    if (applyDefaultAiModelIfEmpty(el)) {
      emitUpdateElement();
    }
  }
);

const emitDeleteElement = () => {
  emit("deleteElement");
};

const getDisplayName = (nodeId) => {
  if (!nodeId) return "未知节点";
  const node = props.nodes.find((n) => n.id === nodeId);
  return node ? node.data.label : `未知节点(${nodeId})`;
};

const openKnowledgeSelector = () => {
  if (props.selectedElement && props.selectedElement.type === "knowledge") {
    emit("openKnowledgeSelector", props.selectedElement.data.data || []);
  }
};

const removeKnowledge = (index) => {
  if (
    props.selectedElement &&
    props.selectedElement.type === "knowledge" &&
    props.selectedElement.data.data
  ) {
    const updatedKnowledges = [...props.selectedElement.data.data];
    updatedKnowledges.splice(index, 1);

    const updatedElement = {
      ...props.selectedElement,
      data: {
        ...props.selectedElement.data,
        data: updatedKnowledges,
      },
    };
    emit("updateElement", updatedElement);
  }
};

// 辅助函数：生成唯一ID
const generateUniqueId = () =>
  `cond_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

const addCondition = () => {
  //console.log("添加条件逻辑");
  if (
    props.selectedElement &&
    props.selectedElement.type === "multiConditional"
  ) {
    const newdata = {
      id: "branch_" + Date.now() + "_" + props.selectedElement.data.data.length, // 确保唯一ID
      lvalue: "",
      operator_string: "",
      rvalue: "",
      label: `条件分支 ${props.selectedElement.data.data.length}`,
    };

    const data = props.selectedElement.data.data;
    const defaultBranchIndex = data.findIndex(
      (cond) => cond.id === "branch_default"
    );

    if (defaultBranchIndex !== -1) {
      // 在默认分支之前插入新条件
      data.splice(defaultBranchIndex, 0, newdata);
    } else {
      data.push(newdata);
    }
    emitUpdateElement();
  }
};

// 删除条件逻辑
const removeCondition = (index) => {
  if (
    props.selectedElement &&
    props.selectedElement.type === "multiConditional"
  ) {
    const data = props.selectedElement.data.data;
    const dataToRemove = data[index];

    if (dataToRemove.id === "branch_default") {
      console.warn("默认分支不能被删除。");
      return;
    }

    const removeddataId = dataToRemove.id;
    const multidataalNodeId = props.selectedElement.id;

    data.splice(index, 1);
    emitUpdateElement();

    emit("deleteCondition", {
      conditionId: removeddataId,
      nodeId: multidataalNodeId,
    });
  }
};
</script>

<style scoped>
/* 全局变量和基础样式 */
.right-panel {
  /* 在这里定义变量，它们只在 .right-panel 及其子元素中生效 */
  --background-color: #f8fafc;
  --panel-background: #ffffff;
  --border-color: #e6e8f5;
  --primary-color: #6366f1;
  --danger-color: #f5222d;
  --border-radius-base: 8px;
  --box-shadow-subtle: 0 1px 3px rgba(0, 0, 0, 0.08);
  --box-shadow-hover: 0 4px 12px rgba(0, 0, 0, 0.1);

  width: 368px;
  min-width: 320px;
  max-width: 420px;
  padding: 20px;
  background: var(--panel-background);
  border-left: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  /* justify-content: space-between; */
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    "Helvetica Neue", Arial, sans-serif;
  color: #333;
}

.panel-content {
  flex-grow: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.panel-header {
  margin: 0 0 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border-color);
}

.panel-header__eyebrow {
  margin: 0 0 4px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #94a3b8;
}

.panel-header__title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  background: linear-gradient(120deg, #4f46e5, #38bdf8);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.panel-header__sub {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: #64748b;
}

.section-title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}

.workflow-hint {
  margin: 0 0 14px;
  padding: 12px 14px;
  font-size: 12px;
  line-height: 1.55;
  color: #475569;
  background: linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%);
  border: 1px solid #e2e8f0;
  border-radius: var(--border-radius-base);
}

.workflow-hint code {
  padding: 1px 6px;
  font-size: 11px;
  font-family: ui-monospace, monospace;
  background: rgba(59, 130, 246, 0.08);
  border-radius: 4px;
  color: #1d4ed8;
}

.workflow-hint--accent {
  background: linear-gradient(135deg, #faf5ff 0%, #f5f3ff 100%);
  border-color: #e9d5ff;
  color: #5b21b6;
}

.workflow-hint--accent code {
  background: rgba(124, 58, 237, 0.12);
  color: #6d28d9;
}

.inline-label {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 6px;
}

.conditions-logic-input-group {
  display: flex;
  flex-direction: column;
}

.panel-title {
  font-size: 1.8em;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 25px;
  border-bottom: 2px solid var(--border-color);
  padding-bottom: 12px;
}

.sub-panel-title {
  font-size: 1.2em;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 15px;
}

.empty-panel {
  display: flex;
  justify-content: center;
  align-items: center;
  flex: 1;
  min-height: 200px;
  padding: 16px;
}

.empty-panel__inner {
  max-width: 280px;
  text-align: center;
}

.empty-panel__mark {
  display: block;
  width: 48px;
  height: 48px;
  margin: 0 auto 14px;
  border-radius: 14px;
  background: linear-gradient(145deg, #e0e7ff, #f1f5f9);
  border: 1px solid #e2e8f0;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
}

.empty-panel__title {
  margin: 0 0 8px;
  font-size: 15px;
  font-weight: 700;
  color: #334155;
}

.empty-panel__text {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #64748b;
}

.empty-panel-placeholder {
  padding: 30px;
  text-align: center;
  color: #888;
  font-style: italic;
  background-color: #f9fafc;
  border-radius: var(--border-radius-base);
  border: 1px dashed var(--border-color);
  margin-top: 20px;
}

.property-form {
  margin-top: 20px;
  flex-grow: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}

.form-item {
  margin-bottom: 20px;
  flex-shrink: 0;
}

:deep(.form-item .ant-select .ant-select-selector) {
  padding: 12px 12px !important;
}

.form-item label {
  display: block;
  font-weight: 600;
  margin-bottom: 10px;
  color: #4a4a4a;
  font-size: 0.9em;
}

/* 统一输入框、选择框、文本域样式 */
.form-item input[type="text"],
.form-item select,
.form-item textarea 
{
  width: 100%;
  padding: 12px 14px;
  border: 1px solid #d1d5db;
  border-radius: var(--border-radius-base);
  box-sizing: border-box;
  font-size: 1em;
  line-height: 1.5;
  color: #333;
  background-color: #fff;
  transition: all 0.3s ease;
  box-shadow: inset var(--box-shadow-subtle);
}

.form-item input[type="text"]:focus,
.form-item select:focus,
.form-item textarea:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
}

.form-item textarea {
  min-height: 100px;
  resize: vertical;
}

.form-item select {
  appearance: none;
  background-image: url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http://www.w3.org/2000/svg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23666%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13.2-6.4H18.4c-6.1%200-12.1%203.4-14.8%208.9-2.7%205.4-1.7%2011.9%202.9%2016.4l128%20127.9c3.2%203.2%207.2%204.9%2011.2%204.9s8-1.7%2011.2-4.9l128-127.9c4.5-4.5%205.5-11%202.9-16.4z%22/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 14px center;
  background-size: 12px;
}

/* 禁用状态的输入框样式 */
.form-item input[disabled],
.form-item select[disabled],
.form-item textarea[disabled] {
  background-color: #eef2f6;
  color: #888;
  cursor: not-allowed;
  opacity: 0.8;
}

/* 知识库显示列表的样式 */
.knowledge-list-display {
  border: 1px solid var(--border-color);
  border-radius: var(--border-radius-base);
  padding: 12px;
  max-height: 200px;
  overflow-y: auto;
  background-color: #fcfcfc;
  margin-bottom: 15px;
}

.linked-knowledge-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: #f4f7f9;
  border: 1px solid #d8e0e5;
  border-radius: 6px;
  padding: 10px 15px;
  margin-bottom: 10px;
  transition: all 0.2s ease;
  box-shadow: var(--box-shadow-subtle);
}

.linked-knowledge-item:hover {
  background-color: #eaf1f7;
  border-color: #cdd9e0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.linked-knowledge-item:last-child {
  margin-bottom: 0;
}

.kb-info {
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  margin-right: 10px;
  /* 确保在 flex 布局中可以被正确截断 */
  min-width: 0;
}

.kb-name,
.kb-description {
  /* 新增 display: block 确保元素有宽度 */
  display: block;
  /* 文本溢出部分显示为省略号的样式 */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.kb-name {
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 3px;
}

.kb-description {
  line-height: 1.5;
  font-size: 0.8em;
  color: #8a8585;
}

.remove-linked-knowledge-button {
  background-color: #f4f7f9;
  color: #666;
  border: none;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 0.9em;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.1s ease;
  flex-shrink: 0;
}

.remove-linked-knowledge-button:hover {
  background-color: #eaf1f7;
  color: rgb(230, 18, 18);
  transform: scale(1.1);
  /* box-shadow: 0 2px 6px rgba(245, 34, 45, 0.3); */
}

.no-linked-knowledge {
  text-align: center;
  color: #a0a0a0;
  font-style: italic;
  padding: 15px;
  background-color: #f9f9f9;
  border-radius: 4px;
  margin-bottom: 0;
}

.add-knowledge-button {
  background-color: var(--primary-color);
  color: white;
  padding: 12px 15px;
  border: none;
  border-radius: var(--border-radius-base);
  cursor: pointer;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 1em;
  font-weight: 500;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.add-knowledge-button:hover {
  background-color: #40a9ff;
  box-shadow: var(--box-shadow-hover);
  transform: translateY(-2px);
}

.add-knowledge-button .icon {
  font-size: 1.2em;
}

/* 删除按钮 */
.delete-button {
  background-color: var(--danger-color);
  color: white;
  height: auto;
  padding: 8px 10px;
  border: none;
  border-radius: var(--border-radius-base);
  cursor: pointer;
  font-size: 1em;
  width: 100%;
  /* margin-top: 25px; */
  transition: all 0.3s ease;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.delete-button:hover {
  background-color: #ff4d4f;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
  transform: translateY(-2px);
}

/* 滑块样式 */
.slider-with-value {
  display: flex;
  align-items: center;
  gap: 15px;
  width: 100%;
  box-sizing: border-box;
}

.slider-with-value .ant-slider {
  flex-grow: 1;
  margin: 0;
}

.slider-with-value .slider-value {
  min-width: 45px;
  text-align: center;
  font-weight: 500;
  color: #333;
  font-size: 0.9em;
  padding: 6px 10px;
  background-color: #f0f0f0;
  border-radius: 4px;
  border: 1px solid #dcdcdc;
}

.slider-with-value .slider-value:hover {
  background-color: #e8e8e8;
  border-color: #c0c0c0;
}

/* 多条件分支设置 */
.conditions-manager {
  margin-top: 20px;
  border: 1px solid var(--border-color);
  padding: 15px;
  border-radius: var(--border-radius-base);
  background-color: #fcfcfc;
  box-shadow: var(--box-shadow-subtle);
  overflow-y: auto;
  max-height: 570px;
}

.conditions-manager > label {
  font-weight: 600;
  color: #555;
  margin-bottom: 15px;
  font-size: 1em;
  display: block;
}

.conditions-config-item {
  background-color: #ffffff;
  border: 1px solid #dcdcdc;
  border-radius: 6px;
  padding: 12px 15px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  box-shadow: var(--box-shadow-subtle);
  transition: all 0.2s ease-in-out;
}

.conditions-config-item:hover {
  border-color: var(--primary-color);
}

.full-width-input {
  width: 100%;
  padding: 8px 50px;
  border: 1px solid #fefefe;
  border-radius: 4px;
  font-size: 0.95em;
  box-sizing: border-box;
  transition: all 0.2s ease;
}

.conditions-logic-input-group select,
.conditions-logic-input-group textarea {
  width: 100%;

  padding: 8px 10px;
  border: 1px solid #b0b0b0;
  border-radius: 4px;
  font-size: 0.95em;
  box-sizing: border-box;
  transition: all 0.2s ease;
}

.add-conditions-button {
  width: 100%;
  background-color: #4caf50;
  color: white;
  border: none;
  padding: 12px 15px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 1em;
  font-weight: 500;
  transition: all 0.2s ease;
}

.add-conditions-button:hover {
  background-color: #66bb6a;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.default-branch-label-display {
  font-weight: 600;
  color: #a0a0a0;
  font-style: italic;
  text-align: center;
  display: block;
  width: 100%;
  /* padding: 8px 0; */
}
.conditions-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  padding: 8px 0;
  border-bottom: 1px solid #e0e0e0;
  margin-bottom: 12px;
}

.conditions-header:hover {
  background-color: #f5f5f5;
}

.collapse-toggle-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  background: none;
  border: 1px solid #d0d0d0;
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  color: #666;
  transition: all 0.2s ease;
}

.collapse-toggle-btn:hover {
  background-color: #f0f0f0;
  border-color: #b0b0b0;
}

.arrow {
  transition: transform 0.2s ease;
  font-size: 10px;
}

.arrow.collapsed {
  transform: rotate(-90deg);
}

/* 折叠状态下的简要信息样式 */
.conditions-summary {
  background-color: #f8f9fa;
  border: 1px solid #e9ecef;
  border-radius: 4px;
  padding: 12px;
  margin-bottom: 12px;
}

.summary-text {
  font-size: 14px;
  color: #666;
}

.branch-names {
  font-size: 12px;
  color: #999;
  font-style: italic;
}

/* 展开内容的过渡效果 */
.conditions-content {
  animation: slideDown 0.2s ease-out;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.branch-header {
  display: flex;
  align-items: center;
  margin-bottom: 4px;
}

.collapse-arrow {
  display: inline-block;
  width: 0;
  height: 0;
  margin-right: 6px;
  cursor: pointer;

  /* 默认是向下箭头 */
  border-left: 5px solid transparent;
  border-right: 5px solid transparent;
  border-bottom: 6px solid #333;
  transition: transform 0.2s ease;
}

.collapse-arrow.collapsed {
  transform: rotate(180deg); /* 折叠时箭头向上 */
}

.control {
  display: flex;
  align-items: center; /* 垂直居中 */
  gap: 8px; /* 元素间距 */
}

.remove-conditions-button {
  background-color: #f4f7f9;
  color: #666;
  border: none;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 0.9em;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.1s ease;
  flex-shrink: 0;
}

.remove-conditions-button:hover {
  background-color: #eaf1f7;
  color: rgb(230, 18, 18);
  transform: scale(1.1);
  /* box-shadow: 0 2px 6px rgba(245, 34, 45, 0.3); */
}

.foldable-part {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
