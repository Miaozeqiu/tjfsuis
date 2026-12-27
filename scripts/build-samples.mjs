// Rebuild the open demo props from geometric primitives. No source models or
// network requests. Parts uses the coordinate system of the existing hand rig.
import { writeFile } from 'node:fs/promises'
import { MeshoptEncoder } from 'meshoptimizer'
import { chromium } from 'playwright'
import * as T from 'three'
import { Parts } from '../src/real3d/kitGeometry.ts'

const shell = 0x28465c, trim = 0x182531, inset = 0x0f1823
const cyan = 0x308c98, amber = 0xe19542, white = 0xd8dddb

function sampleSet(practice) {
  const body = new Parts(), pack = new Parts(), side = new Parts()
  const latch = new Parts(), cell = new Parts(), top = new Parts()
  const accent = practice ? amber : cyan

  body.box(shell, 0, 0, 0, 4.8, 6.6, 25, .64)
  body.box(trim, 0, -3.6, -1, 4.3, 3.1, 21, .5)
  body.box(trim, 0, -8, -10.2, 3.4, 12, 4.4, .56, [.25, 0, 0])
  body.box(shell, 0, -.5, -22, 4.4, 5.3, 21, .95)
  body.box(trim, 0, -2, -32, 5.3, 12.2, 3.5, .88)
  body.box(accent, 0, 1.3, -22, 4.7, 1.5, 16, .38)
  body.box(accent, 0, -.23, 18.75, 5.06, 5.4, 21, .7)
  body.box(trim, 0, 2.96, 10, 3.4, .96, 37, .12)
  // The local-prop fitter uses the visible profile as its ruler. Preserve
  // the 88-unit span of the practice slot even with no external model pack.
  const tip = practice ? 54.25 : 41.175
  body.barrel(trim, 0, -.17, (tip + 26) / 2, 1.47, tip - 28)
  if (practice) {
    body.barrel(shell, 0, -.17, 33, 2.13, 8.12)
    for (let d = 0; d < 4; d++) body.barrel(inset, 0, -.17, 31 + 1.33 * d, 2.17, .31)
  }
  body.barrel(accent, 0, -.17, tip - 1.8, 1.74, 3.3)
  body.barrel(inset, 0, -.17, tip - .175, 1.27, .35)
  for (const s of [-1, 1]) {
    body.box(trim, s * 2.43, 0, 21, .38, 2.8, 13, .15)
    for (let j = 0; j < 7; j++)
      body.box(inset, s * 2.632, 0, 15.6 + j * 1.8, .09, 1.88, .94, .035)
    for (const d of [-9, 2, 7.7]) body.pin(white, s * 2.39, -1, d, .22, .12)
    for (let j = 0; j < 3; j++)
      body.box(accent, s * 2.44, 0, -6.2 + j * 1.16, .09, 2.71, .69, .04, [-.33, 0, 0])
  }
  pack.box(trim, 0, -11, 6.2, 2.9, 15.4, 6.2, .42, [.17, 0, 0])
  pack.box(accent, 0, -18.2, 7.51, 3.2, 1.5, 6.58, .25, [.17, 0, 0])
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++)
      pack.box(shell, s * 1.45, -10.8, 4.66 + j * 1.42, .16, 11, .66, .06, [.17, 0, 0])
  latch.box(trim, 2.45, .82, 1, .6, 1.6, 8.3, .11)
  latch.pin(amber, 3.26, .82, -2.25, .52, 2)

  side.box(shell, 0, -1.9, 3, 3.83, 3.55, 20.5, .58)
  side.box(trim, 0, -8.1, -6, 3.45, 13, 5.25, .73, [.23, 0, 0])
  side.barrel(inset, 0, .12, 15, 1.28, 5)
  if (!practice) {
    side.box(trim, 0, -7.8, 4.95, 3.31, 9, 4.35, .59)
    side.box(amber, 0, -15.4, -7.75, 3.86, 1.9, 5.64, .41)
  }
  const upper = practice ? top : side
  upper.box(practice ? 0xb49763 : cyan, 0, .33, 5.1, 3.95, 3.6, 23.16, .51)
  upper.box(trim, 0, 2.08, 5, 2.32, .34, 21, .16)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++)
      upper.box(trim, s * 1.98, .36, -4.3 + j * .68, .12, 2.22, .33, .05, [.24, 0, 0])
    upper.box(white, s * 1.98, .5, 12.21, .1, .44, 5.49, .05)
  }
  cell.box(inset, 0, -12.18, -7.41, 2.8, 6.01, 4.31, .31, [.22, 0, 0])
  cell.box(amber, 0, -15.36, -8.12, 3.83, 1.47, 5.44, .35, [.22, 0, 0])
  return practice ? [body, pack, side, latch, cell, top] : [body, pack, side]
}

