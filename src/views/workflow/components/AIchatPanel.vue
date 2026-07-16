<template>
  <a-layout class="chat-main">
    <a-layout-header class="chat-header">
      <a-row justify="space-between" align="middle">
        <a-col>
          <a-space>
            <RobotOutlined class="header-icon" />
            <span class="header-title">{{
              currentAgent?.name || "AI助手"
            }}</span>
          </a-space>
        </a-col>
        <a-col>
          <a-tooltip title="清空对话">
            <a-button type="text" @click="clearMessages">
              <template #icon>
                <DeleteOutlined />
              </template>
            </a-button>
          </a-tooltip>
        </a-col>
      </a-row>
    </a-layout-header>
    <a-layout-content class="chat-messages" ref="messagesContainer">
      <a-list :data-source="messages" :bordered="false">
        <template #renderItem="{ item, index }">
          <a-list-item :id="`message-${index}`">
            <div
              class="message-item"
              :class="{ 'user-message': item.role === 'user' }"
            >
              <div
                class="message-avatar"
                :class="{ 'user-avatar': item.role === 'user' }"
              >
                <UserOutlined v-if="item.role === 'user'" class="avatar-icon" />
                <RobotOutlined v-else class="avatar-icon" />
              </div>
              <div class="message-content">
                <div class="message-text">
                  <template v-if="item.type === 'image'">
                    <img
                      :src="item.content"
                      class="message-image"
                      @click="previewImage(item.content)"
                    />
                  </template>
                  <template v-else-if="item.type === 'markdown'">
                    <div class="markdown-content" v-html="item.markdown"></div>
                  </template>
                  <template v-else>
                    {{ item.content }}
                  </template>
                </div>
                <div class="message-time">{{ item.time }}</div>
              </div>
            </div>
          </a-list-item>
        </template>
      </a-list>
    </a-layout-content>
    <a-layout-footer class="chat-input">
      <div class="input-wrapper">
        <a-textarea
          v-model:value="inputMessage"
          placeholder="输入消息..."
          :auto-size="{ minRows: 1, maxRows: 4 }"
          @keydown.enter.prevent="sendMessage"
          :disabled="isVoiceInputActive"
        />
        <div class="input-actions">
          <a-space>
            <a-tooltip title="语音输入">
              <a-button
                type="text"
                :class="{ active: isVoiceInputActive }"
                @click="toggleVoiceInput"
              >
                <template #icon>
                  <AudioOutlined />
                </template>
              </a-button>
            </a-tooltip>
            <a-tooltip title="语音播报">
              <a-button
                type="text"
                :class="{ active: isVoiceOutputActive }"
                @click="toggleVoiceOutput"
              >
                <template #icon>
                  <SoundOutlined />
                </template>
              </a-button>
            </a-tooltip>
            <a-tooltip title="上传图片/文件">
              <a-upload
                :show-upload-list="false"
                :before-upload="beforeUpload"
                accept="image/*, application/pdf, .doc, .docx, text/plain, .zip, .rar"
              >
                <a-button type="text">
                  <template #icon>
                    <PictureOutlined />
                  </template>
                </a-button>
              </a-upload>
            </a-tooltip>
            <a-tooltip title="联网搜索">
              <a-button type="text" @click="handleWebSearch">
                <template #icon>
                  <GlobalOutlined />
                </template>
              </a-button>
            </a-tooltip>
            <a-tooltip title="深度搜索">
              <a-button type="text" @click="handleDeepSearch">
                <template #icon>
                  <SearchOutlined />
                </template>
              </a-button>
            </a-tooltip>
            <a-tooltip title="清空输入">
              <a-button type="text" @click="clearInput">
                <template #icon>
                  <ClearOutlined />
                </template>
              </a-button>
            </a-tooltip>
            <a-tooltip title="发送消息">
              <a-button
                type="primary"
                :disabled="(!inputMessage.trim() && uploadedFileIds.length === 0) || isAiResponding"
                @click="sendMessage"
              >
                <template #icon>
                  <SendOutlined />
                </template>
              </a-button>
            </a-tooltip>
          </a-space>
        </div>
      </div>
      <div v-if="isVoiceInputActive" class="voice-input-indicator">
        <div class="voice-wave"></div>
        <span>正在聆听...</span>
      </div>
    </a-layout-footer>
    <a-image-preview-group>
      <a-image
        v-for="(image, index) in imageList"
        :key="index"
        :src="image"
        :preview="false"
        style="display: none"
      />
    </a-image-preview-group>
  </a-layout>
