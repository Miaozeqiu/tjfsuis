// P37 and P42. Only the photographed ground-floor hall is modelled.
// The upper floors and the passages behind the side doors remain closed.
import * as T from 'three'
import { doors } from './doors'
import { type Model, pattern, pi } from './model'
import { amber, enamel, ivory } from './enamel'

const level = 1.14,
  soffit = 4.78
const metal = '#79685b',
  stone = '#ebddcd'
export const lobbyEntry = { width: 2.62, height: 3.82 }

// A short camera arm normally swings up over a wall. In the hall it must
// stay below the ceiling, and a line through the door must clear its lintel.
export function lobbyCameraHeight(x: number, z: number, cx: number, cz: number) {
  const inHall = (a: number, b: number) => Math.abs(a) < 10 && b > -8 && b < 9.6
  if (!inHall(x, z) && !inHall(cx, cz)) return Infinity
  return Math.max(z, cz) > 8 ? lobbyEntry.height - 0.28 : soffit - 0.35
}

function medallion(c: CanvasRenderingContext2D) {
  const rim = '#674e3a',
    paper = '#fff1ca',
    blue = '#4c6480'
  function circle(radius: number, col: string) {
    c.fillStyle = col
    c.beginPath()
    c.arc(0, 0, radius, 0, 2 * pi)
    c.fill()
  }
  function text(value: string, r: number, bend: number, reverse = false) {
    c.fillStyle = rim
    c.font = reverse ? 'bold 42px "Songti SC",serif' : 'bold 30px Georgia,serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let j = 0; j < value.length; j++) {
      c.save()
      c.rotate((j / (value.length - 1) - 0.5) * bend * (reverse ? -1 : 1))
      c.fillText(value[j], 0, r)
      c.restore()
    }
  }
  c.save()
  c.scale(0.01, 0.01)
  circle(245, rim)
  circle(236, paper)
  circle(183, rim)
  circle(177, paper)
  circle(172, blue)
  for (let i = 0; i < 8; i++) {
    c.rotate(pi / 4)
    c.fillStyle = paper
    c.fillRect(-2, 29, 4, 143)
  }
  text('TIANJIN FOREIGN STUDIES UNIVERSITY', -208, 3.76)
  text('天津外国语大学', 207, 2.01, true)
  // Original clock-tower motif in the tiled floor.
  for (const col of [rim, paper]) {
    const inset = col === rim ? 0 : 6
    c.fillStyle = col
    c.beginPath()
    c.arc(0, -16, 105 - inset, pi, 2 * pi)
    c.lineTo(105 - inset, 83)
    c.lineTo(141 - inset, 95)
    c.lineTo(141 - inset, 113 - inset)
    c.lineTo(-141 + inset, 113 - inset)
    c.lineTo(-141 + inset, 95)
    c.lineTo(-105 + inset, 83)
    c.closePath()
    c.fill()
  }
  c.translate(0, -14)
  circle(65, rim)
  circle(58, paper)
  circle(52, rim)
  circle(49, paper)
  c.fillStyle = rim
  c.fillRect(-4, -44, 8, 48)
  c.rotate(1.08)
  c.fillRect(-4, -4, 8, 39)
  c.rotate(-1.08)
  for (const s of [-1, 1]) {
    for (const i of [-1, 0, 1]) c.fillRect(s * (83 + i * 7) - 1.5, -10, 3, 107)
    for (const y of [-14, 91, 101]) c.fillRect(s * 84 - 19, y, 38, 6)
  }
  c.restore()
}
export function hallFloor(soft: boolean, albedoOnly = false, limit?: number) {
  const tile = pattern(1792, 1536, (c) => {
    c.scale(1792 / 20, 1536 / 17)
    c.translate(10, 8)
    const wash = c.createLinearGradient(0, -8, 0, 9)
    wash.addColorStop(0, '#b8b6af')
    wash.addColorStop(0.5, '#f0e1cd')
    wash.addColorStop(0.92, '#fff0d7')
    wash.addColorStop(1, '#cdb99f')
    c.fillStyle = albedoOnly ? '#e6ddce' : wash
    c.fillRect(-10, -8, 20, 17)
    function crest() {
      c.save()
      c.translate(0, 3.66)
      medallion(c)
      c.restore()
    }
    const step = soft ? 2 : 1
    for (let i = -10; i <= 10; i += step) {
      c.fillStyle = soft ? '#96867636' : '#96867655'
      c.fillRect(i, -8, 0.012, 17)
      c.fillRect(-10, i, 20, 0.012)
      for (let j = -8; j < 9; j += step) {
        c.fillStyle = (i * i + 17 * j + 21 * i * j) % 7 > 1 ? '#ffffff09' : '#4c535606'
        c.fillRect(i, j, step, step)
      }
    }
    // Inlaid as one piece, with no grout crossing the clock or letters.
    crest()
    // With a lightmap the lamps and column contacts are already present.
    // A painted reflection would stay locked to the floor as the eye moves.
    if (albedoOnly) return
    function glow(x: number, z: number, w: number, d: number, col: string) {
      c.save()
      c.translate(x, z)
      c.scale(w, d)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, col)
      g.addColorStop(1, soft ? 'transparent' : col.slice(0, 7) + '00')
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    for (const s of [-1, 1]) {
      glow(s * 9.83, 0, 2.02, 13, '#63473653')
      for (const z of [0.15, -4.75]) {
        glow(4.37 * s, z, 1.36, 0.95, '#4a2b1dbb')
        glow(4.37 * s, z + 1, 0.6, 1.98, '#7b362135')
      }
    }
    glow(0, -5.23, 4.1, 3.6, '#af241e30')
  }, limit)
  return tile
}
// A softly lit ceiling panel. Recessed lamps are baked into the
// underside so they do not light the entire outdoor scene.
function ceiling(m: Model) {
  const lamps: number[][] = []
  const tex = pattern(1024, 1024, (c) => {
    c.scale(1024 / 20, 1024 / 18)
    c.translate(10, 9)
    c.fillStyle = '#dfd6c8'
    c.fillRect(-10, -9, 20, 18)
    for (let i = -3; i <= 3; i++)
      for (const z of [-6, -3, 2.12, 5.44, 7.92]) {
        const x = i * 2.74
        // The underside faces down, so the canvas rows run toward -Z.
        if (m.finishMaps) lamps.push([x, soffit - 0.03, -z])
        const halo = c.createRadialGradient(x, z, 0.09, x, z, 1.75)
        halo.addColorStop(0, '#fffff4')
        halo.addColorStop(0.24, '#fffdf4ae')
        halo.addColorStop(1, '#fffdfa00')
        c.fillStyle = halo
        c.fillRect(x - 1.75, z - 1.75, 3.5, 3.5)
        c.fillStyle = '#978678'
        c.beginPath()
        c.arc(x, z, 0.148, 0, 2 * pi)
        c.fill()
        c.fillStyle = '#fffff5'
        c.beginPath()
        c.arc(x, z, 0.126, 0, 2 * pi)
        c.fill()
      }
    for (let i = -2; i <= 2; i++) {
      const x = i * 3.94
      for (const z of [-4.75, 3.76]) {
        c.fillStyle = '#635951'
        c.fillRect(x - 0.42, z - 0.119, 0.84, 0.24)
        c.fillStyle = '#ab9984'
        for (let j = 0; j < 15; j++) c.fillRect(x - 0.4 + 0.056 * j, z - 0.12, 0.021, 0.24)
      }
    }
  }, m.budget?.atlasEdge)
  const ceiling = new T.Mesh(new T.PlaneGeometry(20, 18), new T.MeshBasicMaterial({ map: tex }))
  ceiling.rotation.x = pi / 2
  ceiling.position.y = soffit - 0.03
  if (m.finishMaps) {
    ceiling.name = 'main-lobby-ceiling'
    ceiling.userData.downlights = lamps
  }
  m.scene.add(ceiling)
  return tex
}

