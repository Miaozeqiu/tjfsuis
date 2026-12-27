import * as T from 'three'
import { entranceFinish, glazing, Joinery } from './entrance'
import type { WindowMirror } from './windowMirror'

// B05 looks into the north portico. The dark space behind the closed
// doors is bounded independently of the navigation footprint.
export function libraryEntrance(scene: T.Scene, maps: Record<string, T.Texture>, mirror: WindowMirror) {
  const stone = new Joinery(),
    frame = new Joinery(),
    lights = new Joinery()
  const trim = '#efe5d1',
    metal = '#b7c2be',
    gasket = '#1d343b',
    granite = '#a09e96'
  const floor = 1.11,
    head = 3.54,
    top = 4.53,
    width = 8.26,
    z = -65.64
  const pos: number[] = [],
    uv: number[] = [],
    room: number[] = [],
    indices: number[] = []
  const pitch = width / 8
  for (let i = 0; i < 8; i++) {
    const l = (i - 4) * pitch,
      r = l + pitch,
      mid = (l + r) / 2
    for (const [b, t] of [
      [floor, head],
      [head, top],
    ]) {
      const a = pos.length / 3
      pos.push(r, b, z, l, b, z, l, t, z, r, t, z)
      uv.push(0, 0, 1, 0, 1, 1, 0, 1)
      for (let j = 0; j < 4; j++) room.push(pitch, t - b, 0, 0)
      indices.push(a, a + 1, a + 2, a, a + 2, a + 3)
    }
    // Pairs of leaves, kick plates, brass pulls and laminated safety strips.
    for (const side of [-1, 1]) {
      const x = mid + side * (pitch / 2 - 0.024)
      frame.box(x, 2.32, z, 0.042, head - floor, 0.087, metal)
      frame.box(x - side * 0.026, 2.32, z, 0.013, head - floor, 0.035, gasket)
    }
    frame.box(mid, 1.19, z, pitch - 0.018, 0.158, 0.1, '#637477')
    frame.box(mid, 2.23, z, pitch - 0.016, 0.068, 0.093, metal)
    frame.box(mid, 2.35, z - 0.006, pitch - 0.096, 0.064, 0.015, '#6eb4bd')
    const pull = mid + (i % 2 === 0 ? 1 : -1) * 0.361
    for (const y of [1.91, 2.58]) frame.box(pull, y, z - 0.11, 0.04, 0.043, 0.163, '#6a5647')
    frame.add(new T.CylinderGeometry(0.024, 0.024, 0.796, 12), pull, 2.245, z - 0.19, '#d9b06c')
  }
  glazing(scene, maps, mirror, { pos, uv, room, indices }, true)
  for (let i = -4; i <= 4; i++) frame.box(i * pitch, (top + head) / 2, z, 0.056, top - head, 0.125, metal)
  for (const y of [head, top]) frame.box(0, y, z, width, 0.109, 0.132, metal)
  stone.box(0, 5.41, -65.87, 22.35, 1.66, 0.3, '#c7bfb3')
  stone.box(0, 4.56, -65.8, 8.87, 0.175, 0.98, trim)
  frame.box(0, 4.385, -65.85, 8.35, 0.22, 0.36, '#48808a')
  for (const s of [-1, 1]) {
    stone.box(s * 7.664, 2.29, -65.87, 7.042, 4.58, 0.26, '#8c8881')
    for (let j = 0; j < 6; j++) {
      const y = 1.39 + j * 0.567
      for (let i = 0; i < 5; i++)
        stone.box(
          s * (5.24 + i * 1.317),
          y,
          -66.034,
          1.309,
          0.555,
          0.09,
          (i + j) % 4 === 0 ? '#cbc1b2' : '#c4bbad',
        )
    }
    frame.box(s * 4.14, 2.81, z, 0.095, 3.44, 0.121, metal)
    stone.box(s * 4.335, 2.82, -65.87, 0.38, 3.43, 0.87, '#77abb3')
    frame.box(s * 4.335, 3.74, -66.326, 0.34, 0.735, 0.054, '#227580')
    stone.box(s * 4.32, 2.82, -63.15, 0.34, 3.52, 4.89, '#857e71')
    // Paired light stone shafts supporting the middle arch upstairs.
    stone.add(new T.CylinderGeometry(0.221, 0.237, 6.08, 28), s * 1.94, 10.74, -66.238, trim)
    for (const x of [9.67, 11.1]) {
      const shaft = [
        [0.556, 1.24],
        [0.58, 1.36],
        [0.51, 1.43],
        [0.444, 1.49],
        [0.414, 4.91],
        [0.47, 4.97],
        [0.49, 5.05],
        [0.464, 5.11],
        [0.61, 5.26],
        [0.64, 5.35],
      ]
      stone.add(
        new T.LatheGeometry(
          shaft.map(([r, y]) => new T.Vector2(r, y)),
          40,
        ),
        s * x,
        0,
        -70.89,
        trim,
      )
      stone.box(s * x, 0.642, -70.89, 1.164, 1.29, 1.164, '#9f9c92')
      stone.box(s * x, 5.389, -70.89, 1.307, 0.23, 1.307, trim)
    }
    for (const y of [1.28, 3.29]) stone.box(s * 7.82, y, -66.092, 6.73, 0.048, 0.104, '#b9af9f')
  }
  // A shallow second plane gives parallax through the vestibule. No
  // extrapolation of reading rooms beyond the photographed threshold.
  stone.box(0, 1.047, -63.45, 8.46, 0.125, 5.1, granite)
  stone.box(0, 4.48, -63.22, 8.36, 0.127, 4.86, '#f5efde')
  stone.box(0, 2.79, -60.84, 8.58, 3.5, 0.15, '#324347')
  for (let i = -4; i <= 4; i++) frame.box(i * pitch, 2.7, -61.15, 0.092, 3.3, 0.146, '#788786')
  for (const y of [1.24, 2.28, 3.43]) frame.box(0, y, -61.16, width, 0.074, 0.136, '#839294')
  stone.box(0, 5.466, -68.9, 23.92, 0.084, 5.79, trim)
  for (const depth of [-62.2, -64.71, -67.27, -69.98]) {
    const inside = depth > -66,
      y = inside ? 4.38 : 5.405
    for (let k = -3; k <= 3; k++) {
      const a = k * (inside ? 1.12 : 2.68)
      frame.add(new T.CylinderGeometry(0.125, 0.125, 0.038, 16), a, y, depth, gasket)
      lights.add(new T.CylinderGeometry(0.104, 0.104, 0.03, 16), a, y - 0.012, depth, '#ffefd7')
    }
  }
  // Seven risers. Separate nosings cast shadows across the vertical faces.
  for (let i = 0; i < 7; i++) {
    const y = ((i + 1) * floor) / 7,
      start = -72.8 + 0.45 * i,
      end = i === 6 ? -65.99 : start + 0.451,
      depth = end - start
    stone.box(0, y / 2 - 0.025, start + depth / 2, 22.8, y - 0.05, depth, '#827f79')
    for (let k = 0; k < 16; k++) {
      const x = (k - 7.5) * 1.425
      stone.box(
        x,
        y - 0.026,
        start + depth / 2 - 0.01,
        1.418,
        0.052,
        depth + 0.02,
        (k + i) % 3 ? granite : '#aba79e',
      )
      if (i < 6) frame.box(x, y + 0.001, start + 0.052, 1.39, 0.003, 0.023, '#66655d')
    }
  }
  // Turned balusters beneath the individual metal letters, including returns.
  const profile = [
    [0.094, 0],
    [0.095, 0.09],
    [0.064, 0.14],
    [0.091, 0.24],
    [0.052, 0.39],
    [0.049, 0.51],
    [0.087, 0.57],
    [0.092, 0.635],
  ]
  for (const side of [0, 1, -1]) {
    const length = side === 0 ? 23.8 : 5.69,
      groups = side === 0 ? 8 : 2
    const rail = (y: number, w: number, h: number, col: string) => {
      stone.box(side * 11.9, y, side ? -68.86 : -71.705, side ? w : length, h, side ? length : w, col)
    }
    rail(6.719, 0.242, 0.161, '#c3b9a7')
    rail(7.47, 0.287, 0.125, trim)
    for (let j = 0; j <= groups * 7; j++) {
      const u = length * (j / (groups * 7) - 0.5)
      const x = side * 11.9 + (side ? 0 : u),
        b = side ? u - 68.86 : -71.705
      if (j % 7 === 0) {
        if (side && j === 0) continue
        stone.box(x, 7.075, b, 0.286, 0.804, 0.286, '#dbd0bb')
        stone.box(x, 7.517, b, 0.36, 0.106, 0.36, trim)
      } else
        stone.add(
          new T.LatheGeometry(
            profile.map(([r, y]) => new T.Vector2(r, y)),
            10,
          ),
          x,
          6.792,
          b,
          trim,
        )
    }
  }
  entranceFinish(scene, maps, 'library', stone, frame, lights)
}