</template>

<script setup lang="ts">
import api from "@/api/api";
import { CHAT_STREAM_URL, sseFetchHeaders } from "@/api/agent";
import { notifyKnowledgeProposalSse } from "@/utils/notifyKnowledgeProposalSse";
import {
  formatAgentSseInsightLine,
  isPlanningOrPipelineDataType,
  tryParseMemoryObservabilityLine,
} from "@/utils/agentSseInsights";
import { ref, onUnmounted, nextTick, watch, onMounted } from "vue";
import { Modal, message } from "ant-design-vue";
import {
  UserOutlined,
  RobotOutlined,
  SendOutlined,
  DeleteOutlined,
  AudioOutlined,
  SoundOutlined,
  ClearOutlined,
  PictureOutlined,
  GlobalOutlined,
  SearchOutlined,
} from "@ant-design/icons-vue";
import MarkdownIt from "markdown-it";
import { v4 as uuidv4 } from "uuid";
import mermaid from "mermaid";
import container from "markdown-it-container";

const chatId = ref(uuidv4());

const props = defineProps({
    projectid: {
        type: String,
        required: true
    },
});

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
});

md.use(container, "mermaid", {
  validate: function (params: string) {
    return params.trim().match(/^mermaid\s*(\{.*})?$/);
  },
  render: function (tokens: any[], idx: number) {
    const token = tokens[idx];
    if (token.nesting === 1) {
      const code = tokens[idx + 1].content.trim();
      return `<div class="mermaid-diagram-container" data-mermaid-code="${encodeURIComponent(
        code
      )}">`;
    } else {
      return "</div>";
    }
  },
});

const defaultRender = md.renderer.rules.fence;
md.renderer.rules.fence = (
  tokens: any[],
  idx: number,
  options: any,
  env: any,
  self: any
) => {
  const token = tokens[idx];
  if (token.info.trim() === "mermaid") {
    const code = token.content.trim();
    return `<div class="mermaid-diagram-container" data-mermaid-code="${encodeURIComponent(
      code
    )}"></div>`;
  }
  return defaultRender!(tokens, idx, options, env, self);
};

onMounted(() => {
  mermaid.initialize({
    startOnLoad: false,
    theme: "default",
    securityLevel: "loose",
    fontFamily: "sans-serif",
  });
});

const inputMessage = ref("");
const messagesContainer = ref<HTMLElement | null>(null);
const isVoiceInputActive = ref(false);
const isVoiceOutputActive = ref(false);
const imageList = ref<string[]>([]); // image预览
const uploadedFileIds = ref<string[]>([]); // 上传文件ID列表
const isAiResponding = ref(false);
const fileUploadSessionIds = new Map<string, string>(); 
const mermaidSvgCache = new Map<string, string>(); // Mermaid SVG 缓存

const messages = ref([
  {
    role: "ai",
    content: "你好！我是AI助手，有什么可以帮你的吗？",
    time: new Date().toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    type: "text",
    markdown: "",
  },
]);

watch(
  () => props.currentAgent,
  (newValue, oldValue) => {
    if (newValue) {
      chatId.value = uuidv4();
    }
  }
);

const scrollToBottom = async () => {
  await nextTick();
  const messagesContainerEl = document.querySelector(".chat-messages");
  if (messagesContainerEl) {
    messagesContainerEl.scrollTop = messagesContainerEl.scrollHeight;
  }
};

