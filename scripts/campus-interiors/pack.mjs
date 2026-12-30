// One decoded texture, four sets of orthographic room surfaces. Each tile
// retains 8px of edge colour (2px even on the 512px low-memory sheet).
import path from 'node:path'
import sharp from 'sharp'

const [, , root, output] = process.argv
if (!root || !output) throw Error('node pack.mjs <cycles-directory> <atlas.webp>')
const rooms = ['lecture', 'seminar', 'stacks', 'residence']
const passes = [
  ['rear', 0, 0, 256],
  ['left', 0, 256, 256],
  ['right', 0, 512, 256],
  ['floor', 512, 0, 256],
  ['ceiling', 512, 256, 256],
  ['desks', 512, 512, 256],
  ['row0', 0, 768, 128],
  ['row1', 0, 896, 128],
  ['row2', 512, 768, 128],
]
const teaching = ['projector', 'lecternFront', 'lecternSide', 'lecternTop'].map((name, i) => [
  name,
  512 + i * 128,
  896,
  128,
  128,
])
const padding = 8
const tiles = []
for (const [i, room] of rooms.entries()) {
  const last = i < 2 ? teaching : [['row3', 512, 896, 128]]
  for (const [name, x, y, height, width = 512] of [...passes, ...last]) {
    const input = await sharp(path.join(root, room, name + '.png'))
      .resize(width - 2 * padding, height - 2 * padding, { fit: 'fill' })
      .extend({ top: padding, left: padding, bottom: padding, right: padding, extendWith: 'copy' })
      .png()
      .toBuffer()
    tiles.push({ input, left: (i % 2) * 1024 + x, top: Math.floor(i / 2) * 1024 + y })
  }
}
const atlas = sharp({ create: { width: 2048, height: 2048, channels: 4, background: '#0000' } })
const { size } = await atlas
  .composite(tiles)
  .webp({ quality: 94, alphaQuality: 98, smartSubsample: true })
  .toFile(output)
console.log(output, size)
