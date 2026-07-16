// stores/chatStore.ts
import { defineStore } from 'pinia';
import { v4 as uuidv4 } from 'uuid';

export const useChatStore = defineStore('chat', {
  state: () => ({
    messages: [] as any[],
    currentAgent: null as any,
    uploadedFiles: [] as any[],
    chatId: '',
  }),
  actions: {
    setCurrentAgent(agent: any) {
      this.currentAgent = agent;
      this.chatId = uuidv4(); // 切换 Agent 重置 chatId
      this.messages = [/* 初始化消息 */];
    },
    addMessage(message: any) {
      this.messages.push(message);
    },
    clearMessages() {
      this.messages = [/* 初始化消息 */];
    },
  },
});