const clearMessages = () => {
  Modal.confirm({
    title: "确认清空",
    content: "确定要清空当前对话吗？",
    okText: "确定",
    cancelText: "取消",
    onOk: () => {
      messages.value = [];
      messages.value.push({
        role: "ai",
        content: "你好！我是AI助手，有什么可以帮你的吗？",
        time: new Date().toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        type: "text",
        markdown: "",
      });
      uploadedFileIds.value = []; 
      imageList.value = []; 
      fileUploadSessionIds.clear(); 
      scrollToBottom();
    },
  });
};

const beforeUpload = async (file: File) => {
  const isLt5M = file.size / 1024 / 1024 < 5; // 文件大小限制 5MB
  if (!isLt5M) {
    message.error("文件大小不能超过 5MB！");
    return false; // 文件过大，阻止上传
  }

  const loadingKey = `upload_${file.uid}`;

  // 1. 前端立即展示文件/图片到聊天窗口
  if (file.type.startsWith("image/")) {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64 = reader.result as string;
      imageList.value.push(base64); 
      messages.value.push({
        role: "user",
        content: base64, 
        time: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
        type: "image", 
        markdown: "",
      });
      scrollToBottom();
    };
  } else {
    messages.value.push({
      role: "user",
      content: `📄文件已附加: ${file.name}`,
      time: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
      type: "text",
      markdown: "",
    });
    scrollToBottom();
  }

  message.loading({ content: `文件 ${file.name} 正在上传...`, key: loadingKey, duration: 0 });

  try {
    let currentFileId = fileUploadSessionIds.get(file.uid);
    if (!currentFileId) {
      currentFileId = uuidv4(); 
      fileUploadSessionIds.set(file.uid, currentFileId);
    }

    const fileNameParts = file.name.split('.');
    const fileExtension = fileNameParts.length > 1 ? fileNameParts.pop() : '';

    const chunkSize = 0.5 * 1024 * 1024; // 0.5 MB per chunk
    const totalChunks = Math.ceil(file.size / chunkSize);

    let backendDocumentId: string | undefined; // 【修改：新增变量】用于存储后端返回的 documentId

    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const start = chunkIndex * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunk = file.slice(start, end);
      
      const chunkFile = new File([chunk], file.name, { type: file.type });

      // 调用上传 API
      const response = await api.UploadAIconverDocument(
        fileExtension || '', 
        currentFileId,        // 传入前端生成的 fileId
        chunkIndex,           
        totalChunks,          
        chunkFile             
      );

      // 如果是最后一个分片，并且后端返回了 documentId，则捕获它
      if (chunkIndex === totalChunks - 1 && response && response.documentId) {
          backendDocumentId = response.documentId;
      }
    }

    // 只有当成功获取到后端返回的 documentId 时才添加到 uploadedFileIds
    if (backendDocumentId) {
        uploadedFileIds.value.push(backendDocumentId); 
        message.success({ content: `文件 ${file.name} 上传成功！`, key: loadingKey });
    } else {
        // 如果后端没有返回 documentId，则认为上传成功但格式不符或未返回有效ID
        message.error({ content: `文件 ${file.name} 上传成功但未获取到有效文档ID！`, key: loadingKey });
        console.error("Backend did not return a valid documentId for file:", file.name);
    }
    
    return false; // 阻止 Ant Design Upload 的默认上传行为
  } catch (error) {
    console.error("文件上传失败:", error);
    message.error({ content: `文件 ${file.name} 上传失败！`, key: loadingKey });
    fileUploadSessionIds.delete(file.uid); // 上传失败时，从session中移除
    return false;
  }
};

const handleWebSearch = () => {
  message.info("联网搜索功能开发中...");
};

const handleDeepSearch = () => {
  message.info("深度搜索功能开发中...");
};

const previewImage = (url: string) => {
  const index = imageList.value.indexOf(url);
  if (index > -1) {
    const preview = document.querySelector(".ant-image-preview") as HTMLElement;
    if (preview) {
      const img = preview.querySelectorAll("img")[index];
      if (img) {
        (img as HTMLElement).click();
      }
    }
  }
};

