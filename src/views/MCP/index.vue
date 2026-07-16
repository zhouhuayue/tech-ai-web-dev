<template>
  <a-layout class="knowledge-container">
    <ManageHeader title="MCP 管理" :subtitle="statusSubtitle">
      <template #actions>
        <a-space :size="8">
          <a-input-search
            v-model:value="searchText"
            placeholder="搜索名称 / 备注"
            allow-clear
            class="search-input"
          />
          <a-select
            v-model:value="statusFilter"
            style="width: 110px"
            class="custom-select"
          >
            <a-select-option value="all">全部状态</a-select-option>
            <a-select-option value="online">在线</a-select-option>
            <a-select-option value="offline">离线</a-select-option>
          </a-select>
          <a-button :loading="statusLoading" @click="fetchMCPStatus" class="add-button">
            <template #icon>
              <ReloadOutlined />
            </template>
            刷新状态
          </a-button>
          <a-button :loading="reloading" @click="handleReload" class="add-button">
            <template #icon>
              <ThunderboltOutlined />
            </template>
            重新检测
          </a-button>
          <a-button type="primary" @click="showAddModal" class="add-button">
            <template #icon>
              <PlusOutlined />
            </template>
            添加 MCP
          </a-button>
        </a-space>
      </template>
    </ManageHeader>

    <a-layout-content class="knowledge-content">
      <a-row :gutter="[24, 24]">
        <a-col
          :xs="24"
          :sm="12"
          :md="8"
          :lg="6"
          v-for="item in filteredKnowledgeList"
          :key="item.id"
        >
          <a-card hoverable class="knowledge-card">
            <div class="card-inner-content">
              <div
                class="card-cover-overlay"
                @click.prevent="handleCardClick(item)"
              >
                <img src="/static/MCP/UI.png" alt="more" class="cover-icon" />
              </div>
              <div class="card-text-content">
                <div class="card-header-actions">
                  <a
                    type="link"
                    @click.prevent="handleCardClick(item)"
                    class="card-title"
                  >
                    {{ item.name }}
                  </a>
                  <a-dropdown :trigger="['click']">
                    <a-button type="text" class="more-actions-btn">
                      <img
                        src="/static/knowledge/more.png"
                        alt="more"
                        class="more-icon"
                      />
                    </a-button>
                    <template #overlay>
                      <a-menu>
                        <a-menu-item key="edit" @click="showEditModal(item)">
                          <EditOutlined /> 编辑
                        </a-menu-item>
                        <a-menu-item key="tools" @click="showToolsDrawer(item)">
                          <ProfileOutlined /> 查看工具
                        </a-menu-item>
                        <a-menu-item key="delete" @click="handleDelete(item)">
                          <DeleteOutlined /> 删除
                        </a-menu-item>
                      </a-menu>
                    </template>
                  </a-dropdown>
                </div>
                <p class="p-descrip">
                  {{ item.remark || item.metadata.command || item.metadata.url || "暂无备注" }}
                </p>
                <div class="card-footer-info">
                  <a-space :size="4" wrap>
                    <a-tag v-if="item.metadata.type">{{
                      item.metadata.type
                    }}</a-tag>
                    <a-tag v-else color="default">未知类型</a-tag>
                    <a-tag
                      :color="getStatus(item).loading ? 'processing' : getStatus(item).alive ? 'success' : 'error'"
                    >
                      {{ getStatus(item).loading ? "探活中" : getStatus(item).alive ? "在线" : "离线" }}
                    </a-tag>
                    <a-tag
                      v-if="getStatus(item).alive"
                      color="blue"
                      class="clickable-tag"
                      @click.stop="showToolsDrawer(item)"
                    >
                      工具 {{ getStatus(item).toolCount }}
                    </a-tag>
                    <a-tooltip
                      v-if="getStatus(item).alive && getStatus(item).latencyMs != null"
                      title="最近一次探活耗时"
                    >
                      <a-tag color="geekblue">{{ getStatus(item).latencyMs }} ms</a-tag>
                    </a-tooltip>
                    <a-tooltip
                      v-if="!getStatus(item).alive && getStatus(item).consecutiveFailures > 0"
                      :title="getStatus(item).error || '连接失败'"
                    >
                      <a-tag color="warning">连败 {{ getStatus(item).consecutiveFailures }} 次</a-tag>
                    </a-tooltip>
                  </a-space>
                  <span
                    v-if="getStatus(item).lastCheckedAt"
                    class="checked-at"
                  >
                    {{ relativeTime(getStatus(item).lastCheckedAt) }}检测
                  </span>
                </div>
              </div>
            </div>
          </a-card>
        </a-col>
      </a-row>

      <a-empty
        v-if="filteredKnowledgeList.length === 0"
        :description="emptyDescription"
        class="empty-state"
      >
        <template #image>
          <img src="/static/empty.png" alt="empty" class="empty-icon" />
        </template>
      </a-empty>
    </a-layout-content>

    <model-edit
      :visible="modalVisible"
      :is-edit="isEdit"
      :current-item="currentItem"
      @success="handleEditSuccess"
      @update:visible="(val) => (modalVisible = val)"
    />

    <a-drawer
      :open="toolsDrawerVisible"
      :title="`${toolsDrawerItem?.name || 'MCP'} 的工具`"
      width="480"
      @close="toolsDrawerVisible = false"
    >
      <div v-if="toolsDrawerStatus">
        <a-alert
          v-if="!toolsDrawerStatus.alive"
          type="error"
          show-icon
          :message="'离线'"
          :description="toolsDrawerStatus.error || '无法连接到该 MCP 服务'"
          style="margin-bottom: 16px"
        />
        <a-alert
          v-else
          type="success"
          show-icon
          :message="`在线 · 共 ${toolsDrawerStatus.toolCount} 个工具`"
          :description="drawerMeta"
          style="margin-bottom: 16px"
        />
        <a-list
          v-if="toolsDrawerStatus.tools && toolsDrawerStatus.tools.length"
          :data-source="toolsDrawerStatus.tools"
          size="small"
          bordered
        >
          <template #renderItem="{ item: tool }">
            <a-list-item>
              <a-list-item-meta :description="tool.description || '无描述'">
                <template #title>
                  <span class="tool-name">{{ tool.name }}</span>
                </template>
              </a-list-item-meta>
            </a-list-item>
          </template>
        </a-list>
        <a-empty v-else description="该 MCP 未提供工具" />
      </div>
      <a-empty v-else description="暂无状态数据（可能尚未探活）" />
    </a-drawer>
  </a-layout>
