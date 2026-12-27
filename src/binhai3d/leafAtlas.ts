import * as T from 'three'

// One cutout sheet for the whole grove. The bottom half wraps around a
// bough. The two sprays above it break its outline, even against the sky.
export function leafAtlas() {
  const canvas = document.createElement('canvas')
  const size = (canvas.width = canvas.height = 1024)
  const half = size / 2
  const c = canvas.getContext('2d')!
  let seed = 151
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  // A nearly transparent neutral underpaint keeps filtered edges from
  // darkening when the browser generates mipmaps.
  c.fillStyle = '#c9d3bc06'
  c.fillRect(0, 0, size, size)
  // Keep individual leaves visible up close. Large tonal changes belong
  // to the crown normals, including when the leaves shrink to a few pixels.
  const tones = ['#a0b2a0', '#b3c1aa', '#c3ceb6', '#cfd8c3', '#dee4d0', '#edf0dd', '#fcfdec']
  function leaf(x: number, y: number, direction: number, r: number, light: number) {
    const tone = Math.max(0, Math.min(tones.length - 1, Math.floor(light)))
    c.save()
    c.translate(x, y)
    c.rotate(direction)
    c.beginPath()
    c.moveTo(0, r * 0.44)
    c.bezierCurveTo(-r * 0.77, r * 0.1, -r * 0.48, -r * 0.64, 0, -r)
    c.bezierCurveTo(r * 0.56, -r * 0.46, r * 0.62, r * 0.06, 0, r * 0.44)
    c.fillStyle = tones[tone]
    c.fill()
    c.restore()
  }
  c.save()
  c.beginPath()
  c.rect(0, half, size, half)
  c.clip()
  for (let i = 0; i < 1100; i++) {
    const x = rand() * size
    const y = half + rand() * half
    const a = (rand() - 0.5) * 4.5
    const r = 9 + rand() * 11
    const value = 0.6 + 4.8 * rand()
    const paint = (u: number) => {
      leaf(u, y, a, r, value + 1)
      leaf(u + 0.64 * r, y + 0.32 * r, a + 0.77, r * 0.93, value - 0.3)
      leaf(u - 0.48 * r, y + 0.57 * r, a - 0.71, r * 0.87, value + 0.31)
    }
    paint(x)
    if (x < 60 || x > size - 60) paint(x + (x < 60 ? size : -size))
  }
  // The hedge lining samples the opaque middle of this leaf. It can
  // share the cutout material and the same depth pass as the outer twigs.
  leaf(half, half * 1.5, 0, 17, 3)
  c.restore()

  // Each sprig grows in pairs along a twig. Keep a clear margin around the
  // tips, and vary their angles so consecutive patches do not form a grid.
  for (let variant = 0; variant < 2; variant++) {
    const center = half * (variant + 0.5)
    for (let j = 0; j < 9; j++) {
      const a = (j - 4) * 0.293 + (rand() - 0.5) * 0.19
      const reach = (0.72 + rand() * 0.28) * (384 - Math.abs(a) * 133)
      const drift = (variant ? 1 : -1) * (0.08 + rand() * 0.23)
      const base = center + 44 * Math.sin(a)
      const value = 1.1 + 2.8 * rand()
      const length = Math.ceil(reach / 37)
      c.beginPath()
      c.moveTo(base, 431)
      c.quadraticCurveTo(
        base + Math.sin(a - drift) * reach * 0.36,
        431 - Math.cos(a) * reach * 0.57,
        base + Math.sin(a + drift * 0.5) * reach * 0.69,
        431 - Math.cos(a + drift * 0.5) * reach,
      )
      c.strokeStyle = tones[1]
      c.lineWidth = 3.4
      c.stroke()
      for (let i = 0; i <= length; i++) {
        const t = i / length
        const angle = a + (t - 0.5) * drift
        const x = base + Math.sin(angle) * reach * t * 0.69
        const y = 431 - Math.cos(angle) * reach * t
        for (const sign of [-1, 1]) {
          const r = (22 + rand() * 14) * (1.13 - t * 0.29)
          const b = angle + sign * (0.49 + rand() * 0.7)
          leaf(x + r * 0.37 * Math.sin(b), y - r * 0.37 * Math.cos(b), b, r, value + t * 2.5 + rand() - 1)
        }
      }
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = T.RepeatWrapping
  map.anisotropy = 2
  return map
}
