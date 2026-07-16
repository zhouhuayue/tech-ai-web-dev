<template>
  <div ref="chartRef" class="echarts-container"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import {
  TitleComponent,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  ToolboxComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';

echarts.use([
  TitleComponent,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  ToolboxComponent,
  BarChart,
  LineChart,
  CanvasRenderer,
]);

const props = defineProps<{
  options: EChartsOption | null;
}>();

const chartRef = ref<HTMLElement | null>(null);
let myChart: echarts.ECharts | null = null;

const initChart = async () => {
  if (!chartRef.value) return;

  if (myChart) {
    myChart.dispose();
  }

  if (!props.options || (props.options as { error?: string }).error) {
    chartRef.value.innerHTML =
      '<div style="text-align: center; padding: 20px;">暂无数据或数据错误</div>';
    return;
  }

  myChart = echarts.init(chartRef.value, 'light');
  myChart.setOption(props.options);
};

const resizeChart = () => {
  myChart?.resize();
};

onMounted(() => {
  initChart();
  window.addEventListener('resize', resizeChart);
});

onUnmounted(() => {
  if (myChart) {
    myChart.dispose();
    myChart = null;
  }
  window.removeEventListener('resize', resizeChart);
});

watch(
  () => props.options,
  () => {
    initChart();
  },
  { deep: true }
);
</script>

<style scoped>
.echarts-container {
  min-width: 500px;
  max-width: 600px;
  max-height: 500px;
  min-height: 350px;
  margin-top: 10px;
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}
</style>
