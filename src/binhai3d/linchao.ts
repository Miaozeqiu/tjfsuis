import { type Model, type XYZ, pi } from './model'

// G10–13. The summit pavilion has a single roof. The much taller, red
// two-storey lookout is at the WATER edge of the island, by a narrow jetty.
const upper = [-511, -146] as const
export const summit = (x: number, z: number) => Math.hypot(x - upper[0], z - upper[1])
export function ridgeHeight(x: number, z: number) {
  const summit = (a: number, b: number, w: number, d: number, h: number) => {
    const u = (x - a) / w,
      v = (z - b - 0.15 * (x - a)) / d
    return Math.max(0, 1 - u * u - v * v) ** 2 * h
  }
  const high = summit(...upper, 161, 116, 48.3)
  const low = summit(-640, -122, 128, 84, 25.1)
  return Math.hypot(high, low)
}

function lookout(m: Model, x: number, z: number, y: number, levels: number) {
  const lake = levels === 2,
    red = lake ? '#943728' : '#594142',
    stone = '#dbb890'
  const eave = lake ? 10.7 : 7.63
  const span = lake ? 5.6 : 5.89
  const count = 6
  m.pole(x, y - 0.63, z, eave * 0.91, 1.36, lake ? '#98472f' : '#a09884')
  for (let i = 0; i < levels; i++) {
    const base = y + i * span,
      top = base + span
    const radius = eave * (i ? 0.89 : 1)
    const tint = lake ? '#a93626' : '#433940'
    m.pole(x, base + 0.18, z, eave * 0.83, 0.36, stone)
    function pt(k: number, r: number, b: number): XYZ {
      return [x + Math.cos((k * pi) / 3) * r, b, z + Math.sin((k * pi) / 3) * r]
    }
    for (let k = 0; k < count; k++) {
      const [a, , b] = pt(k, radius * 0.62, 0)
      m.pole(a, base + span / 2, b, 0.34, span, red)
      m.pole(a, base + 0.49, b, 0.49, 0.79, stone)
      m.pole(a, top - 0.52, b, 0.68, 0.73, tint)
      const [u, , v] = pt(k + 0.5, radius * 0.537, 0)
      const yaw = pi / 2 - ((k + 0.5) * pi) / 3
      m.box(u, top - 0.12, v, radius * 0.79, 0.62, 0.59, red, yaw)
      if (lake) {
        m.box(u, base + 1.45, v, radius * 0.62, 0.17, 0.18, red, yaw)
        for (let j = -2; j <= 2; j++) {
          m.pole(u + 0.92 * j * Math.cos(yaw), base + 0.9, v - 0.92 * j * Math.sin(yaw), 0.084, 1.12, red)
        }
      }
      // Concave tile planes; turn each ridge up at the six corners.
      const r = (t: number, f: number): XYZ => {
        const edge = Math.abs(f - 0.5) * 2
        const h = i === levels - 1 ? 3.68 : 1.18
        const lift = top + h * t * t + edge ** 4 * (1 - t) * 0.91
        const ratio = 1 - t * (i === levels - 1 ? 0.98 : 0.47)
        const a = pt(k, radius * ratio, lift),
          b = pt(k + 1, radius * ratio, lift)
        return [a[0] * (1 - f) + b[0] * f, lift, a[2] * (1 - f) + b[2] * f]
      }
      for (let l = 0; l < 4; l++)
        for (let j = 0; j < 6; j++) {
          const t = l / 4,
            p = (l + 1) / 4,
            f = j / 6,
            g = (j + 1) / 6
          m.quad(
            'solid',
            [r(t, f), r(t, g), r(p, g), r(p, f)],
            j === 0 || j === 5 ? (lake ? '#bc5137' : '#574747') : tint,
          )
          if (!l) {
            const a = r(0, f),
              b = r(0, g)
            m.quad('solid', [a, b, [b[0], b[1] - 0.26, b[2]], [a[0], a[1] - 0.26, a[2]]], '#572b24')
          }
        }
    }
  }
  m.pole(x, y + levels * span + 4.18, z, 0.22, 2.61, red)
  m.oval(x, y + levels * span + 4.35, z, 0.59, 0.76, 0.59, lake ? '#d2a052' : '#614440', false, 0)
}

// G11, G10. The southern bridge has three masonry arches. The northern
// bridge is an estimate from the gate photograph and shore outlines.
function bridge(m: Model, x: number, z: number, d: number, rise: number) {
  const cream = '#f6efdd',
    ash = '#b8aea0'
  const half = d / 2
  const deck = (t: number) => 1.42 + rise * Math.cos((t * pi) / d)
  function ring(a: number, b: number, height: number) {
    for (let j = 0; j < 16; j++) {
      const u = a + ((b - a) * j) / 16,
        v = a + ((b - a) * (j + 1)) / 16
      const bottom = (t: number) =>
        height * Math.sqrt(Math.max(0, 1 - ((t - (a + b) / 2) / ((b - a) / 2)) ** 2)) - 0.14
      const lower = (s: number, t: number): XYZ => [x + 3.3 * s, bottom(t), z + t]
      for (const s of [-1, 1]) {
        m.quad(
          'solid',
          [lower(s, u), lower(s, v), [x + 3.3 * s, deck(v), z + v], [x + 3.3 * s, deck(u), z + u]],
          cream,
        )
      }
      m.quad('solid', [lower(1, u), lower(1, v), lower(-1, v), lower(-1, u)], ash)
    }
  }
  if (rise > 3) {
    ring(-10.9, 10.9, 4.88)
    for (const s of [-1, 1]) {
      ring(s * 11.9, s * (half - 0.2), 2.46)
      m.box(x, 2.62, z + s * 11.42, 6.6, 5.48, 1.12, ash)
    }
  }
  const n = Math.ceil(d / 2.63)
  for (let i = 0; i < n; i++) {
    const a = -half + (i * d) / n,
      b = a + d / n,
      t = (a + b) / 2
    const slope = -Math.atan((deck(b) - deck(a)) / (b - a))
    m.box(x, deck(t) - 0.22, z + t, 6.68, 0.52, d / n / Math.cos(slope) + 0.072, ash, 0, 0, slope)
    for (const s of [-1, 1]) {
      m.box(
        x + s * 3.14,
        deck(t) + 0.66,
        z + t,
        0.32,
        0.96,
        d / n / Math.cos(slope) + 0.05,
        cream,
        0,
        0,
        slope,
      )
      m.box(x + s * 3.14, deck(a) + 0.71, z + a, 0.46, 1.47, 0.44, cream)
    }
    if (rise <= 3 && i % 4 === 2) m.box(x, deck(t) / 2 - 0.25, z + t, 5.9, deck(t), 1.53, ash)
  }
}
export function lakeScenery(m: Model) {
  const base = ridgeHeight(...upper)
  m.pole(upper[0], base + 0.56, upper[1], 8.6, 2.91, '#b2916b')
  lookout(m, ...upper, base + 2.41, 1)
  lookout(m, -828, -108, 1.15, 2)
  for (let k = 0; k < 15; k++) {
    const x = -819 + k * 3.28
    m.box(x, 1.07, -108, 3.29, 0.36, 3.79, '#9c654b')
    for (const s of [-1, 1]) {
      m.box(x, 1.97, -108 + 1.72 * s, 3.29, 0.17, 0.21, '#8a4533')
      m.pole(x, 0.96, -108 + 1.72 * s, 0.17, 2.31, '#874530')
    }
  }
  bridge(m, -391, 13, 48, 5.23)
  bridge(m, -671, -297, 125, 2.37)
}
