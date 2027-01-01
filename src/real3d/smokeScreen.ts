import * as T from 'three'
import type { RenderProfile } from './renderPolicy'
import { atlas, cluster, clusterHull, gridWidth, type Batch, type Plume } from './smoke/cluster'
import type { Projectile } from './smoke/particle'
import { density, fade, fillVolume, radius, side } from './smoke/volume'
import {
  disruption,
  maxBlasts,
  maxTraces,
  pulse,
  reaches,
  refill,
  traceLife,
  type Disruption,
} from './smoke/events'
import { boxVertex, lightFragment, lightVertex, marchFragment } from './smoke/shaders'
import noiseURL from './smoke/worley.bin?url&no-inline'
import license from './smoke/LICENSE.txt?raw'

// GTL-Render-VolumetricSmoke (MIT), adapted for WebGL2. The ray march and
// the much smaller lighting pass share the arrival field and event curves.
// Sampling two tiled volume slices replaces the original 3D UAV.
function texture(bytes: Uint8Array, n: number, repeat = false, depth = n) {
  const tex = new T.Data3DTexture(bytes, n, n, depth)
  tex.format = repeat ? T.RGBAFormat : T.RedFormat
  tex.minFilter = tex.magFilter = T.LinearFilter
  if (repeat) tex.wrapR = tex.wrapT = tex.wrapS = T.RepeatWrapping
  tex.needsUpdate = true
  return tex
}
function bindings() {
  return {
    turbulence: { value: null as T.Data3DTexture | null },
    sceneDepth: { value: null as T.Texture | null },
    strideMetres: { value: 0.1 },
    sunDepth: { value: null as T.Texture | null },
    toSun: { value: new T.Matrix4() },
    sun: { value: new T.Vector3() },
    sunLux: { value: new T.Vector3() },
    skyLux: { value: new T.Vector3(0.45, 0.54, 0.72) },
    hasSun: { value: false },
    clip: { value: new T.Vector2() },
    invSize: { value: new T.Vector2() },
  }
}
function state(shared = bindings(), fields: readonly Plume[] = []) {
  const hull = clusterHull(fields)
  const vectors = (n: number) => ({ value: Array.from({ length: n }, () => new T.Vector4()) })
  return {
    ...shared,
    origin: { value: new T.Vector3() },
    base: { value: new T.Vector3() },
    diagMin: { value: hull.diagMin },
    diagMax: { value: hull.diagMax },
    sidesMin: { value: hull.sidesMin },
    sidesMax: { value: hull.sidesMax },
    extent: { value: new T.Vector3() },
    clock: { value: 0 },
    reach: { value: new T.Vector4(0, 0, 0, 0) },
    densityScale: { value: new T.Vector4(0, 0, 0, 0) },
    bottom: { value: 0 },
    arrival: { value: null as T.Data3DTexture | null },
    lighting: { value: null as T.Texture | null },
    numTraces: { value: 0 },
    numBlasts: { value: 0 },
    rayStart: vectors(maxTraces),
    rayDelta: vectors(maxTraces),
    targetHi: vectors(maxBlasts),
    reachHi: { value: new T.Vector4(0, 0, 0, 0) },
    scaleHi: { value: new T.Vector4(0, 0, 0, 0) },
    grid: { value: new T.Vector2() },
    targets: vectors(maxBlasts),
    burst: vectors(maxBlasts),
    refill: vectors(maxBlasts),
  }
}
function smokeMaterial(light: boolean, uniforms = state(), stacked = false) {
  return new T.ShaderMaterial({
    uniforms,
    userData: { license },
    defines: { MAX_STEPS: light ? 160 : 280, ...(stacked && { SECOND_LAYER: 1 }) },
    vertexShader: boxVertex,
    fragmentShader: marchFragment,
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    premultipliedAlpha: true,
    toneMapped: false,
  })
}
function smokeLighting(uniforms = state(), stacked = false) {
  return new T.ShaderMaterial({
    uniforms,
    defines: stacked ? { SECOND_LAYER: 1 } : {},
    vertexShader: lightVertex,
    fragmentShader: lightFragment,
    depthTest: false,
    depthWrite: false,
    blending: T.NoBlending,
    toneMapped: false,
  })
}
// The lighting atlas and march run in isolated scenes. Warming these
// with the campus lights would compile different shadow-map defines and
// stall for a second link on the very first cloud. No volume allocations
// or draw calls are needed to retain the matching program variants.
export function smokePrograms(light: boolean, includeStacked = false) {
  const screen = new T.Scene()
  const geometry = new T.BufferGeometry()
  const materials = [smokeMaterial(light), smokeLighting()]
  if (includeStacked) materials.push(smokeMaterial(light, undefined, true), smokeLighting(undefined, true))
  for (const material of materials) screen.add(new T.Mesh(geometry, material))
  return {
    screen,
    dispose() {
      geometry.dispose()
      for (const material of materials) material.dispose()
    },
  }
}

