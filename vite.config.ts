import { defineConfig, loadEnv } from 'vite'
import { mobileAssets } from './scripts/mobileAssets.ts'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'

const root = path.dirname(fileURLToPath(import.meta.url))

// Only the two large optional files use range requests. The CDN does not
// expose Content-Range to JavaScript, so verify the assembled bytes locally.
function kitFile(dir: string, name: string) {
  const file = path.join(dir, name)
  if (!existsSync(file)) return
  const bytes = readFileSync(file)
  return { size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
}

// The file suffix marks the binary format, not a revision of the campus.
// Rebuild the cache key when geometry or lighting changes under that format.
function lightRevisions() {
  const revisions: Record<string, string> = {}
  for (const name of ['binhai-light-v1.bin', 'binhai-grove-v1.bin', 'binhai-sky-v1.bin',
    'binhai-canopy-v1.bin', 'binhai-canopy-small-v1.bin']) {
    const file = path.join(root, 'public/game/real', name)
    if (existsSync(file)) revisions[name] = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12)
  }
  return revisions
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.VITE_ASSET_BASE || '/'
  const publicDir = path.resolve(root, env.CAMPUS_PUBLIC_DIR || 'public')
  const projectDir = path.resolve(root, env.CAMPUS_PROJECT_DIR || 'assets/cs2')
  const kitDir = path.resolve(root, env.CAMPUS_KIT_DIR || 'src/real3d/kit/samples')

  return {
    plugins: [vue(), mobileAssets(root)],
    base,
    publicDir,
    define: {
      __CAMPUS_LIGHT_REVISIONS__: JSON.stringify(command === 'build' ? lightRevisions() : {}),
      __CAMPUS_KIT_FILES__: JSON.stringify(command === 'build' ? {
        rig: kitFile(projectDir, 'viewmodels.glb'),
        sounds: kitFile(projectDir, 'kit-sounds.bin'),
      } : {}),
    },
    resolve: {
      alias: {
        '@campus-kit': kitDir,
        '@campus-project': projectDir,
        '@shared': path.resolve(root, './shared'),
      },
    },
    server: {
      fs: { allow: [root, kitDir, projectDir, publicDir] },
      port: 5174,
      strictPort: true,
    },
  }
})
