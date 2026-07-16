// NodeTypes.js
import { markRaw, defineComponent, h } from "vue";
import { Handle, Position } from "@vue-flow/core"; // 引入 Handle 和 Position
import IfElseMultiConditionNode from "./components/IfElseMultiConditionNode.vue";

// 普通节点：glass 质感 + 渐变顶条 + 类型角标 kindLabel（短标签）
const createNodeComponent = (defaultLabel, defaultColor, kindLabel) =>
  markRaw(
    defineComponent({
      props: ["data", "selected"],
      setup(props) {
        const accent = () => props.data?.color || defaultColor;
        const body = h("div", { class: "wf-node-card__body" }, [
          props.data?.icon
            ? h(
                "div",
                {
                  class: "wf-node-card__icon-bg",
                  style: { "--icon-tint": accent() },
                },
                h("span", { class: "wf-node-card__emoji" }, props.data.icon)
              )
            : null,
          h("div", { class: "wf-node-card__main" }, [
            h(
              "span",
              { class: "wf-node-card__title" },
              props.data?.label || defaultLabel
            ),
            kindLabel
              ? h("span", { class: "wf-node-card__kind" }, kindLabel)
              : null,
          ]),
        ]);

        return () =>
          h(
            "div",
            {
              class: {
                "wf-node-card": true,
                "wf-node-card--selected": props.selected,
              },
              style: { "--wf-accent": accent() },
            },
            [
              h(Handle, {
                type: "source",
                position: Position.Top,
                id: "s-top",
              }),
              h(Handle, {
                type: "source",
                position: Position.Right,
                id: "s-right",
              }),
              h(Handle, {
                type: "source",
                position: Position.Bottom,
                id: "s-bottom",
              }),
              h(Handle, {
                type: "source",
                position: Position.Left,
                id: "s-left",
              }),
              h(Handle, {
                type: "target",
                position: Position.Top,
                id: "t-top",
              }),
              h(Handle, {
                type: "target",
                position: Position.Right,
                id: "t-right",
              }),
              h(Handle, {
                type: "target",
                position: Position.Bottom,
                id: "t-bottom",
              }),
              h(Handle, {
                type: "target",
                position: Position.Left,
                id: "t-left",
              }),
              body,
            ]
          );
      },
    })
  );

// ... (nodeTypes 和 nodeTypesMap 保持不变)
const nodeTypes = [
  {
    id: "start",
    name: "开始",
    group: "流程",
    description: "会话入口：由此开始沿连线执行后续节点。",
    color: "#6366f1",
    icon: "🚩",
    initialData: {
      label: "开始节点",
      color: "#6366f1",
      data: {
        FlowSystemPrompt: "",
        InitialContextTemplate: "",
      },
    },
  },
  {
    id: "knowledge",
    name: "知识库检索",
    group: "认知与数据",
    description: "从已选知识库检索片段，注入下游上下文。",
    color: "#f59e0b",
    icon: "📚",
    initialData: {
      label: "知识库节点",
      color: "#f59e0b",
      data: [],
    },
  },
  {
    id: "ai",
    name: "AI 推理",
    group: "认知与数据",
    description: "选择模型与提示词，完成核心生成或推理步骤。",
    color: "#dc2626",
    icon: "🤖",
    initialData: {
      label: "AI引擎节点",
      color: "#dc2626",
      data: { id: null, temperature: 0.5, max_tokens: 1000, SystemPrompt: "", MCP: null},
    },
  },
  {
    id: "output",
    name: "输出 / 结束",
    group: "流程",
    description: "将当前管道结果交给用户对话或作为流程出口。",
    color: "#10b981",
    icon: "💡",
    initialData: {
      label: "输出节点",
      color: "#10b981",
      data: { Template: "", SuppressHybridFinalSse: false },
    },
  },

  {
    id: "multiConditional",
    name: "多路分支",
    group: "路由",
    description:
      "条件互斥，只走一条分支；可走 $result/$user 等。与「并行分支」不同：后者是多路同时执行（需后端支持）。",
    color: "#00a5b1",
    icon: "🚥",
    initialData: {
      label: "多条件分支节点",
      color: "#00a5b1",
      data: [
        {
          id: "branch_" + Date.now() + "_1",
          lvalue: "", //属性
          operator_string: "", //关系
          rvalue: "", //比较值
          label: "条件分支 1", //名称
        },
        {
          id: "branch_default",
          lvalue: "",
          operator_string: "",
          rvalue: "",
          label: "默认分支",
        },
      ],
    },
  },
  {
    id: "parallel",
    name: "并行分支",
    group: "路由",
    description:
      "Fork：拉出多条下级连线表示可同时执行的路径。真正并行与结果汇聚需在执行引擎中实现 fork/join。",
    color: "#7c3aed",
    icon: "⚡",
    initialData: {
      label: "并行分支",
      color: "#7c3aed",
      data: {},
    },
  },
  {
    id: "project",
    name: "子应用调用",
    group: "认知与数据",
    description: "转接至其它已配置应用，实现能力复用与分工。",
    color: "#0ea5e9",
    icon: "🚀",
    initialData: {
      label: "应用节点",
      color: "#0ea5e9",
      data: { projectId: null },
    },
  },

  //{ id: 'ifelse', name: '条件分支', color: '#7ebab5', icon: '🔧', initialData: {label: '条件分支',color: '#7ebab5', } }
];

const nodeTypesMap = {
  start: createNodeComponent("开始节点", "#6366f1", "入口"),
  knowledge: createNodeComponent("知识库节点", "#f59e0b", "检索"),
  ai: createNodeComponent("AI引擎节点", "#dc2626", "推理"),
  output: createNodeComponent("输出节点", "#10b981", "交付"),
  project: createNodeComponent("应用节点", "#0ea5e9", "子应用"),
  parallel: createNodeComponent("并行分支", "#7c3aed", "并行"),
  multiConditional: markRaw(IfElseMultiConditionNode),
};

export { nodeTypes, nodeTypesMap };
