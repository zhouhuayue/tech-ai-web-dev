import { defineStore } from 'pinia';

export const useKnowledgeStore = defineStore('knowledge', {
    state: () => ({
        knowledgeBase: null // 用于存储知识库对象
    }),
    actions: {
        setKnowledgeBase(knowledge) {
            this.knowledgeBase = knowledge;
        }
    },
    getters: {
        getKnowledgeBase: (state) => state.knowledgeBase
    }
});