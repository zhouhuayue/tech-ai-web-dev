<template>
  <div class="file-list-container">
    <keep-alive>
      <a-modal
        :open="visible"
        title="上传知识库文件"
        width="800px"
        @cancel="handleClose"
      >
        <div class="modal-content-wrapper"
             @dragenter="handleDragEnter"
             @dragleave="handleDragLeave"
             @dragover="handleDragOver"
             @drop="handleDrop">

          <div class="file-list-container">
            <div class="file-upload">
              <a-upload
                :fileList="localFileList"
                :multiple="true"
                :before-upload="beforeUpload"
                :customRequest="customRequest"
                :showUploadList="false"
              >
                <a-button type="primary">
                  <UploadOutlined />
                  上传文件
                </a-button>
              </a-upload>
              <div class="upload-tip">
                支持常见办公与文本格式（含 .md、.docx、.pdf、.xlsx、.pptx、.xls、.rtf、.csv、.html、图片等）；旧版
                .doc 请先另存为 .docx 或 .pdf。可拖拽上传，大文件取消较慢请耐心等待。
              </div>
            </div>
            <div class="upload-status" v-if="localFileList.length > 0">
              <span
                >已上传: {{ uploadStats.successful }} /
                {{ localFileList.length }}</span
              >
              <span class="status-indicator" :class="uploadStats.statusClass">
                {{ uploadStats.statusText }}
              </span>
            </div>
            <a-table
              :columns="columns"
              :data-source="localFileList"
              :pagination="false"
              :loading="loading"
              class="file-table"
              row-key="uid"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'name'">
                  <div class="file-name">
                    <FileOutlined class="file-icon" />
                    <span>{{ record.name }}</span>
                  </div>
                </template>
                <template v-else-if="column.key === 'size'">
                  {{ formatFileSize(record.size) }}
                </template>
                <template v-else-if="column.key === 'status'">
                  <a-tag :color="getStatusColor(record.status)">
                    {{ statusText(record.status) }}
                  </a-tag>
                  <a-progress
                    v-if="record.status === 'uploading'"
                    :percent="record.percent || 0"
                    size="small"
                    :stroke-color="'#52c41a'"
                    :show-info="false"
                  />
                </template>
                <template v-else-if="column.key === 'action'">
                  <a-space>
                    <a-tooltip title="预览">
                      <EyeOutlined
                        class="action-icon"
                        @click="handlePreview(record)"
                      />
                    </a-tooltip>
                    <a-tooltip title="删除" v-if="record.status === 'done'">
                      <DeleteOutlined
                        class="action-icon"
                        @click="handleDelete(record)"
                      />
                    </a-tooltip>
                    <a-tooltip
                      title="取消上传"
                      v-if="record.status === 'uploading'"
                    >
                      <CloseOutlined
                        class="action-icon"
                        @click="handleCancelUpload(record)"
                      />
                    </a-tooltip>
                  </a-space>
                </template>
              </template>
            </a-table>
          </div>

          <transition name="fade">
            <div v-if="isDragging" class="drag-overlay-modal">
              <div class="drag-overlay-content-modal">
                <InboxOutlined class="drag-icon-modal" />
                <p>将文件拖拽到此处上传</p>
              </div>
            </div>
          </transition>
          </div>
        <template #footer>
          <a-button key="cancel" @click="handleClose">
            {{
              uploadStats.successful === uploadStats.total &&
              uploadStats.total > 0
                ? "取消"
                : "关闭"
            }}
          </a-button>
          <a-button
            v-if="
              uploadStats.successful === uploadStats.total &&
              uploadStats.total > 0
            "
            key="next"
            type="primary"
            @click="handleNextStep"
          >
            分段
            <RightOutlined />
          </a-button>
        </template>
      </a-modal>
    </keep-alive>

    <a-modal
      :open="isSegmentPageVisible"
      title="分段页面"
      width="1000px"
      :confirm-loading="confirmLoading"
      @cancel="handleSegmentPageClose"
      @ok="handleSegmentPageOk"
    >
      <div class="file-segment-container">
        <a-spin :spinning="fetchingSegments">
          <div v-if="fetchingSegments" class="loading-state">
            <a-empty class="loading-des" description="正在加载分段数据..." :image="simpleImage" />
          </div>
          <div v-else-if="readyForSegment.length === 0" class="empty-state">
            <a-empty
              description="分段失败或暂无分段数据"
              :image="simpleImage"
            />
          </div>
          <div v-else>
            <div
              v-for="(file, fileIndex) in readyForSegment"
              :key="file.documentId"
            >
              <div class="file-header">
                <h2 class="file-title">{{ file.name }}</h2>
              </div>
              <div class="segment-list">
                <template v-if="file.segments.length === 0">
              <div class="empty-state">
                <a-empty
                  description="该类型文件不支持分段处理"
                  :image="simpleImage"
                />
              </div>
            </template>
            <template v-else>
                <a-card
                  v-for="(segment, segmentIndex) in file.segments"
                  :key="segment.paragraphId"
                  class="segment-card"
                >
                  
                  <template #title>
                    <div class="segment-card-title">
                      <template v-if="!segment.isEditing">
                        {{ segment.paragraphTitle }}
                      </template>
                      <template v-else>
                        <a-input
                          v-model:value="valuetitle"
                          placeholder="请输入标题"
                          :defalt-data="valuetitle"
                          @input="updateLiteralNumber(fileIndex, segmentIndex)"
                        />
                      </template>
                      <a-tooltip v-if="!segment.isEditing" title="编辑">
                        <EditOutlined
                          class="action-icon"
                          @click="handleEdit(fileIndex, segmentIndex)"
                        />
                      </a-tooltip>
                      <a-tooltip v-if="segment.isEditing" title="保存">
                        <CheckOutlined
                          class="action-icon"
                          @click="saveSegment(fileIndex, segmentIndex)"
                        />
                      </a-tooltip>
                    </div>
                  </template>
                  <div class="segment-card-content">
                    <a-image
                      v-if="segment.mediaUrl || segment.mediaPath"
                      :src="resolveKnowledgeStaticUrl(segment.mediaUrl || segment.mediaPath)"
                      :height="88"
                      style="border-radius: 6px; margin-bottom: 6px; object-fit: contain"
                    />
                    <template v-if="!segment.isEditing">
                      {{ segment.content }}
                    </template>
                    <template v-else>
                      <a-textarea
                        v-model:value="valuecontent"
                        placeholder="请输入内容"
                        :defalt-data="valuecontent"
                        :rows="4"
                        @input="updateLiteralNumber(fileIndex, segmentIndex)"
                      />
                    </template>
                  </div>
                  <div class="segment-card-footer">
                    <span class="segment-card-literal-number"
                      >字符数: {{ segment.literalNumber }}</span
                    >
                    <a-switch v-model:checked="segment.paragraphStatus" />
                  </div>
                </a-card>
                </template>
              </div>
            </div>
          </div>
        </a-spin>
      </div>
      <template #footer>
        <div
          style="
            display: flex;
            justify-content: flex-end;
            align-items: center;
            width: 100%;
          "
        >
          <span
            v-if="confirmLoading"
            style="color: #1890ff; font-weight: bold; margin-right: auto"
            >{{ uploadingSegmentProgressText }}</span
          >
          <div>
            <a-button key="cancel" @click="handleSegmentPageClose"
              >取消</a-button
            >
            <a-button
              key="submit"
              type="primary"
              :loading="confirmLoading"
              @click="handleSegmentPageOk"
            >
              保存
            </a-button>
          </div>
        </div>
      </template>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick, reactive } from "vue";
