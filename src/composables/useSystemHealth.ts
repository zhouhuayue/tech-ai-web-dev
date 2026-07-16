/**
 * 系统健康状态（全链路：MCP 网关 / 各 MCP 后端 / 知识服务 / 可用工具数）。
 * 模块级单例：多个组件共用同一份轮询，不重复请求。
 */
import { ref, computed, onMounted, onUnmounted } from "vue";
import { system, type SystemHealth } from "@/api/agent";

const health = ref<SystemHealth | null>(null);
const loading = ref(false);

let timer: ReturnType<typeof setInterval> | null = null;
let subscribers = 0;

const POLL_INTERVAL_MS = 30_000;

const refresh = async () => {
  if (loading.value) return;
  loading.value = true;
  try {
    const res: any = await system.health();
    const data = res?.data?.data ?? res?.data;
    if (data && typeof data.status === "string") {
      health.value = data as SystemHealth;
    }
  } catch {
    // AgentServer 本身不可达：整条链路视为 down
    health.value = {
      status: "down",
      gatewayAlive: false,
      knowledgeAlive: false,
      mcpTotal: 0,
      mcpAlive: 0,
      toolTotal: 0,
      mcps: [],
      checkedAt: new Date().toISOString(),
    };
  } finally {
    loading.value = false;
  }
};

export function useSystemHealth() {
  onMounted(() => {
    subscribers++;
    if (!timer) {
      refresh();
      timer = setInterval(refresh, POLL_INTERVAL_MS);
    }
  });

  onUnmounted(() => {
    subscribers--;
    if (subscribers <= 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  });

  const statusText = computed(() => {
    const h = health.value;
    if (!h) return "检测中…";
    if (h.status === "healthy") return "服务正常";
    if (h.status === "down") return "服务不可用";
    return "部分能力降级";
  });

  /** 降级/故障时给用户看的一句话说明（提示条文案） */
  const degradeSummary = computed(() => {
    const h = health.value;
    if (!h || h.status === "healthy") return "";
    const parts: string[] = [];
    if (!h.gatewayAlive) {
      parts.push("工具网关离线（所有外部工具不可用）");
    } else if (h.mcpAlive < h.mcpTotal) {
      parts.push(`MCP 在线 ${h.mcpAlive}/${h.mcpTotal}（可用工具 ${h.toolTotal} 个）`);
    }
    if (!h.knowledgeAlive) parts.push("知识库服务离线");
    return parts.join("；");
  });

  return { health, loading, refresh, statusText, degradeSummary };
}
