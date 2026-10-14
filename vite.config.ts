import { defineConfig } from "vite";
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import vue from "@vitejs/plugin-vue";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => ({
  plugins: [vue(), {
    name:'local-pdf-reading-assets',
    apply:'build',
    generateBundle(){
      if (mode === 'mobile') return
      for(const directory of ['cmaps','standard_fonts','wasm']){
        const root=resolve('node_modules/pdfjs-dist',directory)
        for(const file of readdirSync(root,{withFileTypes:true})) if(file.isFile()) this.emitFile({type:'asset',fileName:`pdfjs/${directory}/${file.name}`,source:readFileSync(resolve(root,file.name))})
      }
    },
  }],
  build: {
    outDir: mode === 'mobile' ? 'dist-mobile' : 'dist',
    rollupOptions: {
      input: mode === 'mobile' ? resolve('mobile.html') : { main: resolve('index.html'), mobile: resolve('mobile.html') },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/monaco-editor') || id.includes('@guolao/vue-monaco-editor')) return 'editor'
          if (id.includes('node_modules/katex') || id.includes('lg-markdown-processor') || id.includes('remark-') || id.includes('rehype-')) return 'markdown'
          if (id.includes('node_modules/vue') || id.includes('node_modules/pinia')) return 'vue-vendor'
        },
      },
    },
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1430,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1431,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
