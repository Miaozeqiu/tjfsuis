import * as T from 'three'

// Wrapped engraving mask in the pistol's bind space. Horizontal is the
// long axis of the slide. The large wave motif also runs across the flats
// that move with the barrel, so it separates during a magazine change.
export function enamel() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 384
  const c = canvas.getContext('2d')!
  c.scale(2, 2)
  const blue = '#102333'
  const pale = '#e4c483'
  const sea = '#196573'
  const ink = (path: string, fill: string) => {
    c.fillStyle = fill
    c.fill(new Path2D(path))
  }
  const line = (path: string, color: string, size = 1) => {
    c.strokeStyle = color
    c.lineWidth = size
    c.stroke(new Path2D(path))
  }
  // A dark enamel channel, narrow uncut gold rails and an inset bow wave.
  ink('M54 88 H535 L583 102 H787 L798 148 H60Z', blue)
  ink('M54 88 H163 L121 148 H54Z', sea)
  line('M54 91 H533 L581 105 H785 M60 145 H796', pale, 1.1)
  for (let i = 0; i < 4; i++) line('M' + (119 + i * 10) + ' 91l-31 53', pale, 2)
  for (let i = 0; i <= 14; i++) {
    const y = 132 + i * 1.72
    line(
      'M146 ' +
        y +
        'Q232 ' +
        (y - 30 - i * 0.7) +
        ' 324 ' +
        (y - 14) +
        ' T510 ' +
        (y - 15 - i * 1.1) +
        ' T723 ' +
        (y - 9) +
        ' L774 ' +
        y,
      i % 4 ? '#267887' : pale,
      i % 4 ? 0.84 : 1.08,
    )
  }
  for (let i = 0; i < 7; i++) {
    line(
      'M' + (53 + i * 6) + ' 74Q245 ' + (-8 + i * 3) + ' 360 ' + (21 + i * 4) + 'T698 ' + (37 + i * 6),
      blue,
      1.26,
    )
  }
  ink(
    'M260 128Q327 55 418 80C375 52 329 51 306 78C342 18 417 18 486 46Q455 27 442 15Q546 16 626 84Q594 68 561 68Q600 75 636 108C535 89 450 135 388 130Q339 113 260 128Z',
    blue,
  )
  ink(
    'M290 117Q366 81 422 98C361 63 375 47 432 47Q402 41 371 48Q424 15 504 61Q467 33 466 29Q526 39 558 76Q539 70 516 70Q553 85 575 105Q531 92 438 117L389 125Z',
    sea,
  )
  ink(
    'M355 110Q433 93 499 108C440 109 393 84 418 61Q396 64 399 72Q404 42 463 61Q504 77 529 106Q493 85 462 80Q496 95 499 106Q461 97 415 122Z',
    pale,
  )
  for (let i = 0; i < 23; i++) {
    const x = 236 + i * 18.6,
      y = 50 + 32 * Math.cos(i * 0.243) + Math.sin(i * 2.3) * 12
    c.fillStyle = i % 3 ? blue : pale
    c.beginPath()
    c.arc(x, y, 1 + (i % 4) * 0.57, 0, 2 * Math.PI)
    c.fill()
  }
  for (let i = 0; i < 8; i++) {
    const x = 544 + 14 * i
    line('M' + x + ' 71q4 -9 12 -6q3 -8 12 -8', blue, 1.95)
  }
  c.fillStyle = pale
  c.font = 'bold 13px Arial'
  c.fillText('B I N H A I    /    0 2', 157, 112)
  c.font = 'bold 10px Arial'
  c.fillText('D E S E R T    E A G L E', 515, 124)
  c.font = 'bold 6px Arial'
  c.fillText('T I A N W A I   •   M A R I N E   S E R I E S', 515, 136)
  c.save()
  c.translate(717.5, 54.3)
  for (let j = 0; j < 8; j++) {
    c.rotate(Math.PI / 4)
    ink('M0 0L-4 -4L0 ' + (j % 2 ? -30 : -16) + 'L4 -4Z', blue)
    ink('M0 0V' + (j % 2 ? -24 : -13) + 'L3 -4Z', sea)
  }
  for (const r of [21, 25]) {
    c.beginPath()
    c.arc(0, 0, r, 0, 2 * Math.PI)
    c.strokeStyle = blue
    c.lineWidth = r === 21 ? 1.5 : 0.6
    c.stroke()
  }
  c.restore()
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  map.anisotropy = 4
  map.colorSpace = T.SRGBColorSpace
  return map
}
