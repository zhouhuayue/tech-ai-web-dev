<template>
  <a-config-provider :locale="locale" :theme="themeConfig">
    <div class="app-root">
      <router-view></router-view>
    </div>
  </a-config-provider>
</template>
<script lang="ts">
import { defineComponent } from "vue";
import zhCN from 'ant-design-vue/es/locale/zh_CN';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
dayjs.locale('zh-cn');

const themeConfig = {
  token: {
    colorPrimary: '#6366f1',
    colorInfo: '#6366f1',
    colorLink: '#4f46e5',
    colorSuccess: '#10b981',
    colorWarning: '#f59e0b',
    colorError: '#ef4444',
    borderRadius: 10,
    wireframe: false,
    fontSize: 14,
    fontFamily:
      "'Inter', 'PingFang SC', 'Microsoft YaHei', 'Roboto', system-ui, sans-serif",
    controlHeight: 36,
    boxShadowSecondary:
      '0 6px 16px 0 rgba(99, 102, 241, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12)',
  },
  components: {
    Button: {
      controlHeight: 38,
      borderRadius: 10,
      primaryShadow: '0 6px 18px rgba(99, 102, 241, 0.35)',
      fontWeight: 600,
    },
    Card: {
      borderRadiusLG: 16,
    },
    Input: {
      controlHeight: 40,
      borderRadius: 10,
      activeShadow: '0 0 0 3px rgba(99, 102, 241, 0.15)',
    },
    Select: {
      controlHeight: 40,
      borderRadius: 10,
    },
    Table: {
      headerBg: '#f5f6ff',
      headerColor: '#3730a3',
      borderRadius: 12,
      rowHoverBg: '#f5f6ff',
    },
    Tabs: {
      titleFontSize: 15,
    },
    Modal: {
      borderRadiusLG: 18,
    },
    Menu: {
      itemBorderRadius: 10,
      itemSelectedBg: 'rgba(99, 102, 241, 0.12)',
      itemSelectedColor: '#4f46e5',
    },
  },
};

export default defineComponent({
  name: 'App',
  setup() {
    return {
      locale: zhCN,
      themeConfig,
    };
  },
});
</script>

<style>
html,
body,
#app {
  width: 100%;
  max-width: 100vw;
  overflow-x: hidden;
}

.app-root {
  width: 100%;
  max-width: 100vw;
  min-width: 0;
  overflow-x: hidden;
}
</style>