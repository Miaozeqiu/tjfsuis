import { defineConfig, loadEnv } from 'vite'
import { mobileAssets } from './scripts/mobileAssets.ts'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'

const root = path.dirname(fileURLToPath(import.meta.url))

// The file suffix marks the binary format, not a revision of the campus.
// Rebuild the cache key when geometry or lighting changes under that format.
function lightRevisions() {
  const revisions: Record<string, string> = {}
  for (const name of ['binhai-light-v1.bin', 'binhai-grove-v1.bin']) {
    const file = path.join(root, 'public/game/real', name)
    if (existsSync(file)) revisions[name] = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12)
  }
  return revisions
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.VITE_ASSET_BASE || '/'

  return {
    plugins: [vue(), mobileAssets(root)],
    base,
    define: {
      __CAMPUS_LIGHT_REVISIONS__: JSON.stringify(command === 'build' ? lightRevisions() : {}),
    },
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