import { message, Modal, Empty } from "ant-design-vue"; // 引入 Empty
import {
  UploadOutlined,
  FileOutlined,
  EyeOutlined,
  DeleteOutlined,
  CloseOutlined,
  RightOutlined,
  EditOutlined,
  CheckOutlined,
  InboxOutlined, // 新增导入 InboxOutlined
} from "@ant-design/icons-vue";
import type { UploadProps, UploadFile } from "ant-design-vue";
import api from "@/api/api";
import { resolveKnowledgeStaticUrl } from "@/utils/knowledgeFileUrl";
import { v4 as uuidv4 } from "uuid";

const props = defineProps<{
  visible: boolean;
  fileList: any[];
  knowledgeId: string;
}>();

const emit = defineEmits(["update:visible", "update:fileList", "next-step"]);

const confirmLoading = ref<boolean>(false);
const loading = ref(false);
const localFileList = ref<any[]>([]);
const abortControllers = ref<Record<string, AbortController>>({});
const isSegmentPageVisible = ref(false);
const readyForSegment = ref<any[]>([]);
const fetchingSegments = ref(false); // 新增：分段数据加载状态
const valuetitle = ref("");
const valuecontent = ref("");
const totalSegmentsToUpload = ref(0);
const uploadedSegmentsCount = ref(0);
const uploadingSegmentProgressText = ref("");

