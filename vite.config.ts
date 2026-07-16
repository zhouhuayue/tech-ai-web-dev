import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  /** AgentServer HTTP 端口见 launchProfiles（默认 5092）。可用 .env.development 覆盖。 */
  const agentApiTarget =
    env.VITE_DEV_API_PROXY_TARGET?.trim() || "http://localhost:5092";
  /** KnowledgeServer HTTP（默认 5093）：知识库/文档/向量/混合检索等。可用 .env.development 覆盖。 */
  const knowledgeApiTarget =
    env.VITE_DEV_KNOWLEDGE_API_PROXY_TARGET?.trim() ||
    "http://localhost:5093";

  const kbProxy = {
    target: knowledgeApiTarget,
    changeOrigin: true,
  };
  const agentProxy = {
    target: agentApiTarget,
    changeOrigin: true,
  };

  return {
    plugins: [vue()],
    build: {
      assetsDir: "assets",
      outDir: "docker/resources",
      sourcemap: true,
    },
    base: "/ai/",
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      port: 8888,
      host: "0.0.0.0",
      proxy: {
        // 顺序：更具体的前缀在前，避免被通用 /api 抢先匹配到 Agent（Agent 无 knowledgebase → 404）。
        // 知识库静态区（HMAC 签名媒体）：浏览器走同源 /files → KnowledgeServer
        "/files": kbProxy,
        "/api/knowledgebase": kbProxy,
        "/api/documents": kbProxy,
        "/api/Vector": kbProxy,
        "/api/knowledge": kbProxy,
        "/api/FileSystem": kbProxy,
        "/api/questions": kbProxy,
        "/api/paragraph": kbProxy,
        "/api/internal": kbProxy,
        "/api/v1": kbProxy,
        "/api": agentProxy,
        "/health": kbProxy,
        "/mock": {
          target: "http://localhost:3000",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/mock/, ""),
        },
      },
    },
  };
});
