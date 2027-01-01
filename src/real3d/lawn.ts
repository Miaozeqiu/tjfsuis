import * as T from 'three'
import { left, top, width, depth } from '../binhai3d/ground'
import { footprintPath } from '../binhai3d/footprint'
import type { Footprint } from '../binhai3d/model'
import type { TreeSite } from '../binhai3d/scenery'
import { boundary as binhai } from '../campus/perimeter'
import { boundary as city } from '../campus/cityBoundary'
import { coords, unit } from '../machang3d/projection'
import { track } from '../campus/binhaiPlan'
import { cityOval } from '../campus/cityTrack'
import { sports, hardcourt } from '../campus/sports'
import { lakeSeats, stepPath } from '../campus/lakeWalk'
import { rootBeds } from './roots'
import type { Garden } from './shrubForm'
import {
  bladeDetail,
  nearReach,
  sward,
  swardSun,
  swardVertex,
  tuftSample,
  turfField,
  undergrowth,
} from './sward'

const nx = width * 2,
  nz = depth * 2
// Match campusVegetation. Lake and window reflections only need the turf
// surface, so keep both detail passes on the primary camera layer.
const bladeLayer = 8
export const lawnUV = `(p-vec2(${left}.,${top}.))/vec2(${width}.,${depth}.)`

// Keep terrain texture slots constant on 16-sampler GPUs. RG retains the
// lawn field. BA contains off-screen contact from walls and woody plants.
function groundContact(field: Uint8Array, blocks: Footprint[], sites: TreeSite[], beds: T.Matrix4[]) {
  const data = new Uint8Array(nx * nz * 4)
  for (let k = 0; k < field.length; k += 2) {
    data[2 * k] = field[k]
    data[2 * k + 1] = field[k + 1]
  }
  function stamp(x: number, z: number, w: number, d: number, yaw: number, kind: 'wall' | 'tree' | 'shrub') {
    const shrub = kind === 'shrub'
    const reach = shrub ? 0.9 : 2.85
    const falloff = shrub ? 3.8 : kind === 'tree' ? 2.5 : 1.62
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const spanX = Math.abs(c * w) + Math.abs(s * d) + reach
    const spanZ = Math.abs(s * w) + Math.abs(c * d) + reach
    const endX = Math.min(nx, Math.ceil((x - left + spanX) * 2))
    const endZ = Math.min(nz, Math.ceil((z - top + spanZ) * 2))
    for (let j = Math.max(0, Math.floor((z - top - spanZ) * 2)); j < endZ; j++) {
      const dz = top + j * 0.5 + 0.25 - z
      for (let i = Math.max(0, Math.floor((x - left - spanX) * 2)); i < endX; i++) {
        const dx = left + i * 0.5 + 0.25 - x
        const a = Math.max(0, Math.abs(dx * c - dz * s) - w),
          b = Math.max(0, Math.abs(dx * s + dz * c) - d)
        const dist = Math.sqrt(a * a + b * b)
        const k = (j * nx + i) * 4
        const channel = k + (kind === 'wall' ? 2 : 3)
        const weight = Math.exp(-falloff * dist)
        data[channel] = Math.max(data[channel], Math.round((shrub ? 215 : 255) * weight))
        if (shrub && field[k / 2]) {
          // Bare soil under a stool gives way to shorter grass at its rim.
          // Overlapping cuts take the maximum, so seams never turn black.
          const g = k / 2 + 1
          field[g] = data[k + 1] = Math.max(field[g], Math.round(198 * weight * weight))
        }
      }
    }
  }
  for (const b of blocks) stamp(b.x, b.z, b.w * 0.5, b.d * 0.5, b.yaw ?? 0, 'wall')
  for (const t of sites) {
    const radius = T.MathUtils.clamp(t.width * 0.027, 0.105, 0.31)
    stamp(t.x, t.z, radius, radius, t.angle, 'tree')
  }
  for (const m of beds) {
    const e = m.elements
    stamp(e[12], e[14], Math.hypot(e[0], e[2]) * 0.36, Math.hypot(e[8], e[10]) * 0.45, Math.atan2(e[8], e[10]), 'shrub')
  }
  return new T.DataTexture(data, nx, nz, T.RGBAFormat)
}

