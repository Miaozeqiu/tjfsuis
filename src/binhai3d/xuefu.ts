import { xuefu } from '../campus/perimeter'
import { type Model, pi } from './model'
import { displayCar } from './saloon'
import type { Planting } from './scenery'

const { service, near, far, crossing: cx, middle: cz } = xuefu

// Trees, sockets and refuge are scenery outside the movement raster.
// Keep the crossing offset to the east, both on the atlas and in 3D.
export function medianPlan(c: CanvasRenderingContext2D) {
  c.save()
  c.fillStyle = '#789949'
  c.fillRect(-256, near + 9, 508, far - near - 18)
  c.fillStyle = '#dfc6a1'
  c.fillRect(cx - 2, near + 7, 4, far - near - 14)
  for (const [r, col] of [
    [7.2, '#dfc6a1'],
    [4.32, '#426633'],
  ] as const) {
    c.beginPath()
    c.arc(cx, cz, r, 0, pi * 2)
    c.fillStyle = col
    c.fill()
  }
  c.restore()
}

export function boulevard(m: Model, trees: Planting) {
  const hedge = m.grove?.hedge ?? m.finishMaps?.hedge
  function light(x: number, z: number, s: number) {
    if (m.soft) return m.streetlight('boulevard', x, z, (-s * pi) / 2)
    const stone = '#ddd6bf'
    m.pole(x, 5, z, 0.12, 10, stone)
    m.pole(x, 0.56, z, 0.22, 1.11, '#837f75')
    for (const k of [-1, 1]) {
      const length = k === 1 ? 2.67 : 1.68
      m.pole(x, 9.38, z + k * s * length * 0.5, 0.079, length * 1.08, stone, 0, k * s * 1.17)
      m.box(x, 9.88, z + k * s * length, 0.39, 0.16, 0.89, stone)
      m.box(x, 9.78, z + k * s * length, 0.32, 0.08, 0.84, '#fff8e0')
    }
  }
  function row(x: number, z: number, scale: number, col: number) {
    const h = (5.4 + m.rand() * 1.32) * scale
    if (!m.grove && !m.finishMaps?.branches) m.pole(x, h * 0.29, z, 0.109 * scale, h * 0.58, '#6e5344')
    const red = ['#442e3b', '#802f50', '#b55c56']
    trees.crown(m, x, 0.611 * h, z, 0.342 * h, col, h, col === 2 ? red : undefined)
  }
  // Break the service-road planting where the two driveways pass.
  for (let x = -253; x < 248; x += 7.84) {
    if (Math.abs(x) < 12 || Math.abs(x - cx) < 6.4) continue
    if (hedge) hedge(x, 207.71, 7.76, 0.945, 1.92)
    else m.box(x, 0.49, 207.71, 7.76, 0.91, 1.92, '#506e3a')
    row(x, 207.78, m.finishMaps ? 1.28 + 0.22 * Math.sin(x) : 0.8, Math.floor(x / 8) % 2 ? 2 : 7)
  }
  for (let x = -239; x < 248; x += 39) {
    if (Math.abs(x) > 11 && Math.abs(x - cx) > 3.5) light(x, 207, 1)
    if (Math.abs(x - cx) > 4) light(x, 248.92, 1)
  }
  for (const s of [-1, 1]) {
    const z = cz + s * 9.46
    for (const [u, w] of [
      [-119, 272],
      [142, 218],
    ]) {
      if (hedge) hedge(u, z, w, 1, 1.27)
      else m.box(u, 0.51, z, w, 0.98, 1.27, '#4a723d')
    }
    const a = cx + s * 3.69,
      b = cz - s * 11.18
    m.pole(a, 3.16, b, 0.132, 6.31, '#8c8878')
    m.pole(a, 6.16, b - s * 3.16, 0.087, 6.62, '#938d7f', 0, pi / 2)
    m.box(a, 5.74, b - s * 5.42, 0.42, 0.94, 2.31, '#303844')
    for (const k of [-1, 0, 1])
      m.disk(a + s * 0.202, 5.72, b - s * (5.42 + 0.67 * k), 0.248, k === -1 ? '#be4937' : '#1b2830', pi / 2)
  }
  // Circular island on the crosswalk axis and diagonally planted strips
  // of red-leaf and yellow-green deciduous trees on both sides (A14).
  for (let j = 0; j < 32; j++) {
    const a = (j * pi) / 16
    m.shrub(cx + 3.85 * Math.cos(a), 0.66, cz + 3.85 * Math.sin(a), 0.86, 0.83, 0.86, '#34623e', true)
  }
  row(cx, cz, 0.86, 4)
  for (const s of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const x = cx + s * (20 + i * 22.8)
      if (x > 230) continue
      const color = [7, 2, 4, 1, 3][i % 5]
      for (let j = -2; j <= 2; j++) {
        const u = x - j * 2.14,
          v = cz + j * 3.31
        for (const side of [-1, 1]) row(u + side * 2.27, v, 0.73 + 0.2 * m.rand(), color)
        if (m.grove) m.grove.hedge(u + s * 7, v, 2.51, 0.77, 3.91, -0.55)
        else m.box(u + s * 7, 0.38, v, 2.51, 0.77, 3.91, '#598242', -0.55)
      }
    }
  // Static traffic outside the gates, with direction and tyre height
  // based on each individual lane. Do not register it as campus obstacles.
  function car(x: number, z: number, s: number, c: string) {
    trees.contact(x, z, 5.81, 2.87)
    displayCar(m, x, z, c, -s * pi / 2)
  }
  const colors = ['#e2e4e0', '#293943', '#c4bcae', '#e8e1cf', '#3d5261', '#e4ddce', '#82483d']
  for (const [i, x] of [-219, -149, -86, -79, -52, -28, 35, 42, 77, 126, 172].entries()) {
    car(x, service, 1, colors[i % colors.length])
  }
  for (const s of [-1, 1]) {
    const z = s === 1 ? near : far
    for (let i = 0; i < 4; i++) {
      const v = z + (i - 1.5) * 3.5
      for (let j = 0; j <= (s > 0 ? 1 : 3) - (i % 2); j++) {
        car(cx + s * (15 + 6.48 * j + m.rand() * 1.62), v, s, colors[(i * 4 + j) % 7])
      }
      car(cx - s * (60 + i * 38 + 13 * m.rand()), v, s, colors[i + 2])
    }
  }
}
