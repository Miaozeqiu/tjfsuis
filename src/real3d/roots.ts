import * as T from 'three'
import type { TreeSite } from '../binhai3d/scenery'
import type { lawnField } from './lawn'

// Low ridges taper below the soil. Each radius meanders independently
// from the trunk flare. Their top halves share the bark UV scale.
function rootFan() {
  const position: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    color: number[] = []
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * Math.PI) / 7 + 0.16 * Math.sin(i * 51.32)
    const length = 0.614 + 0.241 * Math.sin(i * 4.57)
    for (let k = 0; k <= 6; k++) {
      const t = k / 6,
        r = 0.092 + length * t
      const side = 0.125 * Math.sin(7 * t + i * 3) * t,
        half = (0.122 + 0.025 * Math.sin(i * 3.64)) * (1 - 0.83 * t)
      const high = (0.284 + 0.084 * Math.cos(i * 2.8)) * (1 - t) ** 3 + 0.043 * (1 - t)
      for (let j = 0; j <= 4; j++) {
        const turn = (Math.PI * j) / 4,
          u = side + Math.cos(turn) * half
        const y = Math.sin(turn) * high - 0.019
        const id = position.length / 3
        position.push(Math.cos(a) * r + Math.sin(a) * u, y, Math.sin(a) * r - Math.cos(a) * u)
        color.push(0.72 + 0.8 * high, 0.68 + 0.8 * high, 0.63 + 0.8 * high)
        uv.push(i * 0.32 + j * half * 0.67, r * 0.97)
        if (k && j) index.push(id - 6, id - 5, id, id - 6, id, id - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Fallen leaves curve on either side of the midrib. Use physical, two-sided
// triangles so they can sit on top of the earth without an alpha fringe.
function litter() {
  const pos: number[] = [],
    color: number[] = [],
    index: number[] = []
  let seed = 623
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 49; i++) {
    const a = rand() * Math.PI * 2,
      r = 0.26 + rand() ** 1.57 * 1.64
    const x = r * Math.sin(a),
      z = r * Math.cos(a)
    const yaw = rand() * Math.PI * 2,
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    const w = 0.012 + rand() * 0.018,
      l = 0.06 + rand() * 0.066
    const tone = new T.Color(
      ['#906337', '#987544', '#b7984f', '#61402d', '#a9713e', '#69653a'][i % 6],
    ).multiplyScalar(0.71 + rand() * 0.74)
    for (let j = 0; j <= 4; j++) {
      const t = j * 0.25
      for (const side of [-1, 0, 1]) {
        const f = pos.length / 3
        const u = l * (t - 0.5),
          v = w * side * (0.028 + Math.sin(t * Math.PI)) * (1.47 - t)
        pos.push(
          x + c * u + s * v,
          0.006 + 0.011 * t * t + 0.009 * Math.abs(side) * Math.sin(Math.PI * t),
          z - s * u + c * v,
        )
        const amount = side === 0 ? 0.67 : side === 1 ? 0.93 : 1.16
        color.push(tone.r * amount, tone.g * amount, tone.b * amount)
        if (j && side > -1) index.push(f - 4, f - 1, f, f - 4, f, f - 3)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function rootBeds(
  scene: T.Scene,
  maps: Record<string, T.Texture>,
  sites: TreeSite[],
  lawn: ReturnType<typeof lawnField>,
  city: boolean,
) {
  const pose = new T.Object3D()
  function make(name: string, geo: T.BufferGeometry, material: T.Material) {
    const mesh = new T.InstancedMesh(geo, material, sites.length)
    mesh.name = name
    mesh.count = 0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  const roots = make(
    'buttress-roots',
    rootFan(),
    new T.MeshStandardMaterial({
      map: maps.bark,
      normalMap: maps.barkNormal,
      normalScale: new T.Vector2(0.51, 0.51),
      roughness: 0.92,
      vertexColors: true,
      side: T.DoubleSide,
      envMapIntensity: 0.42,
    }),
  )
  const leaves = make(
    'leaf-litter',
    litter(),
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
  )
  const soil = make(
    'tree-pit-soil',
    new T.PlaneGeometry(1.089, 1.089),
    new T.MeshStandardMaterial({
      map: maps.soil,
      normalMap: maps.soilNormal,
      envMapIntensity: 0.42,
      roughness: 0.91,
    }),
  )
  const bank = sites.flatMap((site) => {
    const { x, z, avenue } = site
    const lined = (city && avenue) || site.treePit === true
    if (!lined && !lawn.clear(lawn.offset(x, z))) return []
    let r = site.treePit ? 0.81 : lined ? 0.53 : T.MathUtils.clamp(site.width * 0.13, 0.68, 1.33)
    // Keep litter away from paths without reading the GPU depth buffer.
    let spread = lined ? 0.24 : 1
    if (!lined) {
      for (let j = 0; j < 16; j++) {
        const theta = (j * Math.PI) / 8
        for (let d = 0.5; d <= 2.5; d += 0.25) {
          if (!lawn.field[lawn.offset(x + d * Math.cos(theta), z + d * Math.sin(theta))]) {
            r = Math.min(r, d - 0.35)
            spread = Math.min(spread, (d - 0.35) / 2)
            break
          }
        }
      }
    }
    return [{ site, r, spread, lined }]
  })
  const last = new T.Vector3(Infinity, Infinity, Infinity)
  return (eye: T.Vector3) => {
    if (last.distanceToSquared(eye) < 0.36) return
    last.copy(eye)
    for (const mesh of [roots, leaves, soil]) mesh.count = 0
    for (const {
      site: { x, z, angle, treePit },
      r,
      spread,
      lined,
    } of bank) {
      const range = Math.hypot(eye.x - x, eye.z - z, eye.y)
      if (range >= 36) continue
      const y = treePit ? 0.165 : lined ? 0.181 : city ? 0.138 : 0
      pose.position.set(x, y, z)
      if (lined) {
        pose.rotation.set(-Math.PI / 2, 0, 0)
        pose.scale.setScalar(treePit ? 1.24 : 1)
        pose.updateMatrix()
        soil.setMatrixAt(soil.count++, pose.matrix)
      }
      if (r < 0.38 || range > 26) continue
      pose.rotation.set(0, angle, 0)
      pose.scale.set(r, r * (1 - T.MathUtils.smoothstep(range, 18, 26)), r)
      pose.updateMatrix()
      roots.setMatrixAt(roots.count++, pose.matrix)
      if (spread < 0.21 || range > 16) continue
      pose.scale.set(spread, 1, spread)
      pose.updateMatrix()
      leaves.setMatrixAt(leaves.count++, pose.matrix)
    }
    for (const mesh of [roots, leaves, soil]) {
      if (!mesh.count) continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
