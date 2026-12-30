import * as T from 'three'
import { basin as plaza } from '../campus/boyu'
import { bridges, lake, island, outer, seaHill } from '../campus/binhaiPlan'
import type { XYZ, XZ } from './model'

// The footbridge skirts touch the water. Use their actual mitred edges
// both for the planks and for the first solid a travelling ripple meets.
export function timberEdges(path: XZ[]) {
  const angles = path.slice(1).map(([x, z], i) => Math.atan2(x - path[i][0], z - path[i][1]))
  return path.map(([x, z], i) => {
    const a = angles[i - 1] ?? angles[0],
      b = angles[i] ?? a
    const yaw = (a + b) / 2,
      k = 1 / Math.cos((a - b) / 2)
    const halfScale = path === bridges[0] ? 0.9 : 1
    return (side: number): XYZ => [
      x + halfScale * side * k * Math.cos(yaw),
      0,
      z - halfScale * side * k * Math.sin(yaw),
    ]
  })
}

const [[west, bridgeZ], [east]] = bridges[1]
export const archPiers = [0.3, 0.7].map((t) => ({
  x: west + (east - west) * t,
  z: bridgeZ,
  w: 0.44,
  d: 3.85,
}))

// One distance field per scene. The campus terrain consumes it before the
// surface is created. Multiple cameras can share it without owning a texture.
const rasters = new WeakMap<T.Scene, HTMLCanvasElement>()

export function shoreline(scene: T.Scene) {
  const existing = rasters.get(scene)
  if (existing) return existing
  const canvas = document.createElement('canvas')
  canvas.width = 1664
  canvas.height = 2304
  const c = canvas.getContext('2d', { alpha: false })!
  c.scale(4, 4)
  c.translate(440, 478)
  const land = new Path2D()
  land.rect(-440, -478, 416, 576)
  function basin(path: Path2D, depth: number) {
    land.addPath(path)
    c.save()
    c.clip(path, 'evenodd')
    c.fillStyle = 'white'
    c.fill(path, 'evenodd')
    c.lineJoin = 'round'
    // Distance to the closest bank, including the island. Reserve the
    // first quarter of the red channel for antialiasing the land mask.
    for (let i = 40; i >= 0; i--) {
      const gray = 64 + Math.round((191 * i) / 40)
      c.strokeStyle = 'rgb(' + gray + ',' + gray + ',' + gray + ')'
      c.lineWidth = (2 * (i + 0.5) * depth) / 40
      c.stroke(path)
    }
    c.restore()
  }
  const pond = new Path2D(lake)
  pond.addPath(new Path2D(island))
  basin(pond, 9)
  const pool = new Path2D()
  pool.arc(plaza.x, plaza.z, plaza.r, 0, Math.PI * 2)
  basin(pool, 3.2)
  c.fillStyle = 'black'
  c.fill(land, 'evenodd')
  // Reuse the left-hand 966 pixels of the mask. Keep the original
  // quarter-metre shore detail on the campus side. A separate UV
  // rectangle gives the much larger outer lake one sample per metre.
  c.setTransform(1, 0, 0, 1, 1160, 560)
  c.beginPath()
  c.rect(-1160, -560, 966, 760)
  c.clip()
  const distant = new Path2D(outer)
  distant.addPath(new Path2D(seaHill))
  basin(distant, 14)
  c.fillStyle = 'black'
  const dry = new Path2D()
  dry.rect(-1160, -560, 966, 760)
  dry.addPath(distant)
  c.fill(dry, 'evenodd')
  rasters.set(scene, canvas)
  return canvas
}