</template>

<script setup lang="ts">
import agent from "@/api/agent";
import { ref, computed } from "vue";
import { message, Modal } from "ant-design-vue";
import {
  ProfileOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons-vue";
import modelEdit from "./popup/MCP-edit.vue";
import ManageHeader from "@/components/ManageHeader.vue";
import { onMounted, onUnmounted } from "vue";

const modalVisible = ref(false);
const isEdit = ref(false);
const currentItem = ref<any>(null);
const searchText = ref("");
const statusFilter = ref<"all" | "online" | "offline">("all");
const tipsMenu = ref("加载中...");

const knowledgeList = ref<any[]>([]);

// 每个 MCP 的运行时状态（存活/工具/延迟/最近检测），按 mcpId 归档；由 /api/MCP/Tools 探活得到
const statusMap = ref<Record<string, any>>({});
const statusLoading = ref(false);
const reloading = ref(false);
// 网关自身是否在线：null=未知，false=网关未运行，true=网关在线
const gatewayOnline = ref<boolean | null>(null);
let statusTimer: ReturnType<typeof setInterval> | null = null;

const toolsDrawerVisible = ref(false);
const toolsDrawerItem = ref<any>(null);

const toolsDrawerStatus = computed(() => {
  if (!toolsDrawerItem.value) return null;
  return statusMap.value[toolsDrawerItem.value.id] || null;
});

// 抽屉里在线时的补充说明：最近检测时间 + 探活耗时
const drawerMeta = computed(() => {
  const s = toolsDrawerStatus.value;
  if (!s) return "";
  const parts: string[] = [];
  if (s.latencyMs != null) parts.push(`探活耗时 ${s.latencyMs} ms`);
  if (s.lastCheckedAt) parts.push(`${relativeTime(s.lastCheckedAt)}检测`);
  return parts.join(" · ");
});

// 头部副标题：汇总在线/离线数量（网关不可用时明确提示）
const statusSubtitle = computed(() => {
  const total = knowledgeList.value.length;
  if (gatewayOnline.value === false) return `共 ${total} 个 MCP · 网关未运行`;
  const values = Object.values(statusMap.value) as any[];
  const online = values.filter((s) => s.alive).length;
  if (!values.length) return `共 ${total} 个 MCP`;
  return `共 ${total} 个 MCP · 在线 ${online} · 离线 ${total - online}`;
});

const getStatus = (item: any) => {
  const s = statusMap.value[item.id];
  if (!s) {
    return {
      loading: statusLoading.value,
      alive: false,
      toolCount: 0,
      tools: [],
      error: "",
      latencyMs: null,
      lastCheckedAt: null,
      consecutiveFailures: 0,
    };
  }
  return { loading: false, ...s };
};

// 相对时间：把后端 LastCheckedAt 转成“x 秒/分钟前”
const relativeTime = (iso: string) => {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const diff = Math.max(0, Date.now() - t);
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec} 秒前`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} 分钟前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} 小时前`;
  return `${Math.floor(hour / 24)} 天前`;
};

