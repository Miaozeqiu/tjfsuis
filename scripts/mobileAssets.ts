import { createHash } from 'node:crypto'
import { readdir } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'
import { roomSheet, textureEdge, type MobileSheet } from '../src/real3d/textureLimits.ts'

// Preserve public/game/real and desktop URLs. Only this build's downsampled
// sheets get emitted into assets, with content hashes for the CDN.
export function mobileAssets(root: string): Plugin {
  const assets = new Map<string, Buffer>()
  return {
    name: 'campus-mobile-textures',
    apply: 'build',
    async config() {
      const { default: sharp } = await import('sharp')
      const directory = path.join(root, 'public/game/real')
      const sheets: Record<string, MobileSheet> = {}
      const files = (await readdir(directory)).filter((file) => /\.(jpg|png|webp)$/.test(file))
      async function prepare(name: string) {
        const input = sharp(path.join(directory, name))
        const { width, height } = await input.metadata()
        if (Math.max(width, height) <= textureEdge(name, true)) return
        async function variant(lite: boolean) {
          const size = textureEdge(name, lite)
          if (Math.max(width, height) <= size) return '/game/real/' + name
          const tile = input.clone().resize(size, size, {
            fit: 'inside',
            kernel: name.startsWith('leaf-frames-') ? 'nearest' : 'lanczos3',
          })
          // Preserve the independent channels of packed directions and masks.
          const photo = /^(?:[ABM]\d+\.png|.*\.jpg)$/.test(name)
          const interiors = name === roomSheet
          const bytes = await (
            interiors ? tile.webp({ quality: 90, alphaQuality: 95, smartSubsample: true })
              : photo ? tile.jpeg({ quality: 90, chromaSubsampling: '4:4:4' }) : tile.png()
          ).toBuffer()
          const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
          const file = 'assets/' + path.parse(name).name + '-' + hash + (interiors ? '.webp' : photo ? '.jpg' : '.png')
          assets.set(file, bytes)
          return '/' + file
        }
        sheets[name] = { mobile: await variant(false), lite: await variant(true), width, height }
      }
      for (let i = 0; i < files.length; i += 4) await Promise.all(files.slice(i, i + 4).map(prepare))
      // The same inputs should produce the same JS even if encoders finish in a different order.
      return {
        define: { __CAMPUS_SHEETS__: JSON.stringify(Object.fromEntries(Object.entries(sheets).sort())) },
      }
    },
    buildStart() {
      for (const [fileName, source] of assets) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
