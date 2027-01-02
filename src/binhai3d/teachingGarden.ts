import * as T from 'three'
import { sunflowers, roses } from '../campus/binFlowers'
import { flowerMaterial, flowerShape } from './flowers'
import { pi, type Model } from './model'
import { distantProfile } from './projectedDetail'
import type { Planting } from './scenery'

// The western approaches to BS and BT. Longitudinal gaps align with
// the classroom entrances, with the beds inside the grass verge.
function rayFlower(bloom: boolean) {
  const xyz: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function face(x: number, y: number, z: number, color: string) {
    xyz.push(x, y, z)
    const c = new T.Color(color)
    colors.push(c.r, c.g, c.b)
  }
  face(0, 0, 0.039, bloom ? '#502c17' : '#291c12')
  for (let i = 0; i < 24; i++) {
    const a = (i * pi) / 12
    face(0.102 * Math.cos(a), 0.102 * Math.sin(a), 0, i % 2 ? '#9e6220' : '#72411d')
    indices.push(0, 1 + i, 1 + ((i + 1) % 24))
  }
  if (bloom)
    for (let i = 0; i < 32; i++) {
      const a = (i * pi) / 16,
        c = Math.cos(a),
        s = Math.sin(a)
      const r = 0.216 + 0.024 * Math.sin(a * 5)
      const k = xyz.length / 3
      for (const [u, v, z, col] of [
        [0.086, 0, 0, '#c55c0d'],
        [0.142, -0.036, 0.009, '#ffb910'],
        [0.15, 0.039, 0.009, '#ffcf24'],
        [r, 0.011, 0.029 * Math.cos(a * 3), '#ffe040'],
        [0.166, 0, 0.023, '#ffe51e'],
      ] as const)
        face(u * c - v * s, u * s + v * c, z, col)
      indices.push(k, k + 1, k + 4, k, k + 4, k + 2, k + 1, k + 3, k + 4, k + 4, k + 3, k + 2)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
// P36. Stagger pairs of folded leaves along a stem. The newest leaves
// at the top of each shoot are narrower and more golden than the base.
function medianSprig() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  // Round both shoulders without a leaf texture, even in the foreground
  // of the vertical approach. Fan the blade down from its central vein.
  for (let k = 0; k < 4; k++) {
    const a = k * 2.43, c = Math.cos(a), s = Math.sin(a)
    const base = positions.length / 3, size = 0.744 - 0.049 * k
    for (const [u, v, h, light] of [
      [0.049, 0, 0.032, 1.09], [0, 0, 0, 0.34], [0.028, 0.017, 0.012, 0.58],
      [0.059, 0.023, 0.024, 0.84], [0.084, 0.015, 0.027, 0.92],
      [0.094, 0, 0.028, 1.03], [0.084, -0.015, 0.026, 0.87],
      [0.059, -0.022, 0.022, 0.76], [0.028, -0.018, 0.012, 0.56],
    ]) {
      positions.push((u * c - v * s) * size, k * 0.027 + h * (0.77 + k * 0.17), (v * c + u * s) * size)
      colors.push(light * (0.49 + 0.18 * k), light * (0.68 + 0.12 * k), light * 0.88)
    }
    for (let j = 1; j <= 8; j++) indices.push(base, base + j, base + (j % 8) + 1)
  }
  const stem = positions.length / 3
  for (const y of [-0.036, 0.082]) for (const x of [-0.0021, 0.0021]) {
    positions.push(x,y,0)
    colors.push(.52,.43,.17)
  }
  for (const j of [0,1,2,2,1,3]) indices.push(stem+j)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return distantProfile(g, 0.033, i => {
    // Keep the midrib, point, shoulders and root of every blade.
    // The two stem faces contract onto their centreline.
    if (i >= stem) return i - (i - stem) % 2
    const slot = i % 9
    return slot && slot % 2 === 0 ? i - 1 : i
  })
}

export function medianFlowers(m: Model) {
  const count = 875
  const growth = new T.InstancedMesh(
    medianSprig(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    count * 9,
  )
  growth.name = 'approach-privet'
  const o = new T.Object3D(), tint = new T.Color()
  let index = 0
  const shoot = () => {
    o.updateMatrix()
    growth.setMatrixAt(index, o.matrix)
    growth.setColorAt(index++, tint)
  }
  // Keep the number and order of draws fixed for the surrounding trees.
  for (let i = 0; i < count; i++) {
    const x = (m.rand() - 0.5) * 1.33, z = 110.31 + m.rand() * 43.38
    const y = 0.729 - 0.075 * x * x + 0.014 * Math.sin(z * 2.8) + 0.042 * m.rand()
    const gold = 0.5 + 0.29 * Math.sin(z * 1.34 + 6 * x) + 0.21 * Math.cos(11 * x - z * 0.61)
    o.position.set(x, y, z)
    o.rotation.set(0.35 - 0.7 * m.rand(), m.rand() * pi * 2, 0.29 - 0.58 * m.rand(), 'YXZ')
    o.scale.setScalar(0.79 + 0.28 * m.rand())
    tint.setHSL(0.232 - 0.062 * gold, 0.57, 0.194 + 0.087 * gold)
    shoot()
    for (let j = 0; j < 8; j++) {
      o.position.set(x + (m.rand() - 0.5) * 0.193, y - 0.021, z + (m.rand() - 0.5) * 0.274)
      o.rotation.set(0.58 - 1.16 * m.rand(), 2 * pi * m.rand(), 0.67 - m.rand() * 1.34)
      o.scale.setScalar(0.77 + 0.34 * m.rand())
      tint.setHSL(0.244 - 0.064 * gold + 0.042 * m.rand(), 0.54, 0.112 + 0.089 * m.rand() + 0.055 * gold)
      shoot()
    }
  }
  // Backlit shoots transmit a little of the warm light through the lamina.
  growth.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight += diffuseColor.rgb * vec3(.14,.18,.11);\n#include <opaque_fragment>',
    )
  }
  growth.receiveShadow = true
  m.scene.add(growth)
}
export function teachingGarden(m: Model, planting: Planting) {
  const soil = 0.132
  function border(x: number, lo: number, hi: number, width: number) {
    const z = (lo + hi) / 2
    m.box(x, 0.066, z, width, 0.137, hi - lo, m.grove ? '#966648' : '#735939')
    for (const s of [-1, 1]) {
      m.box(x + (s * width) / 2, 0.093, z, 0.098, 0.193, hi - lo + 0.06, '#c6a185')
      m.box(x, 0.093, z + (s * (hi - lo)) / 2, width, 0.193, 0.1, '#d1ad85')
    }
    if (m.grove) {
      for (let t = lo + 0.23; t < hi; t += 0.46) {
        for (const side of [-1, 1]) {
          const a = 2.74 * t + side
          m.grove.foliage(x + side * width * 0.309, soil, t, 0.26 + 0.04 * Math.sin(a), 0.18 + 0.04 * Math.cos(a), a)
        }
      }
      return
    }
    for (let t = lo + 0.12; t < hi; t += 0.28) {
      for (const side of [-1, 1]) planting.tuft(x + side * width * 0.35, t, 0.33 + Math.cos(t * 15) * 0.13)
    }
  }
  for (const [a, b] of roses) border(67.49, a - 0.38, b + 0.38, 1.44)
  for (const [a, b] of sunflowers) border(69.85, a - 0.24, b + 0.24, 1.87)
  const clusters = new T.InstancedMesh(
    m.grove ? flowerShape(m.daylight ? 'sunflower' : 'seedhead').geometry().rotateX(pi / 2) : rayFlower(m.daylight),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    sunflowers.reduce((n, [a, b]) => n + Math.ceil((b - a) / 0.51), 0),
  )
  clusters.name = 'teaching-sunflowers'
  if (m.grove) {
    clusters.material.onBeforeCompile = flowerMaterial
    clusters.userData.grove = true
    clusters.userData.flower = true
  }
  const dummy = new T.Object3D()
  let count = 0
  for (const [a, b] of sunflowers) {
    for (let z = a; z < b; z += 0.51) {
      const x = 69.38 + m.rand() * 0.95
      const y = 1.08 + m.rand() * 0.95
      if (m.grove) {
        m.grove.stalk(x, soil, z, 0.29, y - soil, z * 5.33)
        m.grove.foliage(x, soil, z, 0.393, 0.37, z * 3.22)
      } else {
        m.pole(x, y * 0.5, z, 0.019, y, m.daylight ? '#73a531' : '#927338')
        for (let i = 1; i <= 5; i++) {
          const t = i / 6,
            angle = i * 2.4 + z
          const size = 0.22 - 0.087 * t
          m.oval(
            x + 0.14 * Math.sin(angle),
            y * t,
            z + 0.14 * Math.cos(angle),
            0.081,
            0.041,
            size,
            m.daylight ? (i % 2 ? '#4d7c31' : '#6e9630') : '#917737',
            true,
            angle,
          )
        }
        planting.tuft(x, z, 0.29)
      }
      dummy.position.set(x, y, z)
      dummy.rotation.set(m.daylight ? -0.09 - m.rand() * 0.3 : 0.59, -0.58 - m.rand() * 0.97, z, 'YXZ')
      const size = 0.64 + m.rand() * 0.53
      dummy.scale.setScalar(m.grove ? 0.268 * size : size)
      if (m.grove) clusters.setColorAt(count, new T.Color(size > 0.86 ? '#ffcb32' : '#ffdd52'))
      dummy.updateMatrix()
      clusters.setMatrixAt(count++, dummy.matrix)
      planting.contact(x, z, 1.2, 1.2)
    }
  }
  clusters.count = count
  if (m.grove) {
    clusters.computeBoundingSphere()
    clusters.castShadow = clusters.receiveShadow = true
  }
  m.scene.add(clusters)
  for (const [a, b] of roses)
    for (let z = a; z < b; z += 0.68) {
      const x = 67.31 + m.rand() * 0.51
      const h = 0.64 + 0.35 * m.rand()
      planting.contact(x, z, 2.42, 2.5)
      if (m.grove) {
        // Each rose bush has a leafy centre and six outward-growing shoots.
        // Keep the shrub and petal draws aligned with the existing campus.
        m.grove.foliage(x, soil, z, 0.56, h * 0.83, m.rand() * pi)
        for (let i = 0; i < 6; i++) {
          const a = (i * pi) / 3 + z
          const u = x + 0.37 * Math.sin(a)
          const v = z + 0.34 * Math.cos(a)
          const y = h * (0.58 + 0.42 * m.rand())
          m.grove.foliage(u, soil, v, 0.356, y * 0.83, m.rand() * pi)
          if (!m.daylight) continue
          const radius = 0.116 + 0.051 * m.rand()
          const tilt = 0.41 + 0.79 * m.rand()
          const yaw = a + (m.rand() - 0.5) * 0.54
          const top = y + 0.067 + 0.088 * m.rand()
          const tone = m.rand() > 0.38 ? '#ffcf50' : '#ffec98'
          if (m.rand() < 0.36) continue
          m.pole(u, (top + soil) / 2, v, 0.014, top - soil, '#58803d')
          m.grove.foliage(u, y - 0.122, v, 0.187, 0.195, a)
          m.grove.flower('rose', u, top, v, radius, yaw, tilt, tone)
        }
        continue
      }
      m.shrub(x, h * 0.49, z, 0.68, h * 0.53, 0.63, m.daylight ? '#436928' : '#723f26', true)
      for (let i = 0; i < 6; i++) {
        const angle = i * 2.4 + z
        const u = x + Math.cos(angle) * 0.48,
          v = z + Math.sin(angle) * 0.48
        const y = h * (0.55 + 0.44 * m.rand())
        m.shrub(u, y, v, 0.26, 0.29, 0.25, m.daylight ? (i % 2 ? '#63912b' : '#527638') : '#b7772f', true)
        if (!m.daylight) continue
        for (let j = 0; j < 3; j++) {
          const t = j * 2.09 + angle
          const X = u + Math.sin(t) * 0.144,
            Z = v + Math.cos(t) * 0.144
          m.oval(X, y + 0.225, Z, 0.094, 0.083, 0.097, '#f7ae17', true)
          m.oval(X, y + 0.27, Z, 0.071, 0.057, 0.071, j ? '#ffdf39' : '#fff5a2', true)
        }
      }
    }
}