// 搜索(名称/备注) + 在线状态筛选
const filteredKnowledgeList = computed(() => {
  const kw = searchText.value.trim().toLowerCase();
  return knowledgeList.value.filter((item) => {
    const matchKw =
      !kw ||
      String(item.name ?? "").toLowerCase().includes(kw) ||
      String(item.remark ?? "").toLowerCase().includes(kw);
    if (!matchKw) return false;
    if (statusFilter.value === "all") return true;
    const alive = getStatus(item).alive;
    return statusFilter.value === "online" ? alive : !alive;
  });
});

// 空状态文案：区分“无数据/无匹配”
const emptyDescription = computed(() =>
  knowledgeList.value.length === 0 ? tipsMenu.value : "没有符合条件的 MCP"
);

const showAddModal = () => {
  isEdit.value = false;
  currentItem.value = null; // 清空当前编辑项
  modalVisible.value = true;
};

const showEditModal = (item: any) => {
  isEdit.value = true;
  currentItem.value = item;
  modalVisible.value = true;
};

// 重新加载数据的方法
const fetchMCPList = async () => {
  try {
    tipsMenu.value = "加载中...";
    const response = await agent.mcp.list();
    // 解析 metadata 字段
    const parsedData = response.data.map((item: any) => {
      if (item.metadata) {
        try {
          item.metadata = JSON.parse(item.metadata);
        } catch (e) {
          console.error("解析 metadata 失败", e);
          item.metadata = {};
        }
      } else {
        item.metadata = {};
      }
      return item;
    });
    knowledgeList.value = parsedData;
    tipsMenu.value = "暂无数据";
    fetchMCPStatus();
  } catch (error) {
    console.error("获取MCP列表失败:", error);
    message.error("获取MCP列表失败，请稍后重试");
    tipsMenu.value = "加载失败";
  }
};

// 探测网关是否在线（区分“网关未运行”与“单个 MCP 离线”）
const fetchGatewayHealth = async () => {
  try {
    const response = await agent.mcp.gatewayHealth();
    gatewayOnline.value = !!response?.data;
  } catch (error) {
    gatewayOnline.value = false;
  }
};

// 探活并拉取每个 MCP 的存活状态与工具列表（含延迟/最近检测/连败次数）
const fetchMCPStatus = async () => {
  try {
    statusLoading.value = true;
    fetchGatewayHealth();
    const response = await agent.mcp.tools();
    const list = response?.data || [];
    const map: Record<string, any> = {};
    list.forEach((d: any) => {
      map[d.mcpId] = {
        alive: !!d.alive,
        toolCount: d.toolCount ?? (d.tools ? d.tools.length : 0),
        tools: d.tools || [],
        error: d.error || "",
        latencyMs: d.latencyMs ?? null,
        lastCheckedAt: d.lastCheckedAt || null,
        consecutiveFailures: d.consecutiveFailures ?? 0,
      };
    });
    statusMap.value = map;
  } catch (error) {
    console.error("获取MCP状态失败:", error);
  } finally {
    statusLoading.value = false;
  }
};

// 触发网关立即重新检测所有连接，然后刷新状态
const handleReload = async () => {
  try {
    reloading.value = true;
    fetchGatewayHealth();
    const response = await agent.mcp.reload();
    const list = response?.data || [];
    const map: Record<string, any> = {};
    list.forEach((d: any) => {
      map[d.mcpId] = {
        alive: !!d.alive,
        toolCount: d.toolCount ?? (d.tools ? d.tools.length : 0),
        tools: d.tools || [],
        error: d.error || "",
        latencyMs: d.latencyMs ?? null,
        lastCheckedAt: d.lastCheckedAt || null,
        consecutiveFailures: d.consecutiveFailures ?? 0,
      };
    });
    statusMap.value = map;
    message.success("已触发重新检测");
  } catch (error) {
    console.error("重新检测失败:", error);
    message.error("重新检测失败，请稍后重试");
  } finally {
    reloading.value = false;
  }
};

const showToolsDrawer = (item: any) => {
  toolsDrawerItem.value = item;
  toolsDrawerVisible.value = true;
};

const handleEditSuccess = () => {
  fetchMCPList();
};

