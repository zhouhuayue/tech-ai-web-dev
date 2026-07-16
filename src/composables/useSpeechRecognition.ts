// src/composables/useSpeechRecognition.ts

import { ref, onMounted, onUnmounted } from "vue";

declare global {
  interface Window {
    annyang: Annyang.Annyang | undefined;
  }
}

// 定义 Composable 返回的类型接口，提供清晰的结构
interface SpeechRecognitionControls {
  isListening: Ref<boolean>;
  recognizedText: Ref<string>;
  error: Ref<string | null>;
  startListening: () => void;
  stopListening: () => void;
  addCommand: (command: string, callback: (...args: any[]) => void) => void;
  setLanguage: (lang: string) => void;
}

export function useSpeechRecognition(): SpeechRecognitionControls {
  // 1. 响应式状态声明
  const isListening = ref(false);
  const recognizedText = ref('点击 "开始说话" 按钮，然后对着麦克风说话...');
  const error: Ref<string | null> = ref(null);

  // 2. 获取全局 annyang 对象，使用断言确保类型安全
  const annyang = window.annyang;

  // 3. 功能方法封装
  const startListening = () => {
    if (annyang) {
      //console.log("[SpeechRecognition] 尝试启动 annyang 语音识别...");

      // *** 优化点 1: 配置 continuous: true，让识别器尝试保持持续倾听 ***
      // autoRestart: false 用于避免 annyang 在识别中断后自动重新启动
      annyang.start({ autoRestart: false, continuous: true });

      isListening.value = true;
      error.value = null;
      //console.log("[SpeechRecognition] annyang 启动成功。isListening = true");
    } else {
      // 这里的 annyang 检查是为了处理 annyang 未加载或浏览器不支持的情况
      error.value = "annyang 库未加载或浏览器不支持。";
    }
  };

  const stopListening = () => {
    if (annyang) {
      annyang.abort();
      isListening.value = false;
      //console.log("[SpeechRecognition] annyang 已手动停止 (abort)。"); // <--- 新增调试日志
    }
  };

  const setLanguage = (lang: string) => {
    if (annyang) {
      annyang.setLanguage(lang);
    }
  };

  const addCommand = (command: string, callback: (...args: any[]) => void) => {
    if (annyang) {
      const commands: Annyang.CommandMap = { [command]: callback };
      annyang.addCommands(commands);
    }
  };

  // 4. 生命周期管理
  onMounted(() => {
    if (annyang) {
      //console.log("[SpeechRecognition] annyang 库已加载，准备配置。"); // <--- 新增调试日志
      setLanguage("zh-CN");

      // 监听识别结果
      annyang.addCallback("result", (phrases: string[]) => {
        recognizedText.value = phrases[0];
        console.log(`[SpeechRecognition] 识别结果: ${phrases[0]}`); // <--- 新增调试日志
      });

      // 监听状态变化和错误
      annyang.addCallback("start", () => {
        isListening.value = true;
        recognizedText.value = "正在倾听... 请说话";
        //console.log("[SpeechRecognition] 识别器已进入倾听状态 (start)。"); // <--- 新增调试日志
      });

      annyang.addCallback("end", () => {
        isListening.value = false;
        //console.log("[SpeechRecognition] 识别器已结束 (end)。"); // <--- 新增调试日志
      });

      // 错误回调：增强错误日志和提示
      annyang.addCallback("error", (err: any) => {
        // *** 优化点 2: 增强错误反馈 ***
        isListening.value = false;

        if (err.error === "aborted") {
          // 'aborted' 通常是用户或代码主动调用 stopListening() (annyang.abort()) 导致的。
          // 我们不将其视为需要展示给用户的错误。
          console.log(
            "[SpeechRecognition] 语音识别被中止 (aborted)，不显示错误提示。"
          );
          return; // <--- 关键：在这里直接退出函数
        }

        //console.error('--- Annyang/SpeechRecognition 错误对象 ---', err);
        //console.error('错误类型:', err.error);

        let customMessage = `语音识别错误：${err.error}。`;

        if (err.error === "no-speech") {
          customMessage =
            "未检测到任何语音输入。请确认麦克风工作正常且声音清晰。";
          console.warn(
            '捕获到 "no-speech" 错误。请检查 HTTPS 协议、麦克风权限和网络稳定性。'
          );
        } else if (err.error === "not-allowed") {
          customMessage = "浏览器拒绝了麦克风权限。请检查并允许访问。";
        } else if (err.error === "network") {
          customMessage = "网络连接错误，无法连接到语音识别服务。";
        }

        error.value = customMessage;
      });
    } else {
      error.value =
        "当前浏览器不支持语音识别功能，请尝试使用 Chrome 或 Edge 浏览器。";
      console.error("[SpeechRecognition] annyang 库未加载。"); // <--- 新增调试日志
    }
  });

  onUnmounted(() => {
    if (annyang) {
      annyang.abort();
    }
  });

  // 5. 暴露状态和方法
  return {
    isListening,
    recognizedText,
    error,
    startListening,
    stopListening,
    addCommand,
    setLanguage,
  };
}
