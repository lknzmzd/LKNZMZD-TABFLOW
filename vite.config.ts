import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig(({ mode, command }) => {
  const demo = mode === 'demo' || command === 'serve'
  return {
    plugins: [react()],
    base: './',
    define: { __DEMO__: JSON.stringify(demo) },
    resolve: { alias: { './bridge': resolve('src', demo ? 'demo.ts' : 'chrome.ts') } },
    build: {
      target: 'chrome121',
      outDir: demo ? 'preview' : 'dist',
      copyPublicDir: !demo,
      assetsInlineLimit: demo ? 1000000 : 4096,
      rollupOptions: {
        input: {
          app: 'index.html',
          ...(demo ? {} : { popup: 'popup.html', worker: 'src/worker.ts' }),
        } as Record<string, string>,
        output: { entryFileNames: '[name].js' },
      },
    },
  }
})
