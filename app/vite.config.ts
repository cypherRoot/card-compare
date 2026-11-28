import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// The app reads the pipeline output straight from ../data (DATA_SPEC.md).
const dataDir = fileURLToPath(new URL('../data', import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@data': dataDir } },
  server: { host: true, fs: { allow: ['..'] } },
})
