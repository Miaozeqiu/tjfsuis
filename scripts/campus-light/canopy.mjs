// Bake the real tree casters with their production alpha, bend and sun.
// No camera colour buffers, sky lobes or character assets are captured.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'
import { readFile, writeFile } from 'node:fs/promises'
import { gzipSync, gunzipSync } from 'node:zlib'

const root = fileURLToPath(new URL('../../', import.meta.url))
const server = await createServer({
  root, base: '/', server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' })
  await page.route('**/__bake_forest', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body/>' }))
  await page.route('**/binhai-canopy*.bin*', r => r.fulfill({ status: 204 }))
  await page.goto(new URL('/__bake_forest', server.resolvedUrls.local[0]).href)
  const chunks = []
  await page.exposeFunction('appendSun', data => chunks.push(Buffer.from(data, 'base64')))
  await page.exposeFunction('storeSun', async (small, stats) => {
    const bytes = Buffer.concat(chunks)
    chunks.length = 0
    const name = small ? 'binhai-canopy-small-v1.bin' : 'binhai-canopy-v1.bin'
    const file = new URL('../../public/game/real/' + name, import.meta.url)
    if (bytes.length !== stats.bytes) throw Error('Incomplete canopy bake')
    if (process.argv.includes('--check')) {
      const previous = gunzipSync(await readFile(file))
      if (!previous.equals(bytes)) throw Error('Stale ' + name + ' or different rasterizer. Check on the baking GPU.')
      console.log('Verified', name, stats)
    } else {
      const compressed = gzipSync(bytes, { level: 9 })
      await writeFile(file, compressed)
      console.log('Baked', name, { ...stats, compressed: compressed.length })
    }
  })
  const errors = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 1200)) })
  page.on('pageerror', e => errors.push(e.message))
  await page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { raster, bakeHorizon } = await import('/src/real3d/irradiance.ts')
    const { leafTag } = await import('/src/real3d/treeShade.ts')
    const { canopyLayout } = await import('/src/real3d/canopyAtlas.ts')
    const { header, magic, columns, rows, tile, left, bottom, table, maxSize } = canopyLayout
    const canvas = document.body.appendChild(document.createElement('canvas'))
    canvas.style.cssText = 'width:640px;height:360px'
    const photo = await loadScene(false)
    const apply = photo.apply, render = photo.render
    let scene, camera, sun, renderer, key, masonry
    photo.apply = function (...args) {
      sun = args[2]
      masonry = bakeHorizon(raster(args[4], []), photo.sunOffset)
      const result = apply.apply(this, args)
      key = result.forest
      return result
    }
    photo.render = (...a) => { [renderer, scene, camera] = a }
    const game = start(canvas, document.createElement('canvas'), { paused: true, pins: [] }, true, undefined,
      photo, { place: photo.places[0], mode: 'walk', preset: null })
    const draw = renderer.render
    const gl = renderer.getContext()
    // One square has exactly the same grid as the walking sun. Each
    // filtered texel covers 6x6 shadow taps before the mobile reduction.
    const metres = 128, rate = 4, n = metres * rate
    const target = new T.WebGLRenderTarget(n, n, { depthBuffer: false })
    const filter = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: { depthMap: { value: null }, worldHeight: { value: new T.Vector4() } },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
        #include <packing>
        ${leafTag}
        uniform sampler2D depthMap;
        uniform vec4 worldHeight;
        void main(){
          vec2 sum=vec2(0.);
          ivec2 at=ivec2(gl_FragCoord.xy)*6;
          for(int y=0;y<6;y++)for(int x=0;x<6;x++){
            ivec2 uv=at+ivec2(x,y);
            vec4 value=texelFetch(depthMap,uv,0);
            float d=unpackRGBAToDepth(value);
            if(d>=1.)continue;
            float h=dot(worldHeight,vec4((vec2(uv)+.5)/3072.,d,1.));
            float pass=isLeaf(value)*(.036+.176*(92.-255.*value.a)/14.);
            sum+=(1.-pass)*vec2(1.,clamp(h/16.,0.,1.));
          }
          gl_FragColor=vec4(sum/36.,0.,1.);
        }
      `,
      depthTest: false, depthWrite: false, blending: T.NoBlending,
    }))
    filter.frustumCulled = false
    try {
      if (photo.budget || !key || sun.shadow.mapSize.x !== 3072) throw Error('Expected the Binhai desktop sun')
      const right = new T.Vector3(photo.sunOffset.z, 0, -photo.sunOffset.x).normalize()
      const up = new T.Vector3().crossVectors(photo.sunOffset, right).normalize()
      scene.traverse(o => {
        if (o.isMesh && !/^(bark-|foliage-|library-(tree|leaves|limbs)$)/.test(o.name)) o.castShadow = false
      })
      const w = columns * tile * rate, h = rows * tile * rate
      const field = new Uint8Array(2 * w * h)
      const view = new Uint8Array(n * n * 4)
      const screen = new T.Camera()
      const lightCamera = sun.shadow.camera
      lightCamera.right = lightCamera.top = metres / 2
      lightCamera.left = lightCamera.bottom = -metres / 2
      lightCamera.updateProjectionMatrix()
      renderer.render = function (world, lens) {
        if (world === scene && lens.isArrayCamera) draw.call(this, world, lens)
      }
      for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) {
        sun.target.position.copy(right).multiplyScalar(left + x / rate + metres / 2)
          .addScaledVector(up, bottom + y / rate + metres / 2)
        // Shift along the same ray until the centre falls on the ground.
        sun.target.position.addScaledVector(photo.sunOffset, -sun.target.position.y / photo.sunOffset.y)
        sun.position.copy(sun.target.position).add(photo.sunOffset)
        renderer.shadowMap.needsUpdate = true
        render.call(photo, renderer, scene, camera)
        if (renderer.shadowMap.needsUpdate || !sun.shadow.map) throw Error('Missing light pass')
        const inv = sun.shadow.matrix.clone().invert().elements
        filter.material.uniforms.worldHeight.value.set(inv[1], inv[5], inv[9], inv[13])
        filter.material.uniforms.depthMap.value = sun.shadow.map.texture
        renderer.setRenderTarget(target)
        draw.call(renderer, filter, screen)
        renderer.readRenderTargetPixels(target, 0, 0, n, n, view)
        renderer.setRenderTarget(null)
        if (gl.getError() || gl.isContextLost()) throw Error('Shadow readback failed')
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const k = (i + j * n) * 4, p = (x + i + (y + j) * w) * 2
          field[p] = view[k]
          field[p + 1] = view[k + 1]
        }
      }

      // A second read of just the four Jacarandas, at the precise sampling
      // grid of each walking sun. Avoid reprojecting or thresholding the
      // averaged, distant masks to recover close branches.
      const { libraryViews, patchSize, patchRate } = await import('/src/real3d/librarySun.ts')
      scene.traverse(o => { if (o.isMesh && !/^library-(tree|leaves|limbs)$/.test(o.name)) o.castShadow = false })
      const axis = photo.sunOffset.clone().normalize()
      function storeLibrary(bytes, width, height) {
        const scale = patchRate(width), side = patchSize * scale
        const pixels = new Uint8Array(4 * side * side)
        if (2 * side > width || side * libraryViews.length + table > height) throw Error('Library atlas overflow')
        const half = 1536 / scale
        lightCamera.right = lightCamera.top = half
        lightCamera.left = lightCamera.bottom = -half
        lightCamera.updateProjectionMatrix()
        let covered = 0
        for (const [i, [x, y, d]] of libraryViews.entries()) {
          sun.target.position.copy(right).multiplyScalar(x).addScaledVector(up, y).addScaledVector(axis, d)
          sun.position.copy(sun.target.position).add(photo.sunOffset)
          renderer.shadowMap.needsUpdate = true
          render.call(photo, renderer, scene, camera)
          const corner = (3072 - side) / 2
          renderer.readRenderTargetPixels(sun.shadow.map, corner, corner, side, side, pixels)
          if (gl.getError() || gl.isContextLost()) throw Error('Library readback failed')
          const reference = photo.sunOffset.length() - lightCamera.near
          for (let b = 0; b < side; b++) for (let a = 0; a < side; a++) {
            const k = 4 * (b * side + a)
            const z = (pixels[k] + (pixels[k + 1] + (pixels[k + 2] + pixels[k + 3] / 255) / 256) / 256) / 256
            if (z >= 1) continue
            if (!a || !b || a + 1 === side || b + 1 === side) throw Error('Library outline clipped ' + [i,a,b])
            const depth = 2048 + Math.round(128 * (reference - z * (lightCamera.far - lightCamera.near)))
            if (depth <= 0 || depth >= 4096) throw Error('Library depth overflow ' + depth)
            const coverage = pixels[k + 3]
            const tag = coverage >= 78 && coverage <= 92 ? coverage - 77 : 0
            const offset = header + 4 * (2 * a + width * (b + side * i + table)) + 3
            bytes[offset] = depth & 255
            bytes[offset + 4] = (depth >> 8) | (tag << 4)
            covered++
          }
        }
        if (covered < side * side * .08) throw Error('Missing library shadows')
        return covered
      }

      async function pack(src, density) {
        const size = tile * density, stride = size + 2
        const width = density === rate ? 1152 : 720
        const pitch = width / stride
        const tiles = []
        const line = columns * size
        for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
          const data = new Uint8Array(stride * stride * 2)
          let occupied = false
          for (let b = 0; b < stride; b++) for (let a = 0; a < stride; a++) {
            const x = i * size + a - 1, y = j * size + b - 1
            if (x < 0 || x >= line || y < 0 || y >= rows * size) continue
            const k = 2 * (x + y * line), p = 2 * (a + b * stride)
            if (!src[k]) continue
            data[p] = src[k]
            data[p + 1] = src[k + 1]
            occupied = true
          }
          if (occupied) tiles.push({ i, j, data })
        }
        // Keep all image data below the lookup and min/max rectangles.
        const base = Math.ceil(table / stride)
        const height = Math.max(1152, stride * (base + Math.ceil(tiles.length / pitch)))
        if (height > maxSize || base + Math.ceil(tiles.length / pitch) > 255 ||
            tiles.length < 500 || (density !== rate && height * width > 1152 * 1152))
          throw Error('Unexpected tile count ' + [tiles.length, height, width])
        const bytes = new Uint8Array(header + 4 * width * height)
        const info = new DataView(bytes.buffer)
        info.setUint32(0, magic, true)
        info.setUint32(4, key, true)
        info.setUint16(8, width, true)
        info.setUint16(10, height, true)
        info.setUint16(12, density, true)
        const { width: m, height: l, data: walls } = masonry.image
        for (let y = 0; y < l; y++) for (let x = 0; x < m; x++) bytes[header + (x + y * width) * 4] = walls[x + y * m]
        for (const [id, { i, j, data }] of tiles.entries()) {
          const u = id % pitch, v = base + Math.floor(id / pitch)
          const index = header + 4 * (table + i + width * j)
          bytes[index + 1] = u
          bytes[index + 2] = v
          for (let b = 0; b < stride; b++) for (let a = 0; a < stride; a++) {
            const at = header + 4 * (stride * u + a + (stride * v + b) * width), k = 2 * (a + b * stride)
            bytes[at + 1] = data[k]
            bytes[at + 2] = data[k + 1]
          }
        }
        const library = storeLibrary(bytes, width, height)
        for (let i = 0; i < bytes.length; i += 32768)
          await window.appendSun(btoa(String.fromCharCode(...bytes.subarray(i, i + 32768))))
        await window.storeSun(density !== rate, { key, width, height, tiles: tiles.length, library, bytes: bytes.length })
      }
      await pack(field, rate)
      const mobile = new Uint8Array(field.length / 4)
      for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) for (let k = 0; k < 2; k++) {
        const p = 2 * (i + j * w) + k
        mobile[i + j * w / 2 + k] = Math.round((field[p] + field[p + 2] + field[p + 2 * w] + field[p + 2 * w + 2]) / 4)
      }
      await pack(mobile, rate / 2)
    } finally {
      renderer.render = draw
      filter.material.dispose()
      filter.geometry.dispose()
      target.dispose()
      masonry.dispose()
      game.dispose()
    }
  })
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser?.close()
  await server.close()
}