// Terrain construction is the last CPU reader of this raster. The water
// shader only samples red, so keep one channel and release the RGBA canvas
// before uploading the scene. Read strips to avoid another full-sized copy.
export function shoreTexture(scene: T.Scene, mobile: boolean) {
  const canvas = shoreline(scene)
  if (!mobile) return new T.CanvasTexture(canvas)
  const { width, height } = canvas
  const c = canvas.getContext('2d')!
  const data = new Uint8Array(width * height)
  for (let y = 0; y < height; y += 64) {
    const { data: strip } = c.getImageData(0, y, width, Math.min(64, height - y))
    for (let i = 0, j = width * y; i < strip.length; i += 4) data[j++] = strip[i]
  }
  rasters.delete(scene)
  canvas.width = canvas.height = 0
  const map = new T.DataTexture(data, width, height, T.RedFormat)
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

// Lower the dry terrain itself. Its colour, depth, normals, shadows and
// intersections with supports then come from the same opaque scene as the
// shore. The navigation grid and the tops of the crossings stay unchanged.
export function lakeFloor(scene: T.Scene, add: (x: number, z: number) => void, vertices: number[]) {
  const c = shoreline(scene).getContext('2d')!
  const x0 = -198,
    z0 = -196,
    width = 496,
    height = 832
  const field = c.getImageData(4 * (x0 + 440), 4 * (z0 + 478), width, height).data
  function wet(i: number, j: number) {
    return field[4 * (i + j * width)] ?? 0
  }
  // The first rings close to the coping need more samples than mid-lake.
  // Keep a dry ring too, so the triangulation cannot sink the path.
  for (let j = 3; j < height - 3; j += 2) {
    for (let i = 3; i < width - 3; i += 2) {
      const mask = wet(i, j)
      if (!mask && !(wet(i - 3, j) || wet(i + 3, j) || wet(i, j - 3) || wet(i, j + 3))) continue
      const stride = mask < 91 ? 2 : mask < 155 ? 4 : 12
      if ((j - 3) % stride || (i - 3) % stride) continue
      add(x0 + (i + 0.5) / 4, z0 + (j + 0.5) / 4)
    }
  }
  // Keep the narrow pool wall vertical. The two edge rings lie beneath
  // its inner face and tread, clear of the surrounding paved square.
  for (let i = 0; i < 80; i++) {
    const t = (Math.PI * i) / 40
    for (const r of [plaza.r - 0.11, plaza.r + 0.09])
      add(plaza.x + r * Math.cos(t), plaza.z + r * Math.sin(t))
  }
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i],
      z = vertices[i + 2]
    if (Math.abs(z - plaza.z) < plaza.r && Math.hypot(x - plaza.x, z - plaza.z) < plaza.r - 0.04) {
      vertices[i + 1] = -0.38
      continue
    }
    if (x < -196 || x > -77 || z < -194 || z > 9) continue
    const value = wet(Math.floor(4 * (x - x0)), Math.floor(4 * (z - z0)))
    if (value < 66) continue
    const distance = (9 * (value - 64)) / 191
    const shelf = 0.22 + 0.038 * Math.sin(x * 0.74 + z * 0.41) + 0.019 * Math.cos(z * 1.53 - x)
    vertices[i + 1] = -0.052 - distance * (shelf + 0.006 * distance)
  }
}

// Place a few pockets of rounded stones directly on the finished triangles.
// Barycentric heights prevent floating pebbles on the sloping shelf. This
// batch stays below water and need not be submitted to the reflection pass.
export function shallowGravel(scene: T.Scene, vertices: number[], faces: Uint32Array) {
  const stones: number[] = []
  let seed = 82634
  const random = () => (seed = (16807 * seed) % 2147483647) / 2147483647
  for (let i = 0; i < faces.length; i += 3) {
    const a = 3 * faces[i],
      x = vertices[a],
      y = vertices[a + 1],
      z = vertices[a + 2]
    if (x > -77 || x < -196 || z < -194 || z > 9 || y > -0.074 || y < -0.68) continue
    const bank = Math.sin(0.64 * x + 0.47 * z) + Math.sin(0.27 * x - 0.74 * z)
    if (random() > 0.019 + Math.max(0, bank) * 0.077) continue
    const b = 3 * faces[i + 1],
      c = 3 * faces[i + 2]
    if (Math.max(vertices[b + 1], vertices[c + 1]) > -0.058) continue
    const n = 2 + Math.floor(7 * random())
    for (let j = 0; j < n; j++) {
      const v = Math.sqrt(random()),
        s = v * random(),
        t = v - s
      const at = (u: number) => vertices[a + u] * (1 - v) + vertices[b + u] * s + vertices[c + u] * t
      const size = 0.016 + 0.096 * random() ** 3
      stones.push(at(0), at(1), at(2), size)
    }
  }
  if (!stones.length) return
  const geometry = new T.IcosahedronGeometry(1)
  const p = geometry.getAttribute('position'),
    normal = geometry.getAttribute('normal')
  const grain: number[] = []
  for (let i = 0; i < p.count; ++i) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    normal.setXYZ(i, x, y, z)
    const tone = 0.63 + 0.4 * y
    grain.push(tone, tone, tone)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(grain, 3))
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.24 })
  const batch = new T.InstancedMesh(geometry, material, stones.length / 4)
  batch.name = 'lake-gravel'
  batch.receiveShadow = true
  batch.userData.mirrorCount = 0
  const stone = new T.Object3D(),
    tint = new T.Color()
  for (let i = 0; i < stones.length; i += 4) {
    const r = stones[i + 3]
    stone.position.set(stones[i], stones[i + 1] + 0.08 * r, stones[i + 2])
    stone.scale.set(r, (0.34 + 0.42 * random()) * r, (0.45 + 0.48 * random()) * r)
    stone.rotation.set(0.43 * (random() - 0.5), 6.28 * random(), 0.32 * (random() - 0.5))
    stone.updateMatrix()
    batch.setMatrixAt(i / 4, stone.matrix)
    tint.setHSL(0.07 + 0.075 * random(), 0.09 + 0.25 * random(), 0.046 + 0.34 * random() ** 2)
    batch.setColorAt(i / 4, tint)
  }
  scene.add(batch)
}
