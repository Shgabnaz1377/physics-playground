import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { pagesPlugin } from './build/vite-plugin-pages.ts'
import { katexPrerenderPlugin } from './build/katex-prerender.ts'

export default defineConfig({
  plugins: [katexPrerenderPlugin(), vue(), pagesPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
  },
})
