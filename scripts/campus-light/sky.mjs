// Generate the exact fields used by the fallback, with the normal desktop
// scene builders. Always bypass an existing bake, even in --check mode.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { gzipSync, gunzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../../', import.meta.url))
const dest = new URL('../../public/game/real/binhai-sky-v1.bin', import.meta.url)
const server = await createServer({
  root, base: '/', server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null }, logLevel: 'error',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' })
  await page.route('**/__bake_sky', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body/>' }))
  await page.route('**/binhai-sky-v1.bin*', r => r.fulfill({ status: 204 }))
  await page.goto(new URL('/__bake_sky', server.resolvedUrls.local[0]).href)
  const chunks = []
  await page.exposeFunction('appendSky', data => chunks.push(Buffer.from(data, 'base64')))
  const result = await page.evaluate(async () => {
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { skyFileBytes, skyMagic } = await import('/src/real3d/irradiance.ts')
    const photo = await loadScene(false)
    const apply = photo.apply
    let lighting
    photo.apply = function (...args) {
      lighting = apply.apply(this, args)
      return lighting
    }
    const canvas = document.body.appendChild(document.createElement('canvas'))
    canvas.style.cssText = 'width:640px;height:360px'
    const game = start(canvas, document.createElement('canvas'), { paused: true, pins: [] }, true, undefined,
      photo, { place: photo.places[0], mode: 'walk', preset: null })
    try {
      if (photo.budget || lighting.cached) throw Error('Expected the uncached desktop bake')
      const data = new Uint8Array(skyFileBytes)
      const header = new DataView(data.buffer)
      header.setUint32(0, skyMagic, true)
      header.setUint32(4, lighting.key, true)
      const horizon = lighting.horizon.image.data
      const volume = lighting.volume.image.data
      if (data.length !== 8 + horizon.byteLength + volume.byteLength) throw Error('Sky layout changed')
      data.set(horizon, 8)
      data.set(volume, 8 + horizon.length)
      for (let i = 0; i < data.length; i += 32768)
        await window.appendSky(btoa(String.fromCharCode(...data.subarray(i, i + 32768))))
      return { key: lighting.key, bytes: data.length }
    } finally {
      game.dispose()
    }
  })
  const data = Buffer.concat(chunks)
  if (result.bytes !== data.length) throw Error('Incomplete sky bake')
  if (process.argv.includes('--check')) {
    if (!data.equals(gunzipSync(await readFile(dest)))) throw Error('Stale Binhai sky, run node scripts/campus-light/sky.mjs')
    console.log('Verified Binhai sky', result)
  } else {
    const compressed = gzipSync(data, { level: 9 })
    await writeFile(dest, compressed)
    console.log('Baked Binhai sky', { ...result, compressed: compressed.length })
  }
} finally {
  await browser?.close()
  await server.close()
}