function word(value) {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(value)
  return b
}

// Vertex layout is shared with Rack.mesh(). Keep all samples in the same
// low-cost path as a user-supplied prop. All colours originate in this file.
function encode(parts) {
  const material = new T.MeshBasicMaterial()
  const g = parts.mesh(material).geometry
  const { position, normal, color, uv } = g.attributes
  const count = position.count
  const bytes = Buffer.alloc(count * 20)
  const indices = count > 65535 ? new Uint32Array(count) : new Uint16Array(count)
  const c = new T.Color()
  for (let i = 0; i < count; i++) {
    indices[i] = i
    const offset = i * 20
    c.fromBufferAttribute(color, i).convertLinearToSRGB()
    const rgb = [c.r, c.g, c.b]
    for (let k = 0; k < 3; k++) {
      bytes.writeInt16LE(Math.round(position.getComponent(i, k) * 512), offset + k * 2)
      bytes.writeInt8(Math.round(normal.getComponent(i, k) * 127), offset + k + 8)
      bytes[offset + k + 12] = Math.round(rgb[k] * 255)
    }
    bytes[offset + 6] = 97
    bytes[offset + 7] = 130
    bytes[offset + 11] = 237
    bytes[offset + 15] = 36
    bytes.writeUInt16LE(Math.round(uv.getX(i) * 65535) & 65535, offset + 16)
    bytes.writeUInt16LE(Math.round(uv.getY(i) * 65535) & 65535, offset + 18)
  }
  const vertices = MeshoptEncoder.encodeVertexBuffer(bytes, count, 20)
  const triangles = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(indices.buffer), count, indices.BYTES_PER_ELEMENT)
  g.dispose()
  material.dispose()
  return Buffer.concat([word(count), word(count), word(vertices.length), word(triangles.length), vertices, triangles])
}

async function coatings() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined })
  try {
    const page = await browser.newPage()
    const images = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 128
      const ctx = canvas.getContext('2d')
      let seed = 3892
      return [7, 3, 2].map(spread => {
        const img = ctx.createImageData(128, 128)
        for (let i = 0; i < img.data.length; i += 4) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
          for (let k = 0; k < 3; k++)
            img.data[i + k] = 128 + spread * (((seed >>> (8 * k)) & 255) / 128 - 1)
          img.data[i + 3] = 255
        }
        ctx.putImageData(img, 0, 0)
        return canvas.toDataURL('image/webp', .97).split(',')[1]
      })
    })
    return images.map(image => {
      const b = Buffer.from(image, 'base64')
      return Buffer.concat([word(b.length), b])
    })
  } finally {
    await browser.close()
  }
}

await MeshoptEncoder.ready
const maps = await coatings()
for (const name of ['field', 'strafe']) {
  const samples = sampleSet(name === 'strafe').map(encode)
  const dest = new URL('../src/real3d/kit/samples/' + name + '.bin', import.meta.url)
  await writeFile(dest, Buffer.concat([...samples, ...maps]))
}
