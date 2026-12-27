import { type Model, pattern, type XYZ } from './model'

// Outside the playable campus. Keep whole elevations on one atlas so
// distant windows don't incur the cost of individual glass reflections.
export function facade(m: Model, type: number) {
  if (m.soft) return m.tile('quarter-' + type, () => distantWindows(type))
  return m.tile('quarter-' + type, () =>
    pattern(384, 256, (c) => {
      const brick = type === 0,
        modern = type === 2
      const fill = (ink: string, x: number, y: number, w: number, h: number) => {
        c.fillStyle = ink
        c.fillRect(x, y, w, h)
      }
      fill(brick ? '#bc8774' : modern ? '#dad7cb' : '#d5b99a', 0, 0, 384, 256)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) {
          const x = i * 96,
            y = (j * 256) / 3,
            wide = modern ? 78 : i % 3 ? 56 : 43
          const u = x + (96 - wide) / 2,
            v = y + (modern ? 5 : 13)
          const h = modern ? 65 : 45
          if (brick) for (let k = 0; k < 12; k++) fill('#592e2b1f', x, y + 7 * k, 96, 1)
          fill('#432e2826', u - 3, v + 5, wide + 10, h)
          fill('#ecddc7', u - 3, v - 3, wide + 6, h + 6)
          fill('#584e4a', u, v, wide, h)
          const g = c.createLinearGradient(0, v, 0, v + h)
          g.addColorStop(0, modern ? '#90aab7' : '#90a0aa')
          g.addColorStop(0.45, '#747d86')
          g.addColorStop(0.48, '#57646d')
          g.addColorStop(1, '#454e5a')
          c.fillStyle = g
          c.fillRect(u + 2, v + 2, wide - 4, h - 4)
          if (!modern && (i + 2 * j) % 4 === 0) fill('#e1c5a4b0', u + 3, v + 3, wide * 0.37, h - 6)
          for (const k of [1, 2]) fill('#e7ded2', u + (wide * k) / 3 - 1, v, 2, h)
          fill('#efdfcb', u, v + h * 0.32, wide, 2)
          fill('#6a4e412f', x, y + 82, 96, 2.6)
          if (!modern && i === j) {
            fill('#98856c', x + 61, y + 65, 29, 17)
            fill('#e4ded0', x + 60, y + 63, 28, 16)
            for (let k = 0; k < 5; k++) fill('#928d7b', x + 63, y + 66 + k * 2, 14, 1)
          }
        }
    }),
  )
}

// Distance is expressed by larger shapes and a quieter palette. Thin
// mullions on these buildings would alias in a typical street view.
function distantWindows(type: number) {
  return pattern(384, 288, (c) => {
    const glass = type === 2
    c.fillStyle = ['#ae8880', '#c7b8a6', '#c2c5c3'][type]
    c.fillRect(0, 0, 384, 288)
    const cols = glass ? 2 : 3
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < 3; j++) {
        const width = 384 / cols,
          y = 96 * j
        const inset = glass ? 16 : 35
        const x = i * width + inset
        const w = width - 2 * inset
        const h = glass ? 62 : 53
        c.fillStyle = '#4738434a'
        c.fillRect(x - 4, y + 18, w + 12, h + 12)
        c.fillStyle = glass ? '#becccd' : '#cfc2b5'
        c.fillRect(x - 4, y + 13, w + 8, h + 7)
        c.fillRect(x - 9, y + 16 + h, w + 18, 7)
        const tint = c.createLinearGradient(0, y + 16, 0, y + 16 + h)
        tint.addColorStop(0, glass ? '#7d94a1' : '#756e78')
        tint.addColorStop(0.32, glass ? '#9aacb8' : '#858598')
        tint.addColorStop(1, glass ? '#849aaa' : '#767b8b')
        c.fillStyle = tint
        c.fillRect(x, y + 16, w, h)
        c.fillStyle = glass ? '#c1c7c8' : '#c3b7ab'
        c.fillRect(x + w / 2 - 2, y + 16, 4, h)
        if (!glass) c.fillRect(x, y + 32, w, 4)
      }
  })
}