let currentController: AbortController | null = null;
let currentTimeoutId: ReturnType<typeof setTimeout> | null = null;

const sendMessage = async () => {
  if (!inputMessage.value.trim() && uploadedFileIds.value.length === 0) {
    message.warn("请输入消息或上传文件。");
    return;
  }
  isAiResponding.value = true; // AI 开始回复，禁用发送按钮
  const userContent = inputMessage.value;
  inputMessage.value = ""; 

  if (userContent.trim()) {
    messages.value.push({
      role: "user",
      content: userContent,
      time: new Date().toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      type: "text",
      markdown: "",
    });
  }

  const aiMessageIndex =
    messages.value.push({
      role: "ai",
      content: "AI正在思考...",
      time: new Date().toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      type: "text",
      markdown: "",
    }) - 1;
  scrollToBottom();

  const postUrl = CHAT_STREAM_URL;

  const requestBody = {
    projectId: props.projectid,
    chatId: chatId.value,
    userId: localStorage.getItem("userId") || undefined,
    content: userContent, 
    fileIds: uploadedFileIds.value, 
    stream: true,
    resumable: true,
  };

  uploadedFileIds.value = [];
  fileUploadSessionIds.clear(); 

  let isFirstMessage = true;
  let isCompleted = false;
  const insightLines: string[] = [];
  let mainStreamText = "";

  const INSIGHT_HEAD = "\n\n---\n**后端流水线**\n\n";
  const flushAiMarkdown = () => {
    const ins = insightLines.length ? INSIGHT_HEAD + insightLines.join("\n") : "";
    const thinking = messages.value[aiMessageIndex].content === "AI正在思考...";
    if (!mainStreamText && thinking && !ins) return;

    let body: string;
    if (mainStreamText) body = mainStreamText + ins;
    else if (ins) body = "**后端流水线**\n\n" + insightLines.join("\n");
    else body = "";

    messages.value[aiMessageIndex].content = body;
    messages.value[aiMessageIndex].markdown = md.render(body);
    messages.value[aiMessageIndex].type = "markdown";
    scrollToBottom();
  };

  const pushInsightLine = (line: string) => {
    insightLines.push(line);
    flushAiMarkdown();
  };

  if (currentController) {
    currentController.abort();
    currentController = null;
  }
  if (currentTimeoutId) {
    clearTimeout(currentTimeoutId);
    currentTimeoutId = null;
  }

  currentController = new AbortController();
  const signal = currentController.signal;

  let accumulatedText = "";

  try {
    const response = await fetch(postUrl, {
      method: "POST",
      headers: sseFetchHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(requestBody),
      signal: signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `HTTP error! status: ${response.status}, message: ${errorText}`
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error("Failed to get readable stream from response.");
    }
    const decoder = new TextDecoder("utf-8");

    currentTimeoutId = setTimeout(async () => {
      if (!isCompleted) {
        console.log("AIchatPanel: 请求超时，取消请求");
        if (currentController) {
          currentController.abort();
        }
        isCompleted = true;
        if (messages.value[aiMessageIndex].content === "AI正在思考...") {
          messages.value[aiMessageIndex].content =
            "AI助手回复超时。请尝试更简单的问题或稍后重试。";
        } else {
          messages.value[aiMessageIndex].content += "\n\n(回复超时结束)";
        }
        messages.value[aiMessageIndex].markdown = md.render(
          messages.value[aiMessageIndex].content
        );
        messages.value[aiMessageIndex].type = "markdown";
        scrollToBottom();
        //await renderAllMermaidDiagrams();
      }
    }, 600000);  //不能有消息一口气发十分钟吧？

    while (true) {
      if (isCompleted) {
        console.log("检测到已完成，提前退出读取循环。");
        reader.releaseLock();
        break;
      }

      const { done, value } = await reader.read();
      if (done) {
        console.log("流已结束 (done)。");
        isCompleted = true;
        break;
      }

      accumulatedText += decoder.decode(value, { stream: true });

      const lines = accumulatedText.split("\n");

      let linesToProcess = [];
      let i = 0;
      while (i < lines.length - 1) {
        if (lines[i].trim() === "" && lines[i + 1]?.trim() === "") {
          i += 2;
        } else {
          linesToProcess.push(lines[i]);
          i++;
        }
      }
      accumulatedText = lines[lines.length - 1];

      for (const line of linesToProcess) {
        if (line.startsWith("data: ")) {
          const eventDataString = line.substring(6);
          try {
            const eventData = JSON.parse(eventDataString);

            if (eventData.Type === "DONE") {
              isCompleted = true;
              break;
            }

            if (eventData.Type === "run_meta" || eventData.type === "run_meta") {
              continue;
            }

            if (
              eventData.Type &&
              isPlanningOrPipelineDataType(eventData.Type as string)
            ) {
              const formatted = formatAgentSseInsightLine(
                eventData as Record<string, unknown>
              );
              if (formatted) pushInsightLine(formatted);
              continue;
            }

            if (eventData.Type === "knowledge_update_proposed") {
              notifyKnowledgeProposalSse(eventData.Content);
              continue;
            }

            if (
              eventData.Type === "text" &&
              typeof eventData.Content === "string" &&
              eventData.Content !== ""
            ) {
              const chunk = eventData.Content as string;
              mainStreamText = isFirstMessage ? chunk : mainStreamText + chunk;
              isFirstMessage = false;
              if (
                typeof eventData.MemoryNotice === "string" &&
                eventData.MemoryNotice.trim().length > 0
              ) {
                insightLines.push(
                  `- **memory_notice**: ${eventData.MemoryNotice.trim().slice(0, 400)}`
                );
              }
              flushAiMarkdown();
              await renderAllMermaidDiagrams(aiMessageIndex);
              scrollToBottom();
              continue;
            }

            const shouldComplete =
              eventData.FinishReason ||
              eventData.finish_reason ||
              (eventData.RawRepresentation &&
                eventData.RawRepresentation.FinishReason) ||
              (eventData.Text &&
                typeof eventData.Text === "string" &&
                eventData.Text.includes("stop"));

            if (shouldComplete) {
              console.log("检测到结束标志，准备关闭连接并停止处理。");
              isCompleted = true;
              break;
            }

            let content = "";
            if (
              eventData.RawRepresentation?.ContentUpdate &&
              Array.isArray(eventData.RawRepresentation.ContentUpdate)
            ) {
              content = eventData.RawRepresentation.ContentUpdate.filter(
                (update: any) => update && typeof update.Text === "string"
              )
                .map((update: any) => update.Text)
                .join("");
            } else if (
              eventData.Text &&
              typeof eventData.Text === "string" &&
              !eventData.Text.includes("stop")
            ) {
              content = eventData.Text;
            }

            if (content) {
              mainStreamText = isFirstMessage ? content : mainStreamText + content;
              isFirstMessage = false;
              flushAiMarkdown();
              await renderAllMermaidDiagrams(aiMessageIndex);
              scrollToBottom();
            } else {
              console.log("收到不包含显示文本内容的事件:", eventData);
            }
          } catch (parseError: any) {
            console.error(
              "解析流式消息块失败或数据异常:",
              parseError,
              "原始数据:",
              eventDataString
            );
            if (messages.value[aiMessageIndex].content === "AI正在思考...") {
              messages.value[aiMessageIndex].content =
                "AI助手回复异常，请稍后重试。";
              messages.value[aiMessageIndex].markdown = md.render(
                messages.value[aiMessageIndex].content
              );
              messages.value[aiMessageIndex].type = "markdown";
              scrollToBottom();
            }
            isCompleted = true;
            break;
          }
        } else {
          const mem = tryParseMemoryObservabilityLine(line);
          if (mem) pushInsightLine(mem.lineMd);
          else if (line.trim() !== "")
            console.warn("收到非SSE格式的流数据或空行:", line);
        }
        if (isCompleted) break;
      }

      if (isCompleted) {
        reader.releaseLock();
        break;
      }
    } 
  } catch (error: any) {
    if (error.name === "AbortError") {
      console.log("请求已被用户或超时取消");
    } else {
      console.error(": fetch 请求失败:", error);
      if (messages.value[aiMessageIndex].content === "AI正在思考...") {
        messages.value[aiMessageIndex].content =
          "AI助手未能成功连接或获取完整回复。请检查网络或稍后重试。";
      } else {
        messages.value[
          aiMessageIndex
        ].content += `\n\n(连接异常或回复中断: ${error.message})`;
      }
      messages.value[aiMessageIndex].markdown = md.render(
        messages.value[aiMessageIndex].content
      );
      messages.value[aiMessageIndex].type = "markdown";
      scrollToBottom();
    }
  } finally {
    if (currentTimeoutId) {
      clearTimeout(currentTimeoutId);
      currentTimeoutId = null;
    }
    currentController = null; 
    isAiResponding.value = false; // AI 回复结束，启用发送按钮
    //await renderAllMermaidDiagrams();
  }
};

onUnmounted(() => {
  if (currentTimeoutId) {
    clearTimeout(currentTimeoutId);
  }
  if (currentController) {
    currentController.abort(); 
  }
});

const isValidMermaidCode = async (code: string): Promise<boolean> => {
  if (!code) return false;
  try {
    await mermaid.parse(code);
    return true;
  } catch (error) {
    console.warn("Mermaid 预编译/语法检查失败:", error);
    return false;
  }
};

const tryRenderMermaid = async (
  code: string,
  idPrefix: string
): Promise<string | null> => {
  try {
    const { svg } = await mermaid.render(
      `${idPrefix}-${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 9)}`,
      code
    );
    if (svg && (svg.includes("Syntax error") || svg.includes("Error:"))) {
      console.warn(
        `Mermaid: 渲染 (${idPrefix}) 后发现意外的错误信息，SVG 内容异常。`,
        code
      );
      return null;
    }
    return svg;
  } catch (error) {
    console.error(
      `Mermaid 渲染 (${idPrefix}) 失败 (捕获到异常):`,
      error,
      code
    );
    return null;
  }
};

const renderAllMermaidDiagrams = async (aiMessageIndex: number) => {
  await nextTick();

  // 获取当前正在处理的AI消息
  const currentAiMessage = messages.value[aiMessageIndex];
  if (!currentAiMessage || currentAiMessage.role !== 'ai') {
    return;
  }

  // 修改选择器，仅查询当前消息元素内部的 mermaid-diagram-container
  const containers = document.querySelectorAll<HTMLElement>(
    `#message-${aiMessageIndex} .mermaid-diagram-container` // 精确 targeting
  );

  if (containers.length === 0) {
    return;
  }

  for (const containerEl of Array.from(containers)) {
    const currentMermaidCode = decodeURIComponent(
      containerEl.dataset.mermaidCode || ""
    );

    // 如果代码为空，跳过处理
    if (!currentMermaidCode.trim()) {
      continue;
    }

    let finalSvgToDisplay: string | null = null;
    let isCodeSuccessfullyProcessed = false; // 标志位：表示是否成功获取到SVG（无论是从缓存还是新渲染）

    // 1. 优先从缓存获取 SVG
    if (mermaidSvgCache.has(currentMermaidCode)) {
      finalSvgToDisplay = mermaidSvgCache.get(currentMermaidCode)!;
      isCodeSuccessfullyProcessed = true;
      console.info(`Mermaid (${containerEl.id || 'unknown'}): 从缓存加载 SVG。`);
      console.log("缓存内容 (Mermaid):", currentMermaidCode, finalSvgToDisplay.substring(0, 100) + '...'); // 调试打印：缓存内容
    } else {
      // 2. 如果缓存中没有，则尝试预编译和渲染
      const isCodeValid = await isValidMermaidCode(currentMermaidCode);
      if (isCodeValid) {
        finalSvgToDisplay = await tryRenderMermaid(
          currentMermaidCode,
          "mermaid-final"
        );
        if (finalSvgToDisplay) {
          isCodeSuccessfullyProcessed = true;
          mermaidSvgCache.set(currentMermaidCode, finalSvgToDisplay); // 成功渲染后存入缓存
          console.info(
            `Mermaid (${containerEl.id || 'unknown'}): 预编译成功并已渲染，已加入缓存。`
          );
          console.log("新创建/缓存内容 (Mermaid):", currentMermaidCode, finalSvgToDisplay.substring(0, 100) + '...'); // 调试打印：新创建/缓存内容
        } else {
          console.warn(
            `Mermaid (${containerEl.id || 'unknown'}): 预编译成功但渲染失败。`,
            currentMermaidCode
          );
        }
      } else {
        console.warn(
          `Mermaid (${containerEl.id || 'unknown'}): 预编译失败，代码语法无效。`,
          currentMermaidCode
        );
      }
    }

    // 3. 更新 DOM：如果成功获取到 SVG (无论从缓存还是新渲染)，则更新容器内容
    if (isCodeSuccessfullyProcessed && finalSvgToDisplay) {
      containerEl.innerHTML = finalSvgToDisplay;
      containerEl.dataset.renderedMermaid = "true";
    } else {
      // 4. 如果代码未能成功处理 (无效或渲染失败)，则不改变 innerHTML，保留原有内容
      console.warn(
        `Mermaid (${containerEl.id || 'unknown'}): 渲染失败或代码无效，保留现有内容。`
      );
      // 不修改 containerEl.innerHTML，保持其现有内容
      containerEl.dataset.renderedMermaid = "error"; // 仍然标记为错误状态
    }
  }
};

const toggleVoiceInput = () => {
  isVoiceInputActive.value = !isVoiceInputActive.value;
  if (isVoiceInputActive.value) {
    startVoiceInput();
  } else {
    stopVoiceInput();
  }
};

const toggleVoiceOutput = () => {
  isVoiceOutputActive.value = !isVoiceOutputActive.value;
  if (isVoiceOutputActive.value) {
    startVoiceOutput();
  } else {
    stopVoiceOutput();
  }
};

const clearInput = () => {
  inputMessage.value = "";
};

const startVoiceInput = () => {
  console.log("开始语音输入");
  message.info("语音输入功能待实现...");
};

const stopVoiceInput = () => {
  console.log("停止语音输入");
  message.info("停止语音输入...");
};

const startVoiceOutput = () => {
  console.log("开始语音播报");
  message.info("语音播报功能待实现...");
};

const stopVoiceOutput = () => {
  console.log("停止语音播报");
  message.info("停止语音播报...");
};
</script>

<style scoped lang="scss">
.markdown-content {
  line-height: 1.6;

  h1,
  h2,
  h3 {
    margin: 1em 0 0.5em;
    font-weight: bold;
  }

  p {
    margin: 0.5em 0;
  }

  a {
    color: #1890ff;
    text-decoration: underline;
  }

  code {
    background: #f0f0f0;
    padding: 2px 4px;
    border-radius: 3px;
    font-family: monospace;
  }

  pre {
    background: #f5f5f5;
    padding: 10px;
    border-radius: 5px;
    overflow: auto;

    code {
      background: none;
      padding: 0;
    }
  }

  ul,
  ol {
    padding-left: 2em;
  }

  blockquote {
    border-left: 3px solid #ddd;
    padding-left: 1em;
    color: #666;
    margin-left: 0;
  }

  table {
    border-collapse: collapse;
    width: 100%;
    margin: 1em 0;
  }

  thead tr {
    border-bottom: 3px solid #d7d7d7;
  }

  td,
  th {
    border: 1px solid #ddd;
    padding: 8px;
  }

  th {
    background-color: #f2f2f2;
    font-weight: bold;
  }
}

.mermaid-diagram-container {
  background: #ffffff;
  padding: 10px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  margin: 15px 0;
  overflow: auto;
  text-align: center;
}

.chat-main {
    max-width: 400px;
    height: 100%;
    background: #fff;
    display: flex;
    flex-direction: column;
    border: 1px solid #e0e0e0; 
    border-radius: 8px; 
    overflow: hidden; 
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05); 
}

