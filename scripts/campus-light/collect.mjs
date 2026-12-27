// Export the campus geometry, in metres, from the same builders as the viewer.
// This run uses ordinary walk mode and never opens any equipment or other maps.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const output = process.argv[2]
if (!output) throw Error('Usage: node scripts/campus-light/collect.mjs <work directory> [binhai|machangdao]')
if (process.argv[3] && !['binhai', 'machangdao'].includes(process.argv[3])) throw Error('Unknown campus')
fs.mkdirSync(output, { recursive: true })
const root = fileURLToPath(new URL('../../', import.meta.url))
const server = process.env.CAMPUS_URL ? null : await createServer({
  root, server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null }, logLevel: 'error',
})
let browser
try {
  await server?.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  })
  for (const name of ['binhai', 'machangdao']) {
    if (process.argv[3] && process.argv[3] !== name) continue
    const file = path.join(output, name)
    const page = await browser.newPage({ viewport: { width: 480, height: 360 }, reducedMotion: 'reduce' })
    const fd = fs.openSync(file + '.f32', 'w')
    try {
      await page.exposeFunction('writeBatch', data => fs.writeSync(fd, Buffer.from(data, 'base64')))
      await page.route('**/__collect', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body/>' }))
      await page.goto(new URL('/__collect', process.env.CAMPUS_URL || server.resolvedUrls.local[0]).href)
      const meta = await page.evaluate(async machang => {
        const { start } = await import('/src/binhai3d/tour.ts')
        const { loadScene } = await import('/src/real3d/index.ts')
        const { places } = await import('/src/binhai3d/routes.ts')
        const T = await import(performance.getEntriesByType('resource').find(e => /\/three\.js(\?|$)/.test(e.name)).name)
        const city = machang ? (await import('/src/machang3d/index.ts')).city : undefined
        const photo = await loadScene(machang)
        const canvas = document.body.appendChild(document.createElement('canvas'))
        canvas.style.cssText = 'width:480px;height:360px'
        let context
        const render = photo.render
        photo.render = (renderer, scene, camera, ...rest) => {
          context = { renderer, scene, camera }
          render(renderer, scene, camera, ...rest)
        }
        start(canvas, document.createElement('canvas'), { paused: true, pins: [] }, true, city, photo,
          { place: (city?.places ?? places)[0], mode: 'walk', preset: null })
        const { scene, camera, renderer } = context
        // Populate every tree instance, including off-screen streets.
        camera.position.set(0, 480, -236)
        camera.rotation.set(-Math.PI / 2, 0, 0)
        camera.fov = 115
        camera.far = 1600
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        render(renderer, scene, camera)
        scene.updateMatrixWorld(true)
        const xyz = new T.Vector3(), col = new T.Color(), tint = new T.Color(), matrix = new T.Matrix4()
        const trees = [], meshes = [], lamps = [], panels = []
        scene.traverse(o => {
          if (!o.isMesh || !o.parent.visible || !o.material.color || o.material.transparent || o.material.alphaTest) return
          if (/^bark-\d+-lod/.test(o.name)) {
            for (let i = 0; i < o.count; i++) {
              o.getMatrixAt(i, matrix)
              matrix.premultiply(o.matrixWorld)
              trees.push([...xyz.setFromMatrixPosition(matrix).toArray(), ...xyz.setFromMatrixScale(matrix).toArray()])
            }
            return
          }
          const key = o.userData.surface || o.name
          if (o.userData.downlights) lamps.push({ name: o.name, positions: o.userData.downlights })
          if (key === 'main-lobby-floor' || key === 'main-lobby-ceiling') {
            meshes.push(o)
            return
          }
          // These buffers are recentered on the eye, or belong to the car.
          // Baking their last visible instances would leave phantom occluders.
          if (/^(lawn-|buttress-roots|tree-pit-soil|leaf-litter|shrub-sprigs|hedge-shoots|rover-|saloon-|stop-lights|reverse-lights|front-wheel|rear-wheel)/.test(o.name)) return
          if (o.userData.plant || o.userData.sprays || !o.receiveShadow && !o.castShadow ||
            /^(distant-|library-(limbs|tree|clay)|lotus-|approach-privet|leaves:|plaza-flowers|shop-stock|grass|residence-details|classroom-details)/.test(key)) return
          meshes.push(o)
        })

        const records = new Float32Array(13 * 32768)
        let at = 0, count = 0
        async function flush() {
          if (!at) return
          const reader = new FileReader()
          const url = new Promise((resolve, reject) => {
            reader.onload = () => resolve(reader.result)
            reader.onerror = () => reject(reader.error)
          })
          reader.readAsDataURL(new Blob([records.subarray(0, at)]))
          await window.writeBatch((await url).split(',')[1])
          count += at / 13
          at = 0
        }
        // Average reflectance for the secondary ray only. Primary albedo,
        // detail normals and decals are always sampled by the live material.
        const reflectance = {
          'campus-terrain': [0.18,0.21,0.14], 'machang-ground': [0.21,0.22,0.18],
          'main-lobby-floor': [.62,.55,.46], 'main-lobby-ceiling': [.68,.64,.57],
          squarePavers: [0.49,0.51,0.51], forecourt: [0.46,0.47,0.46],
          'hedge-core': [0.07,0.14,0.044], brick: [0.36,0.115,0.079],
          stone: [0.55,0.49,0.4], roof: [0.22,0.066,0.047], road: [0.11,0.12,0.136],
        }
        const small = new T.BoxGeometry()
        for (const o of meshes) {
          const key = o.userData.surface || o.name
          const geo = key === 'hedge-core' ? small : o.geometry
          const vertices = geo.attributes.position, colours = geo.attributes.color, index = geo.index
          if (key === 'veined-marble') {
            const atlas = geo.attributes.campusPanel
            if (!atlas) throw Error('Lobby panel UVs exceed the reserved atlas area')
            for (let j = 0; j < vertices.count; j += 4) {
              panels.push({
                xyz: [0, 1, 2, 3].map(i => xyz.fromBufferAttribute(vertices, j + i).applyMatrix4(o.matrixWorld).toArray()),
                box: [atlas.getX(j), atlas.getY(j), atlas.getX(j + 2), atlas.getY(j + 2)],
              })
            }
          }
          const n = index?.count ?? vertices.count
          const kind = key === 'campus-terrain' || key === 'machang-ground' ? 1 :
            key === 'hedge-core' || key === 'square-canvas' || key === 'main-lobby-ceiling' ? 2 :
            /^(squarePavers|forecourt|class-pavers|garden-stone-walks|main-lobby-floor)$/.test(key) ? 3 : 0
          for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
            if (o.isInstancedMesh) {
              o.getMatrixAt(i, matrix)
              matrix.premultiply(o.matrixWorld)
            } else matrix.copy(o.matrixWorld)
            if (key === 'hedge-core') {
              o.geometry.computeBoundingBox()
              matrix.scale(o.geometry.boundingBox.getSize(xyz))
            }
            if (o.instanceColor) o.getColorAt(i, tint)
            else tint.setRGB(1, 1, 1)
            tint.multiply(o.material.color)
            const known = reflectance[key]
            for (let j = 0; j < n; j += 3) {
              for (let k = 0; k < 3; k++) {
                const v = index ? index.getX(j + k) : j + k
                xyz.fromBufferAttribute(vertices, v).applyMatrix4(matrix).toArray(records, at)
                at += 3
                if (!k) {
                  if (known) col.fromArray(known)
                  else if (colours) col.fromBufferAttribute(colours, v).multiply(tint)
                  else col.copy(tint)
                }
              }
              col.toArray(records, at)
              at += 3
              records[at++] = kind
              if (at === records.length) await flush()
            }
          }
        }
        await flush()
        return { count, trees, lamps, panels, sun: photo.sunOffset.clone().normalize().toArray() }
      }, name === 'machangdao')
      fs.writeFileSync(file + '.json', JSON.stringify(meta))
      console.log(name, meta.count, 'triangles,', meta.trees.length, 'trees')
    } finally {
      fs.closeSync(fd)
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await server?.close()
}