// The south skyline sits hundreds of metres behind the main gate. Share
// the same three wall maps, one instance batch for the returns and a
// four-face roof instead of modelling individual dormers and window frames.
export function backgroundBlock(
  m: Model,
  x: number,
  z: number,
  w: number,
  d: number,
  n: number,
  k: number,
  sloped: boolean,
  maps: string[],
) {
  const high = n >= 10
  const seed = Math.abs(Math.floor(x * 1.71 + z * 0.81))
  const type = seed % 5
  const roof = ['#b96e56', '#c97e60', '#718891', '#af6960', '#ba6251'][type]
  const trim = high ? '#d1cabb' : '#e3c6aa'
  const prior = m.boxBatch
  m.boxBatch = 'district-trim'
  function cap(cx: number, cz: number, y: number, width: number, depth: number, rise: number, color: string) {
    const u = Math.max(width, depth) / 2 + 0.84,
      v = Math.min(width, depth) / 2 + 0.84
    const ridge = u - v * 0.78
    const alongX = width >= depth
    const point = (a: number, b: number, h = 0): XYZ =>
      alongX ? [cx + a, y + h, cz + b] : [cx - b, y + h, cz + a]
    const a = point(-ridge, 0, rise),
      b = point(ridge, 0, rise)
    for (const s of [-1, 1]) {
      const edge: XYZ = s === 1 ? b : a
      m.quad('solid', [point(-u, s * v), point(u, s * v), b, a], color)
      m.quad('solid', [point(u * s, -v), point(u * s, v), edge, edge], color)
    }
    m.box(cx, y + rise, cz, ridge * 2 + 0.73, 0.68, 0.84, color, alongX ? 0 : Math.PI / 2)
  }
  function tier(cx: number, y: number, width: number, depth: number, h: number, style: number) {
    const pitch = high ? 25 : 18
    const rows = high ? Math.max(1, Math.round(h / 16)) : Math.max(1, Math.round(h / 10))
    m.walls(cx, z, width, depth, y, h, maps[style], high ? '#f4f6fa' : '#fffaf1', pitch, rows)
    m.box(cx, y + h - 0.37, z, width + 1.41, 0.96, depth + 1.44, trim)
    const stile = width > 15 ? 1.38 : 0.91
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        m.box(
          cx + s * (width / 2 - stile * 0.3),
          y + h / 2,
          z + t * (depth / 2 - stile * 0.3),
          stile,
          h,
          stile,
          trim,
        )
    return y + h
  }
  if (high) {
    // Vary the massing within each lot. Leave a few rooflines low
    // between the two rows instead of filling the horizon end to end.
    const floors = n * (type === 0 ? 0.49 : type === 4 ? 0.82 : 1)
    const width = w * (type === 1 ? 0.94 : 0.78)
    const h = floors * 3.18
    const wall = type === 1 || type === 4 ? 1 : 2
    const main = tier(x, -0.09, width, d, h, wall)
    const side = seed % 2 ? 1 : -1
    const cx = x + side * width * 0.18
    if (type === 0) cap(x, z, main, width, d, 5.84, '#849193')
    else if (type === 3) m.box(x, main + 1.7, z, width * 0.72, 3.67, d * 0.74, '#87969a')
    else {
      const tower = tier(cx, main, width * 0.49, d * 0.77, 6.8 + type * 1.64, 2)
      if (type === 2 || type === 4) cap(cx, z, tower, width * 0.49, d * 0.77, 5.86, '#6c8996')
      else m.box(cx, tower + 1.18, z, width * 0.36, 2.48, d * 0.52, '#8d9390')
    }
    if (type === 1 || type === 3) {
      const u = x - side * width * 0.43
      tier(u, 0, width * 0.41, d * 1.1, h * 0.73, type === 1 ? 2 : 1)
    }
    for (const j of [1, 2]) m.box(x, (h * j) / 3, z, width + 1.34, 1.18, d + 1.21, trim)
  } else {
    const h = tier(x, -0.09, w, d, n * 3.29 + 0.45 + (sloped ? 1.7 * (type - 2) : 0), k)
    if (sloped) {
      cap(x, z, h, w, d, Math.min(4.69, d * 0.24), roof)
      if (w > d)
        for (const s of type === 0 ? [0] : [-1, 1]) {
          const a = x + w * s * 0.28
          const height = tier(a, 0, 8.66, d + 2.76, h + 1.51, 1)
          cap(a, z, height, 9.28, d + 3, 2.58, roof)
        }
    } else m.box(x, h + 0.12, z, w - 1.87, 0.59, d - 1.74, '#b08f7d')
  }
  m.boxBatch = prior
}
