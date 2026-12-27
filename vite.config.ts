import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.VITE_ASSET_BASE || '/'

  return {
    plugins: [vue()],
    base,
    resolve: {
      alias: {
        '@shared': path.resolve(root, './shared'),
      },
    },
    server: {
      port: 5174,
      strictPort: true,
    },
  }
})