.chat-header {
  height: 60px;
  padding: 0 20px;
  background: #fff;
  border-bottom: 1px solid #e0e0e0;
  line-height: 60px;

  .header-icon {
    font-size: 20px;
    color: #1890ff;
  }

  .header-title {
    font-size: 16px;
    font-weight: 500;
    color: #1f2329;
  }
}

:deep(.chat-messages) {
  table {
    border-collapse: collapse;
    width: 100%;
    margin: 1em 0;
    border: 1px solid #d9d9d9;

    th {
      background-color: #fafafa;
      border: 1px solid #dedede;
      padding: 12px 8px;
      font-weight: 500;
    }

    td {
      border: 1px solid #e8e8e8;
      padding: 8px;
    }

    tr:nth-child(even) {
      background-color: #f9f9f9;
    }
  }
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  background: #f5f7fa;

  :deep(.ant-list-item) {
    padding: 0 !important;
    margin-bottom: 20px;
    border-bottom: none !important;
  }

  .message-item {
    display: flex;
    max-width: 80%;

    &.user-message {
      margin-left: auto;
      flex-direction: row-reverse;

      .message-content {
        margin-right: 12px;
        margin-left: 30px;
        align-items: flex-end;
      }

      .message-text {
        background: #1890ff;
        color: #fff;
      }
    }
  }

  .message-avatar {
    min-width: 40px;
    height: 40px;
    border-radius: 50%;
    overflow: hidden;
    background: #f0f0f0;
    display: flex;
    align-items: center;
    justify-content: center;

    &.user-avatar {
      background: #e6f7ff;
    }

    .avatar-icon {
      font-size: 24px;
      color: #666;
    }
  }

  .message-content {
    margin-left: 12px;
    display: flex;
    flex-direction: column;
  }

  .message-text {
    padding: 12px 16px;
    background: #fff;
    border-radius: 8px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    font-size: 14px;
    line-height: 1.5;
    color: #333;
    white-space: normal;
    word-break: break-all;
    word-wrap: break-word;
  }

  .message-time {
    font-size: 12px;
    color: #999;
    margin-top: 4px;
  }

  .message-image {
    max-width: 300px;
    max-height: 300px;
    border-radius: 8px;
    cursor: pointer;
    transition: transform 0.3s;

    &:hover {
      transform: scale(1.02);
    }
  }
}

