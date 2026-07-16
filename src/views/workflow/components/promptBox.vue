<template>
    <a-modal
      :open="visible"
      title="工作流运行状态"
      :footer="null"
      @cancel="handleCancel"
      width="800px"
    >
      <a-spin :spinning="loading">
        <a-empty v-if="!workflowNodes.length && !loading" description="暂无工作流数据" />
        <a-timeline v-else>
          <a-timeline-item
            v-for="node in workflowNodes"
            :key="node.id"
            :color="getNodeStatusColor(node.status)"
          >
            <p>
              <strong>{{ node.name }}</strong>
              <a-tag :color="getNodeStatusColor(node.status)">{{ getNodeStatusText(node.status) }}</a-tag>
            </p>
            <p v-if="node.errorMessage" style="color: red;">
              错误信息: {{ node.errorMessage }}
            </p>
            <a-collapse :bordered="false" style="background-color: #f7f7f7; margin-top: 10px;">
              <a-collapse-panel key="config" header="点击查看节点配置详情">
                <pre>{{ JSON.stringify(node.config, null, 2) }}</pre>
              </a-collapse-panel>
            </a-collapse>
          </a-timeline-item>
        </a-timeline>
  
        <div style="text-align: right; margin-top: 20px;">
          <a-button type="primary" @click="handleOk" :disabled="!isWorkflowFinished">
            已完成
          </a-button>
        </div>
      </a-spin>
    </a-modal>
  </template>
  
  <script>
  import { Modal, Spin, Timeline, Tag, Collapse, Button, Empty } from 'ant-design-vue';
  
  export default {
    components: {
      AModal: Modal,
      ASpin: Spin,
      ATimeline: Timeline,
      ATimelineItem: Timeline.Item,
      ATag: Tag,
      ACollapse: Collapse,
      ACollapsePanel: Collapse.Panel,
      AButton: Button,
      AEmpty: Empty, 
    },
    props: {
      visible: {
        type: Boolean,
        default: false,
      },
      workflowId: {
        type: [String, Number],
        default: null,
      },
    },
    data() {
      return {
        loading: false,
        workflowData: {
          nodes: [],
          status: 'pending', // 'running', 'success', 'failed'
        },
        fetchIntervalId: null,
      };
    },
    watch: {
      visible(newVal) {
        if (newVal && this.workflowId) {
          this.fetchWorkflowStatus();
          this.startPollingWorkflowStatus();
        } else if (!newVal) {
          this.stopPollingWorkflowStatus();
          this.resetState(); 
        }
      },
      workflowId(newVal, oldVal) {
        if (this.visible && newVal && newVal !== oldVal) {
          this.fetchWorkflowStatus();
          this.startPollingWorkflowStatus(); 
        }
      }
    },
    computed: {
      workflowNodes() {
        return this.workflowData.nodes || [];
      },
      isWorkflowFinished() {
        return this.workflowData.status === 'success' || this.workflowData.status === 'failed';
      },
    },
    beforeDestroy() {
      this.stopPollingWorkflowStatus();
    },
    methods: {
      resetState() {
        this.workflowData = {
          nodes: [],
          status: 'pending',
        };
        this.loading = false;
      },
      async fetchWorkflowStatus() {
        if (!this.workflowId) {
          console.warn('Workflow ID is not provided.');
          this.loading = false;
          return;
        }
        this.loading = true;
        try {
          // const response = await axios.get(`/api/workflow/${this.workflowId}/status`);
          // this.workflowData = response.data;
  
          // 模拟不同阶段的数据，以便演示
          const mockDataMap = {
            'workflow-001': {
              pending: {
                status: 'running',
                nodes: [
                  { id: 'n1', name: '数据导入', status: 'pending', config: { source: 'CRM' } },
                  { id: 'n2', name: '数据预处理', status: 'pending', config: { step: '清洗' } },
                ],
              },
              running1: {
                status: 'running',
                nodes: [
                  { id: 'n1', name: '数据导入', status: 'success', config: { source: 'CRM' } },
                  { id: 'n2', name: '数据预处理', status: 'running', config: { step: '清洗' } },
                ],
              },
              running2: {
                status: 'running',
                nodes: [
                  { id: 'n1', name: '数据导入', status: 'success', config: { source: 'CRM' } },
                  { id: 'n2', name: '数据预处理', status: 'success', config: { step: '清洗' } },
                  { id: 'n3', name: '模型训练', status: 'running', config: { model: 'RF' } },
                ],
              },
              success: {
                status: 'success',
                nodes: [
                  { id: 'n1', name: '数据导入', status: 'success', config: { source: 'CRM' } },
                  { id: 'n2', name: '数据预处理', status: 'success', config: { step: '清洗' } },
                  { id: 'n3', name: '模型训练', status: 'success', config: { model: 'RF' } },
                  { id: 'n4', name: '结果输出', status: 'success', config: { target: 'DB' } },
                ],
              },
              failed: {
                status: 'failed',
                nodes: [
                  { id: 'n1', name: '数据导入', status: 'success', config: { source: 'CRM' } },
                  { id: 'n2', name: '数据预处理', status: 'failed', errorMessage: '数据格式不匹配', config: { step: '清洗' } },
                  { id: 'n3', name: '模型训练', status: 'pending', config: { model: 'RF' } }, // 未运行到
                ],
              }
            },
            // 可以根据不同的 workflowId 提供不同的模拟数据
            'workflow-002': { /* ... */ }
          };
  
          let currentStatusKey = 'pending';
          if (this.fetchIntervalId) { // 如果已经开始轮询
            if (this.workflowData.status === 'running' && this.workflowNodes.length === 2) {
              currentStatusKey = 'running2';
            } else if (this.workflowData.status === 'running' && this.workflowNodes.length === 0) {
               currentStatusKey = 'running1';
            }
          }
  
          // 模拟成功和失败的随机性，方便测试
          if (Math.random() > 0.8 && this.workflowData.status === 'running') {
               this.workflowData = mockDataMap[this.workflowId].failed;
          } else if (Math.random() > 0.6 && this.workflowData.status === 'running') {
              this.workflowData = mockDataMap[this.workflowId].success;
          } else {
               this.workflowData = mockDataMap[this.workflowId][currentStatusKey] || mockDataMap[this.workflowId].pending;
          }
  
  
        } catch (error) {
          console.error('Failed to fetch workflow status:', error);
          this.workflowData.status = 'failed';
          this.workflowData.nodes = [{ id: 'error', name: '获取数据失败', status: 'failed', errorMessage: error.message || '未知错误', config: {} }];
        } finally {
          this.loading = false;
          // 如果工作流已完成，停止轮询
          if (this.isWorkflowFinished) {
            this.stopPollingWorkflowStatus();
          }
        }
      },
      startPollingWorkflowStatus() {
        this.stopPollingWorkflowStatus(); // 确保每次只启动一个定时器
        // 只有在工作流未完成时才进行轮询
        if (!this.isWorkflowFinished) {
          this.fetchIntervalId = setInterval(() => {
            console.log('Polling workflow status...');
            this.fetchWorkflowStatus();
          }, 3000); // 每3秒刷新一次
        }
      },
      stopPollingWorkflowStatus() {
        if (this.fetchIntervalId) {
          clearInterval(this.fetchIntervalId);
          this.fetchIntervalId = null;
        }
      },
      handleOk() {
        // 当工作流跑通（或结束），点击“已完成”按钮，通知父组件关闭弹窗
        this.$emit('update:visible', false);
        this.$emit('workflowFinished', this.workflowData.status); // 可以把最终状态也传出去
      },
      handleCancel() {
        // 点击弹窗的关闭按钮
        this.$emit('update:visible', false);
      },
      getNodeStatusColor(status) {
        switch (status) {
          case 'success':
            return 'green';
          case 'failed':
            return 'red';
          case 'running':
            return 'blue';
          case 'pending':
            return 'grey';
          default:
            return 'blue';
        }
      },
      getNodeStatusText(status) {
        switch (status) {
          case 'success':
            return '成功';
          case 'failed':
            return '失败';
          case 'running':
            return '运行中';
          case 'pending':
            return '等待中';
          default:
            return '未知';
        }
      },
    },
  };
  </script>
  
  <style scoped>
  pre {
    background-color: #e0e0e0;
    padding: 10px;
    border-radius: 4px;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-all;
  }
  </style>