// Read the painted lawn after paving, courts and lake paths have been cut
// out. A separate two-channel field stores lawn extent and tree influence.
// Never change the navigation raster, including its walkable lawns.
export function lawnField(
  atlas: HTMLCanvasElement,
  blocks: Footprint[],
  sites: TreeSite[],
  machang: boolean,
  beds: T.Matrix4[] = [],
) {
  const canvas = document.createElement('canvas')
  canvas.width = nx
  canvas.height = nz
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  c.scale(2, 2)
  c.translate(-left, -top)
  c.beginPath()
  for (const [x, z] of machang ? city.map(([i, j]) => coords(i, j)) : binhai) c.lineTo(x, z)
  c.closePath()
  c.clip()
  c.drawImage(atlas, left, top, width, depth)
  c.lineWidth = 0.44
  c.strokeStyle = c.fillStyle = '#000'
  for (const b of blocks) {
    const path = footprintPath(b)
    c.fill(path)
    c.stroke(path)
  }
  if (machang) {
    const [x, z] = coords(cityOval.x, cityOval.y)
    c.fillRect(x - 11.5 * unit, z - 16 * unit, 23 * unit, 32 * unit)
    for (const { x, z, avenue } of sites) if (avenue) c.fillRect(x - 0.74, z - 0.74, 1.48, 1.48)
  } else {
    c.lineWidth = 1.46
    c.stroke(stepPath())
    for (const { x, z, yaw, w, d } of lakeSeats) {
      c.save()
      c.translate(x, z)
      c.rotate(-yaw)
      c.fillRect(-w / 2, -d / 2, w, d)
      c.restore()
    }
    c.fillRect(track.x - 44, track.z - 82, 88, 164)
    for (const q of Object.values(sports)) c.fillRect(q.x, q.z, q.w * q.cols, q.h * q.rows)
    c.fillRect(hardcourt.x, hardcourt.z, hardcourt.w, hardcourt.h)
    c.fillRect(-33, 35.5, 66, 52.1)
    for (const x of [-41, 41]) {
      c.fillRect(x - 1, 40, 2, 33)
      c.fillRect(x - 6.71, 75.22, 13.42, 1.56)
      c.beginPath()
      c.lineWidth = 1.39
      c.arc(x, 76, 3.23, 0, Math.PI * 2)
      c.stroke()
    }
  }
  const src = c.getImageData(0, 0, nx, nz).data
  canvas.width = canvas.height = 0
  const field = new Uint8Array(nx * nz * 2)
  for (let i = 0; i < src.length; i += 4) {
    const r = src[i],
      g = src[i + 1],
      b = src[i + 2]
    if (src[i + 3] !== 255 || r <= 96 || g < 132) continue
    // Antialiased border cells mix the grass paint with the stone next
    // to it. Only the Binhai blade shader can trim individual roots.
    if (machang ? g > r + 15 && g > b + 44 && b < 129 : g > r + 7 && g > b + 32 && b < 144) field[i / 2] = 255
  }
  const offset = (x: number, z: number) => 2 * (Math.floor((x - left) * 2) + nx * Math.floor((z - top) * 2))
  for (const { x, z, width: w, angle } of sites) {
    const radius = T.MathUtils.clamp(0.177 * w, 0.99, 1.86)
    const u = Math.floor((x - left) * 2),
      v = Math.floor((z - top) * 2)
    // Reserve the low end of G for the wider crown. Only the upper end
    // exposes soil at a trunk. Neither range changes the navigation mask.
    const crown = machang ? 0 : T.MathUtils.clamp(0.52 * w, 2.6, 5.8)
    const span = Math.max(4, Math.ceil(2 * crown))
    const crown2 = crown * crown
    for (let j = v - span; j <= v + span; j++)
      for (let i = u - span; i <= u + span; i++) {
        if (i < 0 || i >= nx || j < 0 || j >= nz) continue
        const a = left + 0.5 * i + 0.25 - x,
          b = top + 0.5 * j + 0.25 - z
        const k = 2 * (i + j * nx) + 1
        const distance2 = a * a + b * b
        if (distance2 < crown2)
          field[k] = Math.max(field[k], Math.round(54 * (1 - distance2 / crown2)))
        // The four-lobed collar has a minimum radial factor of .857.
        if (distance2 > 1.4 * radius * radius) continue
        const r = Math.hypot(a, b) * (0.94 + 0.083 * Math.sin(4 * Math.atan2(b, a) + angle))
        field[k] = Math.max(field[k], Math.round(255 * (1 - T.MathUtils.smoothstep(r / radius, 0.18, 1))))
      }
  }
  const map = machang ? new T.DataTexture(field, nx, nz, T.RGFormat) : groundContact(field, blocks, sites, beds)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  function clear(k: number) {
    return field[k] && field[k - 2] && field[k + 2] && field[k - 2 * nx] && field[k + 2 * nx]
  }
  return { map, field, offset, clear }
}

