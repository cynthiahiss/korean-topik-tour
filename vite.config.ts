import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [vue()],
  server: { host: true },
  preview: { host: true },
  test: { environment: 'node' },
} as any)