function upload(u: ReturnType<typeof state>, fields: Plume[], cuts?: Disruption, delay = 0) {
  let m = 0,
    n = 0
  if (cuts) {
    for (const b of cuts.traces) {
      const { start, end } = b
      const age = (b.age + delay) / traceLife
      if (age >= 1 || n >= maxTraces) continue
      if (!fields.some(p => reaches(p.grid, start, end, 1.5))) continue
      u.rayStart.value[n]!.set(start.x, start.y, start.z, age)
      u.rayDelta.value[n++]!.set(end.x - start.x, end.y - start.y, end.z - start.z, b.scale / 0.508)
    }
    for (const b of cuts.blasts) {
      const age = b.age + delay
      if (age >= 5 || m >= maxBlasts) continue
      const mask = u.targets.value[m]!.set(0, 0, 0, 0)
      const high = u.targetHi.value[m]!.set(0, 0, 0, 0)
      for (let i = 0; i < fields.length; i++)
        if (b.targets.includes(fields[i]!.id)) (i >= 4 ? high : mask).setComponent(i & 3, 1)
      if (!mask.lengthSq() && !high.lengthSq()) continue
      u.burst.value[m]!.set(b.center.x, b.center.y, b.center.z, pulse(age))
      u.refill.value[m++]!.x = refill(age)
    }
  }
  const update = !!(n || m || u.numTraces.value || u.numBlasts.value)
  u.numTraces.value = n
  u.numBlasts.value = m
  return update
}

