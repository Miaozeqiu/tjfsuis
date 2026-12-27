import type { FarmerAnimState, FarmerMoveDir } from '@shared/farmerMovement'
import { paint } from '../paint'

// Campus walker. Twelve tiny canvases cover the four directions and the two
// contact poses plus a passing pose. Both gaits keep the same foot anchors.
const frames = new Map<string, HTMLCanvasElement>()
export function studentSprite(dir: FarmerMoveDir, { frame }: FarmerAnimState) {
  const stride = [1, 7, 13, 18, 20, 22].includes(frame) ? 1 : [2, 8, 14, 19, 21, 23].includes(frame) ? -1 : 0
  const id = dir + stride
  const cached = frames.get(id)
  if (cached) return cached
  const { canvas, ctx, box, oval } = paint(16, 32)
  const side = dir === 'left' || dir === 'right', back = dir === 'up'
  const ink = '#252439', skin = '#ffcb91', scarf = '#dc513b', fabric = '#277e89'
  if (dir === 'left') {
    ctx.translate(16, 0)
    ctx.scale(-1, 1)
  }

  for (const s of [-1, 1]) {
    const x = side ? 6 + 3 * stride * s : s < 0 ? 4 : 9
    const lift = s * stride > 0 ? 2 : 0
    box(x, 22, 4, 9 - lift, ink)
    box(x + 1, 23, 2, 5 - lift, '#444367')
    box(x, 29 - lift, 5, 3, ink)
    box(x + 1, 29 - lift, 3, 1, '#efc384')
  }
  box(3, 14, 10, 11, ink)
  box(4, 15, 8, 8, fabric)
  box(4, 16, 3, 6, '#57b2ab')
  box(7, 16, 2, 7, '#fff1d3')
  box(3, 14, 10, 2, scarf)
  if (side || back) {
    const x = side ? 1 : 4
    box(x, 16, 8, 8, ink)
    box(x + 1, 17, 6, 6, '#ce6a32')
    box(x + 1, 17, 6, 2, '#ffb752')
    box(x + 3, 18, 2, 2, '#fff1d3')
  }
  for (const s of side ? [1] : [-1, 1]) {
    const x = side ? 7 - 3 * stride : s < 0 ? 1 : 11
    const y = 16 + s * stride
    box(x, y, 4, 7, ink)
    box(x + 1, y, 2, 4, '#429899')
    box(x + 1, y + 4, 2, 2, skin)
  }
  oval(7.5, 8, 7, 6, ink)
  oval(7, 8, 6, 5, '#4a3141')
  if (!back) {
    const x = side ? 10 : 8
    oval(x, 10, side ? 4 : 5, 4, ink)
    oval(x, 10, side ? 3 : 4, 3, skin)
    box(x - 3, 8, 3, 1, '#583441')
    box(x + 2, 9, 1, 3, ink)
    if (!side) box(x - 3, 9, 1, 3, ink)
    box(x + 2, 12, 2, 1, '#ee9777')
    box(x - 1, 13, 2, 1, '#ac5a51')
  }
  // Navy cap with a two-colour woven band and a short ivory brim.
  oval(7, 5, 6, 4, ink)
  oval(7, 5, 5, 3, '#2f5371')
  box(4, 3, 4, 1, '#5383a2')
  box(2, 6, 11, 1, scarf)
  box(side ? 7 : 2, 7, side ? 9 : 12, 1, back ? ink : '#ffe4a5')
  if (!back) box(side ? 10 : 7, 4, 2, 2, '#ffda79')
  frames.set(id, canvas)
  return canvas
}
