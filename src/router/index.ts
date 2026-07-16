import { createRouter, createWebHistory } from "vue-router";

/** Vite `base`，生产/开发均为 `/ai/` */
const BASE_URL = import.meta.env.BASE_URL;
const APP_NAME = "Tech AI";

const routes: any[] = [
  {
    path: "/",
    redirect: "/home",
  },
  {
    path: "/home",
    name: "home",
    component: () => import("@/views/home/index.vue"),
    meta: { title: "首页" },
  },
  {
    path: "/chat",
    name: "chat",
    component: () => import("@/views/chat/index.vue"),
    meta: { title: "AI 对话" },
  },
  {
    path: "/knowledge",
    name: "knowledge-manager",
    component: () => import("@/views/knowledge/manager/index.vue"),
    meta: { title: "知识库管理" },
  },
  {
    path: "/knowledge-detail/:name/:knowledgeBaseId",
    name: "knowledge-detail",
    component: () => import("@/views/knowledge/detail/index.vue"),
    meta: { title: "知识库详情" },
  },
  {
    path: "/knowledge/segment/:name/:documentGuid",
    name: "knowledge-segment",
    component: () => import("@/views/knowledge/detail/segment/index.vue"),
    meta: { title: "知识库分段" },
  },
  {
    // 图片地址用 query.src 传递，避免 path 参数截断 ?exp=&sig= 签名
    path: "/knowledge/image/:name",
    name: "knowledge-image",
    component: () => import("@/views/knowledge/detail/segment/image.vue"),
    meta: { title: "知识库图片" },
  },
  {
    path: "/workflow/:projectId/:projectName",
    name: "workflow",
    component: () => import("@/views/workflow/index.vue"),
    meta: { title: "工作流编排" },
  },
  {
    path: "/project",
    name: "project-manager",
    component: () => import("@/views/projectM/index.vue"),
    meta: { title: "应用管理" },
  },
  {
    path: "/model",
    name: "model-manager",
    component: () => import("@/views/model/index.vue"),
    meta: { title: "模型管理" },
  },
  {
    path: "/login",
    name: "login",
    component: () => import("@/views/login/index.vue"),
    meta: { title: "登录" },
  },
  {
    path: "/MCP",
    name: "MCP",
    component: () => import("@/views/MCP/index.vue"),
    meta: { title: "MCP 管理" },
  },
  {
    path: "/logs",
    name: "system-logs",
    component: () => import("@/views/logs/index.vue"),
    meta: { title: "系统日志" },
  },
  {
    path: "/chat/iframe",
    name: "IframeChat",
    component: () => import("@/views/chat/IframeChat.vue"),
    meta: { title: "对话预览" },
  },
  // 未匹配路由统一回到首页
  {
    path: "/:pathMatch(.*)*",
    name: "not-found",
    redirect: "/home",
  },
];

const router = createRouter({
  history: createWebHistory(BASE_URL),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition || { top: 0 };
  },
});

router.beforeEach((to, _from, next) => {
  const pageTitle = to.meta?.title as string | undefined;
  document.title = pageTitle ? `${pageTitle} · ${APP_NAME}` : APP_NAME;

  // 鉴权已关闭：不强制登录；无 userId 时写入默认值供会话/记忆使用
  if (!localStorage.getItem("userId")) {
    localStorage.setItem("userId", "dev");
  }
  if (!localStorage.getItem("nickname")) {
    localStorage.setItem("nickname", "dev");
  }
  next();
});

export default router;