const simpleImage = Empty.PRESENTED_IMAGE_SIMPLE; // 引入 Ant Design Empty 的简洁图片

// **新增：拖拽状态控制变量**
const isDragging = ref(false);
let dragCounter = 0; // 用于判断拖拽是否真正离开区域的计数器

// 从 localStorage 中获取文件列表
const getFileListFromLocalStorage = () => {
  try {
    return JSON.parse(localStorage.getItem("uploadedFileList") || "[]");
  } catch {
    return [];
  }
};
// 更新字符数
const updateLiteralNumber = (fileIndex, segmentIndex) => {
  const file = readyForSegment.value[fileIndex];
  const segment = file.segments[segmentIndex];

  const titleLength = valuetitle.value ? valuetitle.value.length : 0;
  const contentLength = valuecontent.value ? valuecontent.value.length : 0;

  // 更新字符数
  segment.literalNumber = contentLength; 
};
// 将文件列表保存到 localStorage
const saveFileListToLocalStorage = (fileList: any[]) => {
  localStorage.setItem("uploadedFileList", JSON.stringify(fileList));
};

onMounted(() => {
  localFileList.value = getFileListFromLocalStorage();
});

watch(
  () => props.fileList,
  (newVal) => {
    localFileList.value = newVal;
    saveFileListToLocalStorage(newVal);
  },
  { immediate: true }
);

watch(
  localFileList,
  (newVal) => {
    saveFileListToLocalStorage(newVal);
  },
  { deep: true }
);

// 计算上传状态统计
const uploadStats = computed(() => {
  const total = localFileList.value.length;
  const successful = localFileList.value.filter(
    (file) => file.status === "done"
  ).length;
  const uploading = localFileList.value.filter(
    (file) => file.status === "uploading"
  ).length;
  const hasError = localFileList.value.some((file) => file.status === "error");

  return {
    total,
    successful,
    statusText:
      total === 0
        ? "未上传任何文件"
        : uploading > 0
        ? "上传中..."
        : hasError
        ? "部分文件上传失败"
        : successful === total
        ? "全部上传成功"
        : "上传已暂停",
    statusClass:
      total === 0
        ? "neutral"
        : uploading > 0
        ? "uploading"
        : hasError
        ? "error"
        : successful === total
        ? "success"
        : "paused",
  };
});

const columns = [
  { title: "文件名", dataIndex: "name", key: "name", width: "40%" },
  { title: "大小", dataIndex: "size", key: "size", width: "15%" },
  { title: "状态", dataIndex: "status", key: "status", width: "25%" },
  { title: "操作", key: "action", width: "20%" },
];

// 工具函数
const formatFileSize = (size: number) =>
  size < 1024
    ? `${size}B`
    : size < 1024 * 1024
    ? `${(size / 1024).toFixed(2)}KB`
    : `${(size / 1024 / 1024).toFixed(2)}MB`;

const getStatusColor = (status: string) =>
  ({
    uploading: "processing",
    done: "success",
    error: "error",
    cancelled: "default",
  }[status] || "default");