// Each instance covers a half-metre square. Triangulated, curving blades
// have a stable base, a folded tip and a random lean in the local wind.
function blades(close: boolean) {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    index: number[] = [],
    uv: number[] = []
  let seed = close ? 517 : 316
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const count = close ? 93 : 27
  for (let i = 0; i < count; i++) {
    const turn = rand() * Math.PI * 2
    const x = rand() * 0.474 - 0.237,
      z = rand() * 0.474 - 0.237
    const h = 0.049 + rand() ** 1.7 * 0.088
    const w = (0.004 + rand() * 0.004) * (close ? 1 : 1.28)
    const bend = h * (0.19 + rand() * 0.63),
      green = 0.63 + rand() * 0.71
    const dry = rand() < 0.077,
      jitter = rand()
    const points = close ? [0, 0.46, 0.78, 1] : [0, 0.59, 1]
    for (const t of points) {
      const a = turn + t * 0.48
      const s = Math.sin(a),
        c = Math.cos(a)
      const gain = (0.6 + 0.64 * t) * green
      const k = position.length / 3
      for (const j of t === 1 ? [0] : [-1, 1]) {
        const side = w * j * (1 - t * t * 0.88)
        position.push(x + s * bend * t * t + c * side, t * h - 0.012, z + c * bend * t * t - s * side)
        normal.push(-s * 0.35 + j * c * 0.22, 0.91, -c * 0.35 - j * s * 0.22)
        uv.push(t, jitter)
        color.push((dry ? 0.38 : 0.152) * gain, (dry ? 0.29 : 0.263) * gain, (dry ? 0.096 : 0.052) * gain)
      }
      if (t > 0) {
        index.push(k - 2, k - 1, k)
        if (t < 1) index.push(k - 1, k + 1, k)
      }
    }
  }
  const geo = new T.InstancedBufferGeometry()
  for (const [name, a] of Object.entries({ position, normal, color, uv }))
    geo.setAttribute(name, new T.Float32BufferAttribute(a, name === 'uv' ? 2 : 3))
  geo.setIndex(index)
  return geo
}