const handleDelete = (item: any) => {
  Modal.confirm({
    title: "确认删除",
    content: `确定要删除MCP"${item.name}"吗？`,
    okText: "确定",
    cancelText: "取消",
    onOk: async () => {
      try {
        await agent.mcp.delete(item.id);
        const index = knowledgeList.value.findIndex((k) => k.id === item.id);
        if (index !== -1) {
          knowledgeList.value.splice(index, 1);
          message.success("删除成功");
        }
      } catch (error) {
        console.error("删除模型失败:", error);
        message.error("删除模型失败，请稍后重试");
      }
    },
  });
};

const handleCardClick = (item: any) => {
  showToolsDrawer(item);
};

onMounted(() => {
  fetchGatewayHealth();
  fetchMCPList();
  // 每 10s 自动轮询一次状态，页面无需手动刷新即可反映在线/离线变化
  statusTimer = setInterval(() => {
    if (knowledgeList.value.length > 0) {
      fetchMCPStatus();
    } else {
      fetchGatewayHealth();
    }
  }, 10000);
});

onUnmounted(() => {
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }
});
</script>

<style scoped lang="scss">
@use "@/styles/brand.scss" as brand;

.knowledge-container {
  min-height: 100vh;
  background: linear-gradient(rgba(99, 102, 241, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(99, 102, 241, 0.06) 1px, transparent 1px),
    linear-gradient(135deg, #f4f6ff 0%, #eef1fb 50%, #f7f0fc 100%);
  background-size: 22px 22px, 22px 22px, 100% 100%;
  display: flex;
  flex-direction: column;
  padding: 0;

  .knowledge-header {
    background: rgba(255, 255, 255, 0.85);
    backdrop-filter: blur(12px);
    padding: 0;
    box-shadow: 0 4px 22px rgba(99, 102, 241, 0.1);
    border-bottom-left-radius: 16px;
    border-bottom-right-radius: 16px;
    position: sticky;
    top: 0;
    z-index: 100;
    min-height: 72px;

    :deep(.ant-page-header) {
      padding: 16px 32px;
    }

    .custom-select {
      border-radius: 8px;
      .ant-select-selector {
        border-radius: 8px !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
      }
    }

    .add-button {
      border-radius: 8px;
      font-weight: 500;
    }
  }

  .search-input {
    width: 200px;
  }

  .knowledge-content {
    padding: 32px 32px;
  }

  :deep(.ant-card-body) {
    padding: 0;
  }

  :deep(.more-actions-btn) {
    padding: 0;
    border-radius: 8px;
    right: 0;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    &:hover {
      background-color: #ffffffa8;
    }
    .more-icon {
      height: 32px;
      width: 32px;
    }
  }

  .knowledge-card {
    transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
    border-radius: 16px;
    overflow: hidden;
    border: 1px solid rgba(99, 102, 241, 0.18);
    height: 100%;
    position: relative;
    background-color: #fff;

    &:hover {
      transform: translateY(-6px);
      border-color: rgba(99, 102, 241, 0.4);
      box-shadow: 0 16px 40px rgba(99, 102, 241, 0.18);
    }

    .card-inner-content {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .card-cover-overlay {
      position: relative;
      height: 160px;
      background: linear-gradient(135deg, #38bdf8 0%, #6366f1 55%, #d946ef 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;

      &::after {
        content: "";
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 70%;
        background: linear-gradient(
          to top,
          rgba(255, 255, 255, 1) 0%,
          rgba(255, 255, 255, 0) 100%
        );
        pointer-events: none;
      }

      .cover-icon {
        height: 64px;
        width: 64px;
        color: rgba(255, 255, 255, 0.9);
        z-index: 1;
      }
    }

    .card-text-content {
      position: relative;
      margin-top: -60px;
      padding: 24px;
      z-index: 2;

      .card-header-actions {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 8px;

        .card-title {
          font-size: 20px;
          font-weight: 700;
          color: #262626;
          transition: color 0.3s;
          line-height: 1.2;
          margin-right: 12px;
          flex-grow: 1;
          &:hover {
            color: brand.$brand;
          }
        }
      }
    }

    .p-descrip {
      font-size: 14px;
      color: #8c8c8c;
      margin-top: 4px;
      margin-bottom: 16px;
      height: 40px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }

    .card-footer-info {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      padding-top: 16px;
      border-top: 1px solid #f0f0f0;

      .file-count {
        color: #8c8c8c;
        font-size: 14px;
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .checked-at {
        color: #a0a0a0;
        font-size: 12px;
        white-space: nowrap;
      }
    }
  }

  .clickable-tag {
    cursor: pointer;
  }

  .tool-name {
    font-weight: 600;
    color: #262626;
  }

  .empty-state {
    padding: 88px 0;
    .empty-icon {
      height: 128px;
      width: 128px;
    }
    :deep(.ant-empty-description) {
      margin-top: 48px;
      font-size: 16px;
      color: #8c8c8c;
    }
  }
}
</style>