// P42. The polished inlay sees the ceiling fixtures at a grazing angle.
// Trace the reflected direction to the existing ceiling sheet. The lit
// mode swaps in its own material, so the two effects never stack.
function lobbySheen(material: T.MeshBasicMaterial, ceilingSheet: T.Texture) {
  material.customProgramCacheKey = () => 'lobby-ceiling-sheen'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.hallCeiling = { value: ceilingSheet }
    shader.fragmentShader =
      'uniform sampler2D hallCeiling;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        vec2 floorAt=(vMapUv-.5)*vec2(20.,-17.)+vec2(0.,.5);
        vec2 eyeRay=floorAt-cameraPosition.xz;
        float rise=max(.05,cameraPosition.y-${level});
        vec2 hit=floorAt+eyeRay*(${soffit - 0.03 - level}/rise);
        vec2 edge=vec2(9.5,8.)-abs(hit-vec2(0.,.53));
        float mask=smoothstep(.0,.55,min(edge.x,edge.y));
        vec2 uv=clamp(.5+hit/vec2(20.,18.),.001,.999);
        vec3 ceiling=texture2D(hallCeiling,uv,1.25).rgb;
        float angle=rise/length(vec3(eyeRay,rise));
        diffuseColor.rgb+=mask*max(ceiling-.745,0.)*(.11+.57*pow(1.-angle,2.));
      `,
      )
  }
}

function plaque(m: Model, x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
  if (m.finishMaps?.elevations) {
    m.box(x, y, z - 0.012, w + 0.052, h + 0.052, d, '#614637')
    for (const s of [-1, 1]) {
      m.box(x + s * (w / 2 - 0.018), y, z + d / 2, 0.012, h - 0.024, 0.012, '#d4ad70')
      m.box(x, y + s * (h / 2 - 0.018), z + d / 2, w - 0.026, 0.012, 0.012, '#d4ad70')
    }
  }
  m.box(x, y, z, w, h, d, color)
}
function marble(soft: boolean) {
  return pattern(384, 384, (c) => {
    const px = c.createImageData(384, 384)
    for (let y = 0; y < 384; y++)
      for (let x = 0; x < 384; x++) {
        const i = (y * 384 + x) * 4
        let tone
        if (soft) {
          const grain = Math.sin(x * 13 + y * 51)
          const u =
            x * 0.047 +
            y * 0.056 +
            Math.sin(y * 0.034) * 0.94 +
            0.68 * Math.cos(x * 0.074) +
            0.47 * Math.sin((x - y) * 0.097)
          const v =
            3 * Math.sin(u * 2) +
            2 * Math.sin(13 * u) -
            12 * Math.pow(Math.abs(Math.sin(0.63 * u + 0.36 * Math.sin(x * 0.16))), 14) +
            6 * grain
          tone = 219 + v * 0.36
        } else {
          // Periodic across the cut edges. Let mineral seams branch and
          // fade rather than repeating a row of diagonal black stripes.
          const a = x * ((2 * pi) / 384)
          const b = y * ((2 * pi) / 384)
          // A single sampled sine aliases into diagonal stripes up close.
          const grain = Math.sin(
            97 * a + 71 * b + 9 * Math.sin(44 * a - 61 * b) + 3 * Math.cos(37 * b + 31 * a),
          )
          const band = Math.sin(a + 2 * b) + 0.68 * Math.sin(4 * a - b) + 0.25 * Math.cos(a - b * 7)
          const seam = Math.sin(
            a * 2 + b + 1.18 * band + 0.08 * Math.sin(13 * b + a) + 0.044 * Math.cos(27 * a - 9 * b),
          )
          const vein = Math.max(0, 1 - Math.abs(seam + 0.05 * grain) * 12)
          tone = 228 + 3.2 * band + 1.8 * grain - (9 + 4 * band) * vein
        }
        px.data[i] = tone + (soft ? 18 : 5)
        px.data[i + 1] = tone + 1
        px.data[i + 2] = tone - (soft ? 17 : 5)
        px.data[i + 3] = 255
      }
    c.putImageData(px, 0, 0)
    c.fillStyle = soft ? '#90867824' : '#90867836'
    for (let i = 0; i < 384; i += 128) {
      c.fillRect(0, i, 384, 1)
      c.fillRect(i, 0, 1, 384)
    }
  })
}

// P42. The pairs in the side walls are closed. Keep the reveal, the
// inset vision panels and their seals separate from the facade shader.
function sideDoors(m: Model, side: number, z: number) {
  const batch = m.boxBatch
  const paint = '#ddd9cc',
    steel = '#b8b5aa',
    seal = '#423f39'
  const part = (x: number, y: number, offset: number, w: number, h: number, d: number, color: string) =>
    m.box(side * x, y, z + offset, w, h, d, color)

  part(9.456, 2.46, 0, 0.083, 2.63, 2.32, seal)
  for (const s of [-1, 1]) {
    const centre = s * 0.538
    // The pane sits inside a real aperture, 17 mm behind the painted face.
    part(9.378, 1.777, centre, 0.08, 1.234, 1.064, paint)
    part(9.378, 3.514, centre, 0.08, 0.308, 1.064, paint)
    for (const edge of [-1, 1]) part(9.378, 2.877, centre + edge * 0.363, 0.08, 0.966, 0.338, paint)
    part(9.396, 2.877, centre, 0.062, 0.966, 0.388, seal)
    part(9.393, 2.439, s * 1.116, 0.178, 2.59, 0.082, '#827563')
  }
  part(9.393, 3.74, 0, 0.178, 0.12, 2.314, '#827563')
  m.boxBatch = 'lobby-door-glass'
  for (const s of [-1, 1]) part(9.36, 2.877, s * 0.538, 0.01, 0.892, 0.316, '#334149')
  m.boxBatch = 'lobby-hardware'
  part(9.365, level + 0.007, 0, 0.224, 0.014, 2.17, steel)
  for (const s of [-1, 1]) {
    const centre = s * 0.538
    for (const edge of [-1, 1]) {
      part(9.342, 2.877, centre + edge * 0.185, 0.026, 0.97, 0.032, steel)
      part(9.342, 2.877 + edge * 0.466, centre, 0.026, 0.031, 0.338, steel)
      part(9.297, 2.219 + edge * 0.187, s * 0.126, 0.094, 0.03, 0.032, steel)
    }
    part(9.25, 2.219, s * 0.126, 0.034, 0.422, 0.036, '#b4a593')
    part(9.333, 1.283, centre, 0.012, 0.19, 1.031, '#a4a299')
  }
  m.boxBatch = batch
}

function columnBase() {
  return new T.LatheGeometry(
    [
      new T.Vector2(0.845, 0),
      new T.Vector2(0.845, 0.044),
      new T.Vector2(0.826, 0.061),
      new T.Vector2(0.826, 0.28),
      new T.Vector2(0.811, 0.3),
      new T.Vector2(0.76, 0.3),
    ],
    48,
  )
}

function lobbyJoinery(m: Model) {
  const red = '#a3392d',
    wood = '#a35436'
  // The same enamel and brass as the main entrance, inside the
  // existing column line. Keep the motto and the floor seal clear.
  for (const s of [-1, 1]) {
    const a = s * 4.37
    for (const t of [-1, 1]) {
      const y = t > 0 ? 4.455 : 1.388
      m.pole(a, y, 0.15, 0.917, 0.458, enamel)
      m.pole(a, y - t * 0.21, 0.15, 0.943, 0.128, amber)
      m.round(a, y, -4.75, 1.674, 0.473, 1.676, enamel)
      m.box(a, y - t * 0.199, -4.75, 1.74, 0.095, 1.713, amber)
      m.round(a + t * 0.376, 2.933, 0.979, 0.061, 2.56, 0.081, amber)
    }
    for (const z of [-3.21, 4.04]) {
      const u = s * 6.93
      m.pole(u, 4.51, z, 0.074, 0.54, wood)
      m.pole(u, 4.269, z, 0.423, 0.151, amber)
      m.oval(u, 4.013, z, 0.319, 0.336, 0.319, '#fff8ca', false, 0)
      m.pole(u, 3.732, z, 0.178, 0.082, amber)
    }
    m.box(s * 9.384, 1.551, 0.51, 0.135, 0.762, 16.48, wood)
    m.box(s * 9.347, 1.914, 0.51, 0.187, 0.09, 16.53, amber)
    for (const z of [-3.25, 3.91]) {
      for (const t of [-1, 1]) {
        m.round(s * 9.159, 2.51, z + t * 1.16, 0.337, 2.86, 0.223, ivory)
        m.round(s * 9.118, 2.3, z + t * 0.13, 0.134, 0.53, 0.11, amber)
        m.box(s * 9.218, 1.36, z + t * 0.545, 0.121, 0.364, 1.023, wood)
      }
      m.round(s * 9.156, 3.868, z, 0.533, 0.323, 2.94, enamel)
      m.round(s * 9.139, 4.04, z, 0.52, 0.142, 2.74, amber)
    }
    // Backlit sconces flank the inscription.
    m.round(a, 3.2, -3.91, 0.432, 1.33, 0.36, enamel)
    m.oval(a, 3.28, -3.639, 0.236, 0.429, 0.271, '#ffe5a3', false, 0)
    for (const t of [-1, 1]) m.pole(a, 3.28 + t * 0.367, -3.646, 0.233, 0.119, amber)
    m.round(a, 2.95, 0.931, 0.891, 2.812, 0.142, red)
    m.round(a, 2.97, 1.014, 0.748, 2.664, 0.064, red)
  }
  m.round(0, 3.034, -7.107, 7.49, 2.5, 0.297, amber)
  m.round(0, 3.034, -7.014, 7.24, 2.31, 0.284, red)
  for (const s of [-1, 1]) m.oval(s * 3.242, 3.05, -6.845, 0.114, 0.114, 0.084, amber, true, 0)
  m.round(0, 1.769, -7.131, 7.71, 0.228, 0.629, wood)
  m.box(0, 4.167, -0.35, 19.52, 0.139, 0.967, enamel)
  m.box(0, 4.293, 0.158, 19.37, 0.077, 0.094, amber)
}
export function mainLobby(m: Model) {
  // The default outdoor box shader adds brick or limestone to every face.
  // Keep the painted doors, signs, vents and ceiling trim in one interior batch.
  const batch = m.boxBatch
  const detailed = !!m.finishMaps?.elevations
  if (detailed) m.boxBatch = 'lobby-lacquer'
  const floor = hallFloor(m.soft, false, m.budget?.atlasEdge)
  const plane = new T.Mesh(new T.PlaneGeometry(20, 17), new T.MeshBasicMaterial({ map: floor }))
  plane.name = 'main-lobby-floor'
  plane.rotation.x = -pi / 2
  plane.position.set(0, level, 0.5)
  m.scene.add(plane)
  const slab = m.tile('veined-marble', () => marble(m.soft))
  // The full mass still casts shadows, blocks vehicles and appears on the
  // campus plan. Only pedestrians have a passage through the two open leaves.
  const outer = detailed ? 35 : 44
  m.obstacles.push({ x: 0, z: -8.33, w: 20, d: 2.09, h: soffit })
  for (const s of [-1, 1]) {
    m.obstacles.push(
      { x: (s * (outer + 9.62)) / 2, z: 0, w: outer - 9.62, d: 18, h: soffit },
      { x: s * 5.58, z: 8.75, w: 8.54, d: 1.16, h: soffit },
    )
    if (!detailed) {
      doors(m, s * 2.57, 9, 0, 2.5, 1.13, 2.7, 0.37)
      m.box(2.55 * s, 2.49, 8.75, 2.54, 2.81, 0.14, '#82969c')
      m.box(2.55 * s, 1.33, 8.66, 2.54, 0.36, 0.12, metal)
      for (const t of [1.32, 2.56, 3.79]) m.box(s * t, 2.51, 8.67, 0.11, 2.8, 0.29, '#e0dbcd')
      m.box(1.33 * s, 2.51, 8.77, 0.116, 2.8, 1.3, metal)
    }
    m.wall(6.68 * s, 8.6, level, 5.72, soffit - level, pi, slab, '#fffafa', 2, 1.15)
    if (!detailed) {
      m.wall(2.56 * s, 8.67, level + 0.26, 2.45, 2.37, pi, 'glass', '#7e8a98', 2, 1, 0.66)
      for (const t of [1.32, 2.56, 3.79]) m.box(s * t, 2.51, 8.501, 0.08, 2.72, 0.058, metal)
      m.box(s * 2.55, 3.86, 8.62, 2.62, 0.19, 0.43, metal)
      m.box(s * 2.55, 4.33, 8.69, 2.62, 0.84, 0.23, stone)
      m.box(s * 2.55, 2.32, 8.476, 2.56, 0.062, 0.08, '#efe2c9')
    }
    for (const z of [-3.25, 3.91]) {
      if (detailed) {
        sideDoors(m, s, z)
        continue
      }
      const x = 9.42 * s
      m.box(x, 2.5, z, 0.22, 2.76, 2.36, m.soft ? enamel : '#8e867c')
      for (const t of [-1, 1]) {
        const a = z + t * 0.546
        m.box(x - s * 0.124, 2.45, a, 0.12, 2.49, 1.062, m.soft ? '#367080' : '#dfd7c5')
        if (m.soft) m.round(x - s * 0.228, 2.971, a, 0.11, 0.976, 0.53, '#91c0cb')
        else {
          m.box(x - s * 0.21, 2.88, a, 0.031, 0.93, 0.35, '#50565a')
          m.box(x - s * 0.22, 2.21, z + t * 0.14, 0.047, 0.36, 0.048, metal)
        }
      }
      m.box(x - s * 0.04, 3.86, z, 0.36, 0.186, 2.45, metal)
    }
    m.wall(s * 9.5, 0.5, level, 16.4, soffit - level, (-s * pi) / 2, slab, '#fffdfa', 5.1, 1.15)
    m.box(9.49 * s, level + 0.1, 0.51, 0.08, 0.205, 16.48, metal)
    for (const z of [0.15, -4.75]) {
      const a = s * 4.37
      m.obstacles.push({ x: a, z, w: 1.51, d: 1.51, h: soffit })
      if (z > 0) {
        m.pole(a, 2.95, z, 0.78, 3.66, stone)
        if (detailed) m.fitting('lobby-skirting', columnBase, a, level, z)
        else m.pole(a, 1.29, z, 0.826, 0.3, '#563b2d')
        for (let i = 0; i < 24; i++) {
          const t = (i * pi) / 12
          if (detailed) {
            // Continue the same stone sheet around the column instead of
            // restarting its first few centimetres on each of 24 strips.
            const rim = (edge: number, y: number): [number, number, number] => [
              a + 0.796 * Math.sin(t + (edge * pi) / 24),
              y,
              z + 0.796 * Math.cos(t + (edge * pi) / 24),
            ]
            m.quad(
              slab,
              [rim(-1, 1.44), rim(1, 1.44), rim(1, 4.7), rim(-1, 4.7)],
              '#ffffff',
              (i + 1) / 12,
              1,
              i / 12,
            )
            continue
          }
          m.wall(
            a + 0.789 * Math.sin(t),
            z + 0.789 * Math.cos(t),
            1.44,
            0.211,
            3.26,
            t,
            slab,
            '#ffffff',
            0.077,
            1,
          )
        }
        if (!m.soft) plaque(m, a, 2.9, z + 0.797, 0.77, 2.78, 0.04, '#af3022')
        for (const [i, letter] of [...(s === 1 ? '中外求索' : '德业竞进')].entries())
          m.sign(a, 3.91 - i * 0.626, z + (m.soft ? 0.911 : 0.826), letter, 0.519, 0.551, 0, '', '#fff2c8')
      } else {
        m.walls(a, z, 1.48, 1.48, level, soffit - level, 'veined-marble', '#f9faff', 2.3, 1.14)
        m.box(a, 1.26, z, 1.57, 0.22, 1.57, metal)
      }
    }
  }
  if (!detailed) {
    m.box(0, 4.39, 8.77, 3.03, 1.16, 0.4, stone)
    m.box(0, 3.82, 8.88, 3.05, 0.15, 0.83, metal)
  }
  m.wall(0, -7.34, level, 19.5, soffit - level, 0, slab, '#fcfcff', 6.2, 1.15)
  m.wall(0, 0.15, 4.11, 19.6, 0.74, 0, slab, '#fffdfb', 5.3, 0.25)
  // Recess the lintel behind its marble facing at z = .15.
  m.box(0, 4.48, detailed ? -0.365 : -0.35, 19.46, 0.74, 1, stone)
  m.box(0, 4.839, 0, 20, 0.151, 18, stone)
  for (const u of [-7.3, -2.45, 2.45, 7.3]) {
    m.box(u, 4.49, 0.171, 1.07, 0.184, 0.036, '#51483d')
    for (let k = -9; k <= 9; k++) m.box(u + k * 0.055, 4.49, 0.197, 0.021, 0.181, 0.045, '#cca993')
  }
  const ceilingSheet = ceiling(m)
  if (detailed) lobbySheen(plane.material, ceilingSheet)
  for (const x of [-3.46, 3.46]) m.box(x, 4.65, -3.94, 0.37, 0.22, 5.75, '#f4e9d4')
  for (const z of [-6.8, -1.12]) m.box(0, 4.65, z, 7.3, 0.22, 0.33, '#f4e9d4')
  if (m.soft) lobbyJoinery(m)
  else plaque(m, 0, 3.02, -7.26, 6.93, 2.16, 0.15, detailed ? '#942b23' : '#813a33')
  m.boxBatch = batch
  const face = m.soft ? -6.853 : -7.156
  m.sign(0, 3.27, face, '天津外国语大学', 5.62, 1.17, 0, '', '#f9d69b')
  m.sign(0, 2.56, face, '滨 海 校 区', 2.52, 0.47, 0, '', '#f8dcae')
}