export type SmokeBank = ReturnType<typeof smokeBank>
export function smokeBank(light: boolean) {
  const shared = bindings()
  const stage = new T.Scene(),
    bake = new T.Scene()
  const visible = new T.Frustum(),
    clip = new T.Matrix4(),
    saved = new T.Color()
  const axis = new T.Vector3(),
    eye = new T.Vector3()
  const volumes = new Set<Plume>()
  let box: T.BoxGeometry | undefined, triangle: T.BufferGeometry | undefined
  let target: T.WebGLRenderTarget | undefined
  const surface = { value: null as T.Texture | null }
  const smoking = { value: false }
  const immersion = { value: 0 }
  let divisor = light ? 3 : 2
  function quality(profile: RenderProfile) {
    divisor = light || profile === 'speed' ? 3 : profile === 'balanced' ? 2.5 : 2
    shared.strideMetres.value = light ? 0.16 : profile === 'quality' ? 0.1 : 0.1375
  }
  quality('quality')
  let loading: Promise<void> | undefined
  const stop = new AbortController()
  function prepare() {
    return (loading ??= fetch(noiseURL, { signal: stop.signal })
      .then(response => {
        if (!response.ok) throw new Error('Smoke texture unavailable')
        return response.arrayBuffer()
      })
      .then(data => {
        if (stop.signal.aborted || data.byteLength !== 64 ** 3 * 2) return
        shared.turbulence.value?.dispose()
        // The three warp coordinates are permutations of the same periodic
        // field. Swizzle them once, so the marching loop only needs one
        // trilinear fetch. .37/.71 become the closest periodic texel.
        const src = new Uint8Array(data),
          dst = new Uint8Array(64 ** 3 * 4)
        const index = (a: number, b: number, c: number) => ((c & 63) * 64 + (b & 63)) * 64 + (a & 63)
        for (let z = 0; z < 64; z++)
          for (let y = 0; y < 64; y++)
            for (let x = 0; x < 64; x++) {
              const i = index(x, y, z)
              dst[4 * i] = src[2 * i]!
              dst[4 * i + 1] = src[2 * index(y + 24, z + 24, x + 24) + 1]!
              dst[4 * i + 2] = src[2 * index(z + 45, x + 45, y + 45)]!
              dst[4 * i + 3] = src[2 * i + 1]!
            }
        shared.turbulence.value = texture(dst, 64, true)
      })
      .catch(() => {
        // A delayed or unavailable texture must not turn the cloud transparent.
        loading = undefined
      }))
  }
  let changedLayout = false
  const batches = new Set<ReturnType<typeof batch>>()
  function create(p: Projectile, ground: number) {
    void prepare()
    const grid = p.volume ?? fillVolume(p, () => Math.max(ground, p.y - 0.084), [])!
    const item: Plume = { id: p.id, grid, floor: ground, reach: 0, scale: 0, clock: 0, delay: 0 }
    changedLayout = true
    volumes.add(item)
    let worldTime: number | undefined
    return {
      events(next?: Disruption, extra = 0, phase?: number) {
        item.cuts = next
        item.delay = extra
        worldTime = phase
      },
      advance(age: number, remaining: number) {
        item.reach = radius(grid, age)
        item.scale = fade(Math.max(age, 18 - remaining))
        item.clock = worldTime === undefined ? age : worldTime + item.delay
      },
      dispose() {
        if (!volumes.delete(item)) return
        changedLayout = true
        if (!volumes.size) for (const group of batches) group.dispose()
      },
    }
  }
  function batch(def: Batch) {
    const { fields, bounds } = def
    const u = state(shared, fields)
    const stacked = fields.length > 4
    const material = smokeMaterial(light, u, stacked)
    const lamp = smokeLighting(u, stacked)
    box ??= new T.BoxGeometry(2, 2, 2)
    triangle ??= new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    )
    const mesh = new T.Mesh(box, material)
    mesh.frustumCulled = false
    bounds.getCenter(mesh.position)
    bounds.getSize(mesh.scale).multiplyScalar(0.5)
    u.base.value.copy(mesh.position)
    u.extent.value.copy(mesh.scale)
    u.bottom.value = fields[0]!.floor - 0.12
    const width = gridWidth(def)
    u.grid.value.set(width, 1 / width)
    const bytes = atlas(def, u.origin.value, width)
    u.arrival.value = texture(bytes, width, false, stacked ? side * 2 : side)
    if (fields.length > 1) u.arrival.value.format = T.RGBAFormat
    const quad = new T.Mesh(triangle, lamp)
    quad.frustumCulled = false
    const illumination = new T.WebGLRenderTarget(width * 8, width * 4, { depthBuffer: false })
    u.lighting.value = illumination.texture
    let dirty = true
    const group = {
      mesh,
      bounds,
      fields,
      light(renderer: T.WebGLRenderer, camera: T.Camera, changed: boolean) {
        let clock = 0
        for (let i = 0; i < fields.length; i++) {
          const p = fields[i]!
          const radius = i >= 4 ? u.reachHi.value : u.reach.value
          const scale = i >= 4 ? u.scaleHi.value : u.densityScale.value
          if (radius.getComponent(i & 3) !== p.reach || scale.getComponent(i & 3) !== p.scale) dirty = true
          radius.setComponent(i & 3, p.reach)
          scale.setComponent(i & 3, p.scale)
          clock = Math.max(clock, p.clock)
        }
        u.clock.value = clock
        const events = upload(u, fields, fields[0]!.cuts, fields[0]!.delay)
        if (!changed && !dirty && !events) return
        bake.add(quad)
        try {
          renderer.setRenderTarget(illumination)
          renderer.render(bake, camera)
          dirty = false
        } finally {
          bake.remove(quad)
        }
      },
      invalidate() {
        dirty = true
      },
      dispose() {
        batches.delete(group)
        stage.remove(mesh)
        u.arrival.value?.dispose()
        lamp.dispose()
        material.dispose()
        illumination.dispose()
      },
    }
    stage.add(mesh)
    batches.add(group)
    return group
  }
  function layout() {
    if (!changedLayout) return
    const old = new Set(batches)
    for (const def of cluster(volumes)) {
      const found = [...old].find(
        v => v.fields.length === def.fields.length && v.fields.every((p, i) => p === def.fields[i]),
      )
      if (found) old.delete(found)
      else batch(def)
    }
    for (const unused of old) unused.dispose()
    changedLayout = false
  }
  function surrounded(camera: T.PerspectiveCamera) {
    immersion.value = 0
    const { x, y, z } = camera.position
    for (const p of volumes) {
      // Only skip the background inside the fully developed core.
      const d = density(p.grid, x, y, z, p.reach - 3.5, p.scale)
      if (!d) continue
      // Evaluate immersion at the same predicted tick as upload().
      // A pressure wave can already have opened between two snapshots.
      const blocked = disruption(p.cuts, p.id, d, x, y, z, p.delay)
      immersion.value = Math.max(immersion.value, T.MathUtils.smoothstep(blocked, 0.1, 1))
    }
    return immersion.value === 1
  }
  function draw(
    renderer: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    sun: T.DirectionalLight,
    depth: T.Texture,
    width: number,
    height: number,
  ) {
    smoking.value = false
    if (surrounded(camera) || !volumes.size) return
    layout()
    visible.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    eye.setFromMatrixPosition(camera.matrixWorld)
    let count = 0
    for (const { mesh, bounds } of batches) {
      mesh.visible = visible.intersectsBox(bounds)
      if (!mesh.visible) continue
      mesh.renderOrder = -mesh.position.distanceToSquared(eye)
      count++
    }
    if (!count) return
    shared.turbulence.value ??= texture(new Uint8Array([128, 128, 128, 128]), 1, true)
    target ??= new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
    target.setSize(Math.ceil(width / divisor), Math.ceil(height / divisor))
    shared.invSize.value.set(1 / target.width, 1 / target.height)
    shared.clip.value.set(camera.near, 1 - camera.near / camera.far)
    shared.sceneDepth.value = depth
    axis.subVectors(sun.position, sun.target.position).normalize()
    const sunlight = sun.shadow.map?.texture ?? null
    const changed =
      !axis.equals(shared.sun.value) ||
      !shared.toSun.value.equals(sun.shadow.matrix) ||
      shared.sunDepth.value !== sunlight
    shared.sun.value.copy(axis)
    shared.toSun.value.copy(sun.shadow.matrix)
    shared.sunDepth.value = sunlight
    shared.hasSun.value = !!sunlight
    const watts = Math.max(1.65, sun.intensity) * 0.285
    shared.sunLux.value
      .set(sun.color.r, 0.25 + 0.75 * sun.color.g, 0.28 + 0.72 * sun.color.b)
      .multiplyScalar(watts)
    const auto = renderer.autoClear
    renderer.getClearColor(saved)
    const alpha = renderer.getClearAlpha()
    const previous = renderer.getRenderTarget()
    try {
      renderer.autoClear = false
      for (const cloud of batches) {
        if (cloud.mesh.visible) cloud.light(renderer, camera, changed)
        else if (changed) cloud.invalidate()
      }
      renderer.setRenderTarget(target)
      renderer.setClearColor(0, 0)
      renderer.clear(true, false, false)
      renderer.render(stage, camera)
    } finally {
      renderer.setClearColor(saved, alpha)
      renderer.autoClear = auto
      renderer.setRenderTarget(previous)
    }
    smoking.value = true
    surface.value = target.texture
  }
  return {
    uniforms: { smokeLayer: surface, smoking, immersion },
    create,
    draw,
    surrounded,
    prepare,
    quality,
    get opaque() {
      return immersion.value === 1
    },
    cover() {
      smoking.value = false
    },
    dispose() {
      stop.abort()
      volumes.clear()
      for (const c of batches) c.dispose()
      shared.turbulence.value?.dispose()
      triangle?.dispose()
      box?.dispose()
      target?.dispose()
    },
  }
}