const statusText = (status: string) =>
  ({
    uploading: "上传中",
    done: "已上传",
    error: "上传失败",
    cancelled: "已取消",
  }[status] || "未知状态");

const beforeUpload = (file: UploadFile) => {
  if (!file.size) {
    message.error("文件大小无效");
    return false;
  }
  return true;
};

const customRequest: UploadProps["customRequest"] = async ({
  file,
  onProgress,
  onSuccess,
  onError,
}) => {
  const fileId = uuidv4();
  const extension = file.name.split(".").pop() || "";
  const chunkSize = 0.5 * 1024 * 1024;
  const totalChunks = Math.ceil(file.size / chunkSize);

  // 检查文件是否已存在（使用更严格的检查，包括文件内容）
  if (
    localFileList.value.some(
      (f) => f.name === file.name && f.size === file.size
    )
  ) {
    message.warning("文件已存在");
    return;
  }

  const newFile = {
    uid: fileId,
    name: file.name,
    size: file.size,
    status: "uploading",
    percent: 0,
    url: URL.createObjectURL(file),
    startTime: Date.now(),
    lastUpdated: 0,
    progressSource: "local",
    documentId: null,
    isAllChunksUploaded: false,
  };

  localFileList.value = [...localFileList.value, newFile];
  const controller = new AbortController();
  abortControllers.value[fileId] = controller;

  try {
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      if (controller.signal.aborted) {
        removeFile(fileId, "上传已取消: {fileName}");
        return;
      }

      const chunk = file.slice(
        chunkIndex * chunkSize,
        (chunkIndex + 1) * chunkSize
      );
      const response = await api.uploadKnowledgeBaseDocument(
        props.knowledgeId,
        extension,
        fileId,
        chunkIndex,
        totalChunks,
        new File([chunk], file.name, { type: file.type }),
        { signal: controller.signal }
      );

      // 假设后端返回的response包含documentId和isAllChunksUploaded字段
      if (response.documentId) {
        newFile.documentId = response.documentId;
      }
      if (response.isAllChunksUploaded !== undefined) {
        newFile.isAllChunksUploaded = response.isAllChunksUploaded;
      }

      const serverProgress = response.progress;
      const calculatedProgress = Math.round(
        ((chunkIndex + 1) / totalChunks) * 100
      );
      const progress =
        serverProgress !== undefined ? serverProgress : calculatedProgress;

      updateFileProgress(
        fileId,
        progress,
        serverProgress !== undefined ? "server" : "local"
      );
      onProgress({ percent: progress });
    }

    updateFileStatus(fileId, "done", 100);
    message.success(`文件 ${file.name} 上传成功`);
    emit("update:fileList", localFileList.value);
    onSuccess?.("ok");
    if (newFile.isAllChunksUploaded && newFile.documentId) {
      readyForSegment.value.push(
        reactive({
          documentId: newFile.documentId,
          name: newFile.name,
          segments: [], // 将来这里 push segment 时也记得用 reactive
        })
      );

      //emit('update:fileList', localFileList.value)
      // 立即获取分段信息
      console.log(
        `文件 ${newFile.name} 上传完成，开始获取分段信息。documentId: ${newFile.documentId}`
      );
      await fetchFileSegments(newFile.documentId, newFile.name);
    }
  } catch (err) {
    if (controller.signal.aborted) {
      removeFile(fileId, "上传已取消: {fileName}");
    } else {
      console.error("上传出错:", err);
      updateFileStatus(fileId, "error");
      message.error("上传失败，请重试");
      onError?.(err as Error);
    }
  } finally {
    delete abortControllers.value[fileId];
  }
};

