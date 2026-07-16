import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "path";

// export default defineConfig({
//   plugins: [vue()],
//   base: '/',
//   resolve: {
//     alias: {
//       "@": path.resolve(__dirname, "src"),
//     },
//   },
//   server: {
//     host: '0.0.0.0',
//     port: 8888,
//     proxy: {
//       "/api": {
//         //target: 'http://192.168.18.168:7193',
//         target: "http://vq8329518nb.vicp.fun",
//         changeOrigin: true,
//       },
//     },
//   },

// });

export default defineConfig({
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
    host: "0.0.0.0",
    proxy: {
      "/api": {
        //target: 'http://192.168.18.168:7193',
        target: "http://vq8329518nb.vicp.fun",
        //target: 'http://123.249.37.244:5092',
        changeOrigin: true,
      },
      "/health": {
        target: "http://vq8329518nb.vicp.fun",
        changeOrigin: true,
      },
    },
  },
});
