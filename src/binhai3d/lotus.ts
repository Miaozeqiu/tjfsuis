import * as T from 'three'
import { lotusBed } from '../campus/lotus'
import { flowerMaterial, flowerShape } from './flowers'
import { type Model, pi } from './model'
import { distantProfile } from './projectedDetail'

// A shallow dished leaf. Alternating light ribs run to the wavy margin.
// The second ring folds up to catch a thin highlight seen from the bridge.
function leaf() {
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const n = 24
  for (let j = 0; j <= 3; j++)
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * pi) / n
      const edge = 1 + 0.04 * Math.cos(t * 5) + 0.05 * Math.sin(t * 3)
      const r = [0.04, 0.44, 0.92, 1][j] * edge
      const y = [-0.015, 0.07, 0.087, 0.21][j] + r * (Math.sin(4 * t) * 0.068 + Math.cos(t * 6) * 0.034)
      points.push(r * Math.cos(t), y, r * Math.sin(t))
      const l = (i % 3 === 0 ? 1 : 0.77) + (j === 3 ? 0.15 : 0)
      colors.push(l, l, l * 0.95)
      if (j) {
        const a = n * (j - 1) + i,
          b = n * (j - 1) + ((i + 1) % n)
        indices.push(a, b, a + n, b, b + n, a + n)
      } else if (i >= 2) indices.push(0, i, i - 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return distantProfile(g, 0.095, () => {
    // Keep the upturned rim and the original dish centre on the far bank.
    const far: number[] = []
    for (let i = 0; i < n; i += 2) {
      const a = 2 * n + i, b = 2 * n + ((i + 2) % n)
      far.push(0, b, a, a, b, a + n, b, b + n, a + n)
    }
    return far
  })
}
function blossom() {
  const xyz: number[] = [],
    shades: number[] = [],
    indices: number[] = []
  for (let layer = 0; layer < 3; layer++)
    for (let i = 0; i < 8; i++) {
      const ang = (i * pi) / 4 + layer * 0.35
      const tint = new T.Color(['#f25585', '#ff99b6', '#fff4ec'][layer])
      const base = xyz.length / 3
      for (let j = 0; j <= 5; j++) {
        const t = j / 5,
          r = 0.022 + [0.228, 0.17, 0.105][layer] * t
        const half = 0.096 * Math.pow(Math.sin(t * pi), 0.54)
        for (const v of [-1, 0, 1]) {
          const s = half * v
          xyz.push(
            r * Math.cos(ang) - s * Math.sin(ang),
            t * (0.084 + layer * 0.074) + t * t * 0.058 + 0.022 * Math.abs(v),
            r * Math.sin(ang) + s * Math.cos(ang),
          )
          const col = tint.clone().lerp(new T.Color('#fff1d9'), (1 - t) * 0.73)
          shades.push(col.r, col.g, col.b)
          if (j && v > -1) {
            const n = base + j * 3 + v + 1
            indices.push(n - 4, n - 3, n, n - 4, n, n - 1)
          }
        }
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
// Object-space veins keep their orientation as each instance turns.
// Derivative filtering removes the fine branches at walking distance.
function waxyLeaf() {
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.57 })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 blade;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      blade=position.xz;`,
      )
    shader.fragmentShader =
      'varying vec2 blade;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float radius=length(blade);
      float arc=atan(blade.y,blade.x)*2.546479;
      float gap=abs(fract(arc+.5)-.5)*radius;
      float scale=max(.001,length(fwidth(blade)));
      float rib=1.-smoothstep(.001,.006+scale,gap);
      float twig=abs(fract(radius*11.-gap*6.+.5)-.5);
      float veins=rib+.52*(1.-smoothstep(.01,.053+scale*11.,twig));
      veins*=1.-smoothstep(.008,.05,scale);
      diffuseColor.rgb*=.72+.29*smoothstep(.05,.82,radius);
      diffuseColor.rgb+=vec3(.102,.125,.026)*(veins+1.-smoothstep(.01,.067,radius));
    `,
      )
  }
  return mat
}
export function lotus(m: Model) {
  const plants = lotusBed().filter((_, j) => m.daylight || j % 3 !== 0)
  const material = () => new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  const leaves = new T.InstancedMesh(leaf(), m.finishMaps ? waxyLeaf() : material(), plants.length)
  leaves.name = 'lotus-leaves'
  leaves.receiveShadow = true
  leaves.castShadow = !!m.finishMaps
  const summerLotus = m.grove && m.daylight
  const flowers = new T.InstancedMesh(
    summerLotus ? flowerShape('lotus').geometry() : blossom(),
    material(),
    plants.filter((p) => p.bloom).length,
  )
  if (summerLotus) {
    flowers.material.onBeforeCompile = flowerMaterial
    flowers.userData.grove = true
    flowers.userData.flower = true
    flowers.castShadow = flowers.receiveShadow = true
  }
  flowers.name = 'lotus-flowers'
  const dummy = new T.Object3D()
  const deep = new T.Color(m.finishMaps ? '#156c53' : m.daylight ? '#19694d' : '#575d36'),
    light = new T.Color(m.finishMaps ? '#7ca948' : m.daylight ? '#acd245' : '#c0a146')
  let k = 0
  for (const [i, { x, z, height: y, tone, r, turn, bloom }] of plants.entries()) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(Math.min(0.23, (y - 0.083) * 1.2), turn, Math.sin(x * 4) * 0.056, 'YXZ')
    const span = m.finishMaps ? r * 1.21 : r
    dummy.scale.set(span, Math.min(0.61, r), span * 0.935)
    dummy.updateMatrix()
    leaves.setMatrixAt(i, dummy.matrix)
    leaves.setColorAt(i, deep.clone().lerp(light, tone * tone))
    // Submerged stems meet the lowered lake bed and bend optically with
    // the rest of the opaque scene. Low pads also need a petiole.
    const root = m.finishMaps ? -3.2 : 0
    if (y > 0.22 || m.finishMaps) m.pole(x, (y + root) * 0.5, z, 0.014, y - root, '#678740')
    if (!bloom) continue
    const a = x + 0.21,
      b = z - 0.15,
      h = y + 0.4 + 0.18 * Math.cos(turn)
    m.pole(a, (h + root) * 0.5, b, 0.016, h - root, '#63783b')
    if (m.daylight) {
      dummy.position.set(a, h, b)
      dummy.rotation.set(0.21, turn, -0.24)
      dummy.scale.setScalar((summerLotus ? 0.283 : 1) * (0.9 + tone * 0.52))
      dummy.updateMatrix()
      if (summerLotus) {
        flowers.setColorAt(k, new T.Color(tone < 0.5 ? '#fa4788' : '#ff7aa2'))
        m.rand() // The classic pollen sphere had one random orientation.
      } else m.oval(a + 0.027, h + 0.14, b + 0.026, 0.067, 0.076, 0.063, '#ffce45', true)
      flowers.setMatrixAt(k++, dummy.matrix)
    } else m.pole(a, h, b, 0.081, 0.092, '#977640')
  }
  flowers.count = k
  m.scene.add(leaves, flowers)
}