// 修改fetchFileSegments方法，初始化时就定义所有属性
const fetchFileSegments = async (documentId: string, fileName: string) => {
  fetchingSegments.value = true; // 开始加载
  try {
    const response = await api.getSegments({
      documentId: [documentId],
      paragraphType: 0,
      tag: [0],
      max_length: 1000,
      dataCleansing: true,
    });

    if (response && Array.isArray(response.data) && response.data.length > 0) {
      readyForSegment.value = readyForSegment.value.map((file) => {
        if (file.documentId === documentId) {
          return {
            ...file,
            segments: response.data.map((segment) =>
              reactive({
                ...segment,
                isEditing: false,
                paragraphTitle: segment.paragraphTitle || "",
                content: segment.content || "",
                literalNumber: segment.literalNumber || 0,
              })
            ),
          };
        }
        return file;
      });
    } else {
      readyForSegment.value = readyForSegment.value.map((file) => {
        if (file.documentId === documentId) {
          return {
            ...file,
            segments: [], // 清空 segments，表示无数据
            segmentFetchStatus: "failed", 
          };
        }
        return file;
      });
      message.warn(`文件 ${fileName} 未能获取到分段数据。`);
    }
  } catch (error) {
    console.error("获取文件分段失败:", error);
    message.error(`获取文件 ${fileName} 分段信息失败`);
    // 标记为失败
    readyForSegment.value = readyForSegment.value.map((file) => {
      if (file.documentId === documentId) {
        return {
          ...file,
          segments: [],
          segmentFetchStatus: "error",
        };
      }
      return file;
    });
  } finally {
    fetchingSegments.value = false; // 结束加载
  }
};

// 辅助函数：使用不可变方式更新文件进度
const updateFileProgress = (
  fileId: string,
  percent: number,
  source: string = "local"
) => {
  const index = localFileList.value.findIndex((f) => f.uid === fileId);
  if (index !== -1) {
    const updatedFile = {
      ...localFileList.value[index],
      percent,
      progressSource: source,
      lastUpdated: Date.now(),
    };

    localFileList.value = [
      ...localFileList.value.slice(0, index),
      updatedFile,
      ...localFileList.value.slice(index + 1),
    ];
  }
};

// 辅助函数：更新文件状态
const updateFileStatus = (fileId: string, status: string, percent?: number) => {
  const file = localFileList.value.find((f) => f.uid === fileId);
  if (file) {
    file.status = status;
    if (percent !== undefined) file.percent = percent;
  }
};

const removeFile = (fileId: string, messageText: string = "文件已移除") => {
  const index = localFileList.value.findIndex((f) => f.uid === fileId);
  if (index !== -1) {
    const fileName = localFileList.value[index].name;
    localFileList.value = [
      ...localFileList.value.slice(0, index),
      ...localFileList.value.slice(index + 1),
    ];
    message.warning(messageText.replace("{fileName}", fileName));
  }
};

const handlePreview = (record: any) => {
  record.url
    ? window.open(record.url, "_blank")
    : message.warning("该文件暂无预览地址");
};

const handleDelete = (record: any) => {
  const localIndex = localFileList.value.findIndex((f) => f.uid === record.uid);
  const segmentIndex = readyForSegment.value.findIndex(
    (f) => f.documentId === record.documentId
  );

  // 从localFileList中删除
  if (localIndex !== -1) {
    localFileList.value.splice(localIndex, 1);
  }

  // 从readyForSegment中删除
  if (segmentIndex !== -1) {
    readyForSegment.value.splice(segmentIndex, 1);
  }
};

const handleCancelUpload = (record: any) => {
  abortControllers.value[record.uid]?.abort();
};

const handleClose = () => {
  const hasUploadingFiles = localFileList.value.some(
    (file) => file.status === "uploading"
  );

  if (hasUploadingFiles) {
    Modal.confirm({
      title: "确认关闭",
      content: "当前有文件正在上传，关闭窗口将无法完成分段处理。确定要关闭吗？",
      onOk: () => {
        Object.values(abortControllers.value).forEach((controller) =>
          controller.abort()
        );
        emit("update:visible", false);
      },
    });
  } else {
    localFileList.value = [];
    emit("update:visible", false);
  }
};

const handleNextStep = () => {
  isSegmentPageVisible.value = true;
  emit("update:visible", false);
};