function grassLayer(
  scene: T.Scene,
  lawn: ReturnType<typeof lawnField>,
  close: boolean,
  base: number,
  wind: T.IUniform<number>,
  scan: T.Texture,
) {
  const cover = base === 0 ? sward(close) : undefined
  const reach = close ? nearReach : cover ? 33 : 17
  // Half the cell diagonal plus the allowed motion between frustum updates.
  const margin = 0.74
  const radius = (reach + 2) * 2
  const geo = cover?.geometry ?? blades(close)
  // The 37 x 37 near buffer also fits the two smaller disks of short
  // leaves. Even at ground level all three disks occupy < 1,250 slots.
  const ids = new T.InstancedBufferAttribute(new Float32Array((2 * radius + 1) ** 2 * 4), 4)
  ids.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('sod', ids)
  geo.instanceCount = 0
  const mat = cover?.material ?? new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  if (cover) {
    mat.userData.sward = true
    mat.userData.grove = true
  }
  const samples = { value: 0 }
  if (cover && !close)
    mat.onBeforeRender = (renderer) => {
      samples.value = renderer.getRenderTarget()?.samples ?? 0
    }
  mat.customProgramCacheKey = () => 'lawn-' + reach + '-' + !!cover
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lawnTime = wind
    if (cover) {
      shader.uniforms.turfScan = { value: scan }
      shader.uniforms.lawnEdge = { value: lawn.map }
      shader.uniforms.edgeField = { value: new T.Vector4(left, top, width, depth) }
    }
    shader.vertexShader =
      (cover
        ? 'attribute vec3 roots; varying float turfLight; uniform sampler2D turfScan, lawnEdge; uniform vec4 edgeField;\n' +
          turfField
        : '') +
      'attribute vec4 sod;uniform float lawnTime;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
    #include <beginnormal_vertex>
    float heading=6.283185*sod.w;
    float cs=cos(heading),sn=sin(heading);
    mat2 turn=mat2(cs,sn,-sn,cs);
    objectNormal.xz=turn*objectNormal.xz;
   `,
        )
        .replace(
          '#include <begin_vertex>',
          `
    #include <begin_vertex>
    vec3 centre=vec3(sod.x,${base.toFixed(3)},sod.y);
    float viewDist=distance(cameraPosition,centre);
    float fade=1.-smoothstep(${reach * 0.55},${reach}.,viewDist);
    ${
      cover
        ? swardVertex
        : `
    float phase=dot(centre.xz,vec2(.315,.239))+lawnTime*1.78;
    float motion=sin(2.31*phase+position.x)+.41*sin(7.17*phase+position.z*12.);
    vec2 offset=position.xz;
    // Each blade has a stable random displacement, shared by all of
    // its vertices. Keep the wind pinned to the displaced root.
    vec2 jitter=fract(vec2(37.53,97.39)*(uv.y+.53)*(sod.w+.29))-.5;
    offset=turn*offset+.213*jitter;
    offset+=vec2(.012,.006)*motion*uv.x*uv.x;
    transformed=centre+vec3(offset.x,(position.y+.012)*sod.z*fade-.012,offset.y);
    vColor.rgb*=mix(vec3(.82,1.,.96),vec3(1.22,1.,.82),sod.w)*(.78+.24*sod.z);
    `
    }
   `,
        )
    if (cover && !close) {
      shader.uniforms.lawnSamples = samples
      shader.vertexShader = 'varying vec3 tuftAxis;\n' + shader.vertexShader
      shader.fragmentShader =
        'uniform float lawnSamples; varying vec3 tuftAxis;\n' +
        shader.fragmentShader
          .replace('#include <map_fragment>', tuftSample)
          .replace('#include <alphatest_fragment>', '')
    } else if (cover) {
      shader.vertexShader = 'varying vec2 bladeProfile;\n' + shader.vertexShader
      shader.fragmentShader =
        'varying vec2 bladeProfile;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + bladeDetail)
    }
    if (cover)
      shader.fragmentShader =
        'varying float turfLight;\n' +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.055,.068,.069);',
        )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        `
     #include <normal_fragment_begin>
     normal*=faceDirection;
     ${cover && !close ? 'normal=normalize(normal+tuftAxis*(fibre.r-.5)*.69);' : ''}
   `,
      )
      .replace(
        '#include <lights_fragment_begin>',
        `
     #include <lights_fragment_begin>
     #if NUM_DIR_LIGHTS>0
       float back=max(0.,dot(-geometryViewDir,directLight.direction));
       ${
         cover
           ? swardSun
           : 'reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*vec3(.107,.101,.057)*back*back;'
       }
     #endif
   `,
      )
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  if (cover) mesh.layers.set(bladeLayer)
  mesh.name = close ? 'lawn-fine' : 'lawn-blades'
  scene.add(mesh)
  let xLast = Infinity,
    zLast = Infinity
  const lastLook = new T.Vector3(),
    look = new T.Vector3()
  const previous = new T.Vector3(Infinity, 0, 0)
  const rotation = new T.Quaternion()
  const lens = new T.Matrix4()
  const clip = new T.Matrix4()
  const view = new T.Frustum()
  const cell = new T.Sphere()
  let lastCos = Infinity
  function update(camera: T.PerspectiveCamera) {
    const eye = camera.position
    const i = Math.floor((eye.x - left) * 2),
      j = Math.floor((eye.z - top) * 2)
    mesh.visible = eye.y < reach
    if (!mesh.visible) return
    if (cover) {
      if (
        previous.distanceToSquared(eye) < 0.36 ** 2 &&
        Math.abs(rotation.dot(camera.quaternion)) > 0.9998 &&
        lens.equals(camera.projectionMatrix)
      )
        return
      previous.copy(eye)
      rotation.copy(camera.quaternion)
      lens.copy(camera.projectionMatrix)
      camera.updateMatrixWorld()
      view.setFromProjectionMatrix(clip.multiplyMatrices(lens, camera.matrixWorldInverse))
    } else {
      camera.getWorldDirection(look)
      const half = Math.atan(
        (Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect)) / camera.zoom,
      )
      const cutoff = Math.cos(half + 0.17)
      if (
        Math.abs(i - xLast) < 2 &&
        Math.abs(j - zLast) < 2 &&
        lastLook.dot(look) > 0.991 &&
        cutoff === lastCos
      )
        return
      lastLook.copy(look)
      lastCos = cutoff
      xLast = i
      zLast = j
    }
    let n = 0
    for (let v = Math.max(1, j - radius); v <= Math.min(nz - 2, j + radius); v++)
      for (let u = Math.max(1, i - radius); u <= Math.min(nx - 2, i + radius); u++) {
        const k = 2 * (u + nx * v)
        const edge = !lawn.clear(k)
        if (
          (edge && (!cover || !lawn.field[k])) ||
          lawn.field[k + 1] > 173 ||
          (u - i) ** 2 + (v - j) ** 2 > radius * radius
        )
          continue
        let bits = Math.imul(k ^ (k >>> 8), 0x9e3779b1)
        if (cover) bits = Math.imul(bits ^ (bits >>> 16), 0x85ebca6b)
        const hash = (bits >>> 0) / 4294967296
        const x = left + 0.5 * u + 0.25,
          z = top + 0.5 * v + 0.25
        const d = cell.center.set(x, base, z).distanceTo(eye)
        if (cover) {
          // Bound the half-cell diagonal and wind, plus 36 cm of movement
          // and 0.04 radians of turn before the next instance upload.
          if (d > reach + margin) continue
          cell.center.y = 0.08
          cell.radius = 0.96 + 0.043 * d
          if (!view.intersectsSphere(cell)) continue
          // |sod.z| selects the leaf layer. Its sign skips the field lookup
          // on open grass. Each extra layer uses different, stable roots.
          const mask = edge || lawn.field[k + 1] ? -1 : 1
          ids.setXYZW(n++, x, z, mask, hash)
          if (close && d < undergrowth[0] + margin) {
            ids.setXYZW(n++, x, z, 2 * mask, (hash + 0.38197) % 1)
            if (d < undergrowth[1] + margin) ids.setXYZW(n++, x, z, 3 * mask, (hash + 0.7051) % 1)
          }
        } else {
          const dot = (x - eye.x) * look.x + (base - eye.y) * look.y + (z - eye.z) * look.z
          if (d > reach + 1.6 || dot < lastCos * d - 2.1) continue
          const patch =
            0.86 + 0.154 * Math.sin(x * 1.426 + z * 0.348) + 0.146 * Math.cos(z * 1.719 - 0.48 * x)
          const h = patch * (0.71 + 0.52 * hash) * (1 - lawn.field[k + 1] / 268)
          ids.setXYZW(n++, x, z, edge ? -h : h, hash)
        }
      }
    geo.instanceCount = n
    if (n) {
      ids.clearUpdateRanges()
      ids.addUpdateRange(0, n * 4)
      ids.needsUpdate = true
    }
  }
  return { mesh, update }
}

export function lawnCover(
  scene: T.Scene,
  maps: Record<string, T.Texture>,
  sites: TreeSite[],
  blocks: Footprint[],
  machang: boolean,
  garden?: Garden,
) {
  const terrain = scene.getObjectByName(machang ? 'machang-ground' : 'campus-terrain') as
    | T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>
    | undefined
  if (!terrain?.material.map) return
  const lawn = lawnField(terrain.material.map.image as HTMLCanvasElement, blocks, sites, machang, garden?.beds)
  maps.lawn = lawn.map
  const wind = { value: 0 },
    base = machang ? 0.138 : 0
  const grass = [true, false].map((close) => grassLayer(scene, lawn, close, base, wind, maps.grass))
  const roots = rootBeds(scene, maps, sites, lawn, machang, garden?.crowns)
  return {
    near: () => grass[0]!.mesh.visible && grass[0]!.mesh.geometry.instanceCount > 0,
    visible: () => grass.some(({ mesh }) => mesh.visible && mesh.geometry.instanceCount > 0),
    update(camera: T.PerspectiveCamera, time: number) {
      wind.value = time
      if (!machang) camera.layers.enable(bladeLayer)
      for (const layer of grass) layer.update(camera)
      roots(camera.position)
    },
  }
}
