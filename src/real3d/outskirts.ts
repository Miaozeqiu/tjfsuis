import * as T from 'three'
import { pattern } from '../binhai3d/model'

type Footprint = { x: number; z: number; w: number; d: number; h: number }
const belts = [
  [-312, -84, -891, 8, 0.035],
  [11, 360, -874, 10, -0.021],
  [421, 914, -914, 9, 0.057],
  [-471, 900, -1110, 10, -0.012],
  [-340, 1198, -1220, 6, 0.016],
  [-631, 1310, -1450, 10, -0.038],
  [-976, 1570, -1870, 9, 0.086],
  [-814, 1820, -2230, 14, -0.035],
  [-1040, 2010, -2600, 12, 0.027],
] as const
const size = 2048,
  span = 6300
// A14–16, W01. The low northern basin is broken up by levees. Keep
// its water mask in the terrain's alpha channel for angle-dependent light.
export function outskirts(scene: T.Scene, plots: Footprint[], sun: T.Vector3, limit?: number) {
  const beds = pattern(size, size, (c) => {
    let seed = 502
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const pick = (a: string[]) => a[Math.floor(rand() * a.length)]
    const rect = (x: number, z: number, w: number, d: number, ink: string) => {
      c.fillStyle = ink
      c.fillRect(x, z, w, d)
    }
    c.translate(size / 2, size / 2)
    c.scale(size / span, size / span)
    rect(-3150, -3150, span, span, '#77796a')
    const field = ['#878663', '#656e51', '#7e795d', '#a39b72', '#6e735a', '#777e66']
    // Narrower streets to the south, service yards in the east.
    for (let z = -3150; z < 3150; ) {
      const north = z < -1130
      const depth = north ? Math.min(-1130 - z, 104 + rand() * 127) : 82 + rand() * 91
      for (let x = -3150; x < 3150; ) {
        const w = (north ? 212 : 147) + rand() * (north ? 358 : 149)
        rect(x, z, w - 6, depth - 9, pick(field))
        const water =
          north &&
          x > -1120 &&
          rand() < 0.64 &&
          !plots.some(
            (p) =>
              p.x > x - p.w / 2 && p.x < x + w + p.w / 2 && p.z > z - p.d / 2 && p.z < z + depth + p.d / 2,
          )
        if (water && depth > 50) {
          const u = x + 9,
            v = z + 8
          c.clearRect(u, v, w - 24, depth - 28)
          rect(u, v, w - 24, depth - 28, 'rgba(91,121,121,.25)')
          rect(x, z + depth - 15, w - 5, 5, '#b2aa8c')
          if (w > 390) {
            const part = x + 102 + rand() * 163
            rect(part, z, 14, depth - 7, '#6f7457')
            rect(part + 3, z, 4, depth - 7, '#a19979')
          }
        } else {
          const lanes = 2 + Math.floor(rand() * 4)
          for (let i = 0; i < lanes; i++)
            rect(x + (i * (w - 8)) / lanes, z, (w - 8) / lanes - 2, depth - 10, pick(field))
          if (!north && (x < -1540 || z > 1630 || x > 1780) && rand() > 0.22) {
            const roof = pick(['#b3a698', '#9c7e72', '#828981', '#93989b'])
            const spacing = 28 + rand() * 17
            for (let u = x + 10; u < x + w - 51; u += 59)
              for (let v = z + 10; v < z + depth - 28; v += spacing) {
                if (rand() < 0.21) continue
                rect(u + 9, v + 3, 47, 19, '#484d46')
                rect(u, v, 45, 16, roof)
              }
          }
        }
        for (let k = 0; k < w; k += 8 + rand() * 8)
          if (rand() > 0.25)
            rect(x + k, z - 6, 6 + rand() * 12, 6 + rand() * 7, pick(['#475236', '#5f613d', '#384937']))
        x += w
      }
      z += depth
    }
    // Keep the vegetation and its embankment on the same survey line.
    // The canvas alpha also gates reflections, including under the trees.
    for (const [left, right, z, , slope] of belts) {
      if (z >= -1130) continue
      for (const [width, ink, offset] of [
        [21, '#626b4a', 4.5],
        [4, '#998f76', -3],
        [6, '#48513c', 7],
      ] as const) {
        c.lineWidth = width
        c.strokeStyle = ink
        c.beginPath()
        c.moveTo(left - 10, z + left * slope + offset)
        c.lineTo(right + 10, z + right * slope + offset)
        c.stroke()
      }
    }
    // Project each roof footprint onto the ground along the actual solar
    // vector. One filled path avoids repeatedly darkening overlaps.
    c.beginPath()
    for (const { x, z, w, d, h } of plots) {
      const a = x - w / 2,
        b = z - d / 2
      const dx = (-sun.x * h) / Math.max(sun.y, 1),
        dz = (-sun.z * h) / Math.max(sun.y, 1)
      rect(a - 6, b - 5, w + 11, d + 9, '#968f80')
      const u = dx > 0 ? a + w : a,
        v = dz > 0 ? b + d : b
      const s = 2 * x - u,
        t = 2 * z - v
      c.moveTo(s, t)
      c.lineTo(u, t)
      c.lineTo(u + dx, t + dz)
      c.lineTo(u + dx, v + dz)
      c.lineTo(s + dx, v + dz)
      c.lineTo(s, v)
      c.closePath()
    }
    c.fillStyle = 'rgba(24,33,39,.49)'
    c.fill()
  }, limit)
  const base = new T.Mesh(new T.PlaneGeometry(span, span), new T.MeshLambertMaterial({ map: beds }))
  base.name = 'binhai-outskirts'
  base.rotation.x = -Math.PI / 2
  base.material.customProgramCacheKey = () => 'binhai-ponds-1'
  base.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      vec2 p=(vMapUv-.5)*vec2(6300.,-6300.);
      if(p.x>-1230. && p.x<1330. && p.y>-1130. && p.y<752.)discard;
      #include <map_fragment>
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      float water=1.-smoothstep(.28,.92,diffuseColor.a);
      vec3 eye=normalize(cameraPosition-vec3(p.x,.19,p.y));
      float grazing=pow(1.-clamp(eye.y,0.,1.),5.);
      float ripple=sin(p.y*.28+p.x*.017)*.012+sin(p.y*.057+p.x*.002)*.018;
      vec3 reflected=mix(vec3(.048,.09,.103),vec3(.31,.46,.47),grazing)+ripple;
      outgoingLight=mix(outgoingLight,reflected,water);
      diffuseColor.a=1.;
      #include <opaque_fragment>
    `,
      )
  }
  base.position.y = 0.19
  scene.add(base)
}

// Off-campus windbreaks at 0.8–2.5 km. Two intersecting crowns retain
// their depth when orbiting, while sharing the existing photograph atlas.
export function windbreaks(scene: T.Scene, map: T.Texture) {
  const g = new T.BufferGeometry()
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let j = 0; j < 2; j++) {
    const x = j ? 0.26 : 0.5,
      z = j ? -0.45 : 0.1,
      k = j * 4
    pos.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z)
    uv.push(0.013, 0.013, 0.487, 0.013, 0.487, 0.487, 0.013, 0.487)
    for (const v of [0.31, 0.22, 1.08, 1.26]) colors.push(v, v, v)
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  for (const [id, buffer, n] of [
    ['position', pos, 3],
    ['color', colors, 3],
    ['uv', uv, 2],
  ] as const)
    g.setAttribute(id, new T.Float32BufferAttribute(buffer, n))
  g.setIndex(indices)
  const trees: { x: number; z: number; h: number }[] = []
  let seed = 74
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const [left, right, z, h, slope] of belts) {
    for (let x = left; x < right; x += 4 + rand() * 4) {
      if (rand() < (z < -1130 ? 0.138 : 0.056)) {
        x += rand() * (z < -1130 ? 92 : 34)
        continue
      }
      const mass = 0.93 + 0.17 * Math.sin(x * 0.039 + z) + 0.15 * Math.sin(x * 0.091)
      trees.push({ x, z: z + x * slope + rand() * 9, h: h * mass * (0.48 + 0.61 * rand()) })
    }
  }
  const m = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.18,
    alphaToCoverage: true,
  })
  const mesh = new T.InstancedMesh(g, m, trees.length)
  mesh.name = 'binhai-northern-windbreaks'
  const t = new T.Object3D(),
    color = new T.Color()
  trees.forEach(({ x, z, h }, i) => {
    t.position.set(x, 0.07, z)
    t.rotation.y = rand() * Math.PI
    t.scale.set(h * 1.36, h, h * 1.35)
    t.updateMatrix()
    mesh.setMatrixAt(i, t.matrix)
    mesh.setColorAt(i, color.set(rand() < 0.23 ? '#e5b45c' : '#aac093').multiplyScalar(1.5 + rand()))
  })
  mesh.computeBoundingSphere()
  scene.add(mesh)
}