const handleSegmentPageOk = async () => {
  confirmLoading.value = true;
  totalSegmentsToUpload.value = 0; // 重置总数
  uploadedSegmentsCount.value = 0; // 重置已上传数
  for (const file of readyForSegment.value) {
    totalSegmentsToUpload.value += file.segments.length;
  }
  try {
    for (const file of readyForSegment.value) {
      for (const segment of file.segments) {
        const body = {
          paragraphId: segment.paragraphId,
          documentId: file.documentId,
          paragraphTitle: segment.paragraphTitle,
          content: segment.content,
          literalNumber: segment.literalNumber,
          paragraphStatus: segment.paragraphStatus,
          // 图片段落三件套：模态/物理路径/章节路径——不带回去图片入库后就跟原图失联
          sectionBreadcrumb: segment.sectionBreadcrumb ?? "",
          embeddingModality: segment.embeddingModality ?? "text",
          mediaPath: segment.mediaPath ?? null,
          sourceImageBase64: segment.sourceImageBase64 ?? null,
        };
        await api.createParagraph(body);
        uploadedSegmentsCount.value++; // 每成功上传一个分段就增加计数
        uploadingSegmentProgressText.value = `正在上传分段: ${uploadedSegmentsCount.value} / ${totalSegmentsToUpload.value}`;
      }
    }

    isSegmentPageVisible.value = false;
    readyForSegment.value = [];
    localFileList.value = [];
    message.success("分段保存成功");
    confirmLoading.value = false;
    emit("next-step");
  } catch (error) {
    console.error("保存分段数据失败:", error);
    confirmLoading.value = false;
  } finally {
    // 无论成功失败，重置进度文本
    uploadingSegmentProgressText.value = "";
  }
};

const handleSegmentPageClose = () => {
  isSegmentPageVisible.value = false;
};

// 编辑
const handleEdit = (fileIndex: number, segmentIndex: number) => {
  const segment = readyForSegment.value[fileIndex].segments[segmentIndex];
  valuetitle.value = segment.paragraphTitle;
  valuecontent.value = segment.content;
  console.log("编辑分段:", valuetitle.value, valuecontent.value);
  segment.isEditing = true;
};

// 修改saveSegment方法，处理临时变量保存
const saveSegment = async (fileIndex: number, segmentIndex: number) => {
  try {
    const segment = readyForSegment.value[fileIndex].segments[segmentIndex];
    if (segment.isEditing) {
      console.log(
        "保存分段:",
        fileIndex,
        segmentIndex,
        valuetitle.value,
        valuecontent.value
      );
      segment.isEditing = false;
      segment.paragraphTitle = valuetitle.value;
      segment.content = valuecontent.value;
      // 更新字符数
      updateLiteralNumber(fileIndex, segmentIndex);
    }
    valuetitle.value = "";
    valuecontent.value = "";
    message.success("保存成功");
  } catch (error) {
    console.error("保存失败:", error);
    message.error("保存失败，请重试");
  }
};

// 当分段页面显示时，确保所有文件都有分段信息
watch(isSegmentPageVisible, async (newVal) => {
  if (newVal) {
    for (const file of readyForSegment.value) {
      if (
        !file.segments ||
        file.segments.length === 0 ||
        file.segmentFetchStatus === "error" ||
        file.segmentFetchStatus === "failed"
      ) {
        await fetchFileSegments(file.documentId, file.name);
      }
    }
  }
});

// **新增：模态框拖拽事件处理函数**
const handleDragEnter = (e: DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
  dragCounter++;
  // 确保只有当实际有文件拖入且是第一次进入有效拖拽区域时才显示
  if (e.dataTransfer && e.dataTransfer.types.includes('Files') && dragCounter === 1) {
    isDragging.value = true;
  }
};

const handleDragOver = (e: DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = 'copy'; // 允许拖拽复制
  }
};

const handleDragLeave = (e: DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
  dragCounter--;
  // 当拖拽完全离开区域时隐藏
  if (dragCounter === 0) {
    isDragging.value = false;
  }
};

