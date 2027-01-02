import { start } from '../../src/binhai3d/tour'
import { loadScene } from '../../src/real3d'
import { places } from '../../src/binhai3d/routes'
import { Matrix4 } from 'three'
import { opaquePass } from './opaque.mjs'

// Every tenth camera pose of the walking + turning route from measure-crowd,
// sampled at 33.333 ms. Positions are in campus metres, angles in radians.
const routes = {
  映清湖: [
    [-157.29871, 1.62, -20.58792, 0.02848, 0.08286],
    [-157.18738, 1.62, -22.3953, -0.51819, 0.08286],
    [-156.30299, 1.62, -23.96334, -1.06485, 0.08286],
    [-154.74797, 1.62, -24.86628, -1.61151, 0.08286],
    [-152.95047, 1.62, -24.83381, -2.15817, 0.08286],
    [-151.43142, 1.62, -23.8724, -2.70483, 0.08286],
  ],
  学府路南门: [
    [8.00028, 1.62, 192.39966, -0.05467, 0.01071],
    [8.26132, 1.62, 190.60777, -0.60133, 0.01071],
    [9.27288, 1.62, 189.1186, -1.14799, 0.01071],
    [9.4998, 1.62, 188.3574, -1.69465, 0.01071],
    [9.49989, 1.62, 188.41732, -2.24131, 0.01071],
    [9.49989, 1.62, 189.27324, -2.78797, 0.01071],
  ],
  一号教学楼: [
    [-72.59234, 1.62, 100.76023, 1.44956, 0.06642],
    [-74.3629, 1.62, 100.38057, 0.9029, 0.06642],
    [-75.78149, 1.62, 99.2722, 0.35624, 0.06642],
    [-76.4424, 1.62, 97.5999, -0.19042, 0.06642],
    [-76.14219, 1.62, 95.82735, -0.73708, 0.06642],
    [-74.96497, 1.62, 94.46868, -1.28374, 0.06642],
  ],
  阅新广场: [
    [0.00028, 1.715, 80.39966, -0.05467, 0.0],
    [0.26132, 1.715, 78.60777, -0.60133, 0.0],
    [1.27288, 1.715, 77.1186, -1.14799, 0.0],
    [2.89751, 1.715, 76.34791, -1.69465, 0.0],
    [4.68611, 1.715, 76.52955, -2.24131, 0.0],
    [6.12007, 1.715, 77.61379, -2.78797, 0.0],
  ],
}

export async function capture(occlusion = false) {
  const random = Math.random
  let seed = 173, game, draw
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'width:1920px;height:1080px;position:fixed;inset:0'
  document.body.append(canvas)
  try {
    const photo = await loadScene(false)
    const render = photo.render
    photo.render = (renderer, scene, camera, ...args) => {
      render(renderer, scene, camera, ...args)
      draw = { renderer, scene, camera }
    }
    game = start(canvas, document.createElement('canvas'), { paused: true, pins: [] }, true, undefined, photo, {
      place: places.find(p => p.name === '阅新广场'), mode: 'walk', preset: null,
    })
    const { renderer, scene, camera } = draw
    const frames = [], sheets = new Map(), pv = new Matrix4()
    const original = renderer.renderBufferDirect
    const opaque = occlusion && opaquePass(renderer, scene, camera)
    let frame, atlas
    // Capture after the game's real frustum, occlusion and continuous LOD
    // decisions. Omit mirrors and other passes from this isolated leaf test.
    renderer.renderBufferDirect = (lens, world, g, material, mesh, group) => {
      const sampled = /^foliage-.*-lod[012]$/.test(mesh.name)
      if (opaque && (lens === opaque.reader || (lens === camera && !sampled &&
          !material.transparent && material.depthTest && material.depthWrite && !material.alphaTest))) {
        return original.call(renderer, lens, world, g, material, mesh, group)
      }
      if (lens !== camera || !sampled || !mesh.count) return
      const { start, count } = g.drawRange
      const end = Math.min(start + count, g.index.count)
      const { position, twig, uv, span, treeMask } = g.attributes
      if (!atlas) atlas = material.map
      if (!sheets.has(g)) sheets.set(g, { position, twig, uv, span, index: g.index.array.subarray(start, end),
        rows: mesh.name.endsWith('lod0') ? 3 : 2 })
      const matrices = mesh.instanceMatrix.array.slice(0, 16 * mesh.count)
      const scales = Array.from({ length: mesh.count }, (_, i) => treeMask.getW(i))
      frame.draws.push({ sheet: sheets.get(g), matrices, scales })
      frame.vp = pv.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse).toArray()
    }
    try {
      camera.fov = 74
      camera.aspect = 16 / 9
      camera.updateProjectionMatrix()
      scene.getObjectByName('campus-water').visible = false
      for (const [site, poses] of Object.entries(routes)) {
        for (const [x,y,z,yaw,pitch] of poses) {
          camera.position.set(x,y,z)
          camera.rotation.set(pitch, yaw, 0, 'YXZ')
          frame = { site, draws: [] }
          render(renderer, scene, camera, true, undefined, true, false, undefined, 'balanced')
          if (!frame.draws.length) throw Error('No foliage captured at ' + site)
          if (opaque) frame.depth = opaque.read()
          frames.push(frame)
        }
      }
    } finally {
      renderer.renderBufferDirect = original
      if (opaque) opaque.dispose()
    }
    const { width, height } = atlas.image
    const surface = document.createElement('canvas')
    surface.width = width
    surface.height = height
    const c = surface.getContext('2d')
    if (atlas.flipY) c.setTransform(1, 0, 0, -1, 0, height)
    c.drawImage(atlas.image, 0, 0)
    const pixels = c.getImageData(0, 0, width, height).data
    const alpha = new Uint8Array(width * height)
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3]
    return { frames, sheets: Array.from(sheets.values()), atlas: { width, height, alpha } }
  } finally {
    Math.random = random
    game?.dispose()
    canvas.remove()
  }
}