.chat-input {
  padding: 20px;
  background: #fff;
  border-top: 1px solid #e0e0e0;

  .input-wrapper {
    position: relative;
    display: flex;
    flex-direction: column;
    margin-top: 4px;

    :deep(.ant-input) {
      border-radius: 8px;
      resize: none;
      background: #f5f7fa;

      &:focus {
        background: #fff;
      }

      &:disabled {
        background: #f5f5f5;
        cursor: not-allowed;
      }
    }

    .input-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 12px;

      .ant-btn {
        &.active {
          color: #1890ff;
        }
      }
    }
  }

  .voice-input-indicator {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    padding: 8px 12px;
    background: #e6f7ff;
    border-radius: 6px;
    color: #1890ff;

    .voice-wave {
      width: 20px;
      height: 20px;
      background: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="%231890ff" d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1 9c0 .55.45 1 1 1s1-.45 1-1h-1zm3.1-17.1l-.1.1V11c0 .55.45 1 1 1s1-.45 1-1V6.1l-.1-.1c-.37-.37-.87-.58-1.39-.58s-1.02.21-1.41.59z"/></svg>')
        no-repeat center;
      animation: wave 1s infinite;
    }
  }
}

@keyframes wave {
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(1.2);
  }

  100% {
    transform: scale(1);
  }
}
</style>