const handleDrop = async (e: DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
  isDragging.value = false; // 隐藏拖拽覆盖层
  dragCounter = 0; // 重置计数器

  if (e.dataTransfer && e.dataTransfer.files.length > 0) {
    const files = Array.from(e.dataTransfer.files);
    for (const file of files) {
      // 对每个文件，直接调用 customRequest 函数进行上传
      // customRequest 函数需要一个对象，其中包含 file 和三个回调函数
      customRequest({
        file: file,
        onProgress: (progressEvent) => {},
        onSuccess: (response, file) => {},
        onError: (err, file) => {
          // 上传失败的回调，例如显示错误消息
          message.error(`文件 ${file.name} 拖拽上传失败: ${err.message}`);
        },
      });
    }
  }
};
</script>

<style scoped lang="scss">
.file-list-container {
  .upload-status {
    display: flex;
    justify-content: space-between;
    margin: 16px 0;
    padding: 8px 16px;
    border-radius: 4px;
    background-color: #fafafa;
    border: 1px solid #f0f0f0;

    .status-indicator {
      &.success {
        color: #52c41a;
      }

      &.error {
        color: #ff4d4f;
      }

      &.uploading {
        color: #1890ff;
      }

      &.paused {
        color: #faad14;
      }
    }
  }

  .file-upload {
    margin-bottom: 24px;
    text-align: center;

    .upload-tip {
      margin-top: 8px;
      color: #8c8c8c;
      font-size: 12px;
    }
  }

  .file-table {
    .file-name {
      display: flex;
      align-items: center;
      gap: 8px;

      .file-icon {
        font-size: 16px;
        color: #1890ff;
      }
    }

    .action-icon {
      font-size: 16px;
      color: #8c8c8c;
      cursor: pointer;
      transition: color 0.3s;

      &:hover {
        color: #1890ff;
      }
    }
  }
}

.file-segment-container {
  margin-bottom: 20px;
}

.file-header {
  margin-bottom: 10px;
  border-bottom: 1px solid #e8e8e8;
}

.file-title {
  font-size: 18px;
  margin-bottom: 5px;
}

.segment-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(444px, 1fr));
  gap: 20px;
  margin-bottom: 10px;
}

.segment-card {
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  border-radius: 8px;
  padding: 20px;
  transition: transform 0.3s ease;

  &:hover {
    transform: translateY(-5px);
  }
}

.segment-card-title {
  font-size: 16px;
  margin-bottom: 10px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.segment-card-content {
  font-size: 14px;
  margin-bottom: 10px;
  color: #333;
  line-height: 1.5;
}

.segment-card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.segment-card-literal-number {
  font-size: 14px;
  color: #666;
}

.loading-state,
.empty-state {
  text-align: center;
  padding: 50px 0;
}

// **新增：拖拽区域包装器的样式**
.modal-content-wrapper {
  position: relative; /* 确保拖拽覆盖层可以在此容器内绝对定位 */
  height: 100%; /* 填充父容器高度 */
  min-height: 300px; /* 确保有一个可视区域 */
  border-radius: 8px; /* 匹配 modal 的圆角 */
  overflow: hidden; /* 确保覆盖层不会超出边界 */
}

// **新增：模态框内的拖拽覆盖层的样式**
.drag-overlay-modal {
  position: absolute; /* 相对于 .modal-content-wrapper 定位 */
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(240, 248, 255, 0.9); /* 浅蓝色半透明背景 */
  border: 2px dashed #1890ff; /* 虚线边框 */
  border-radius: 8px; /* 匹配 .modal-content-wrapper 的圆角 */
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 10; /* 确保在其他内容之上 */
  color: #1890ff;
  font-size: 18px;
  text-align: center;
  pointer-events: none; /* 允许点击穿透，但内部内容仍然可以接收事件 */
}

.drag-overlay-content-modal {
  pointer-events: auto; /* 恢复内容区域的事件 */
}

.drag-icon-modal {
  font-size: 60px;
  margin-bottom: 15px;
  color: #1890ff;
}

/* 渐变过渡效果 */
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}

.loading-des{
  font-size: 14px;
  color: #202020;
}
</style>