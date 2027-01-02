import { size } from './pyramid.mjs'

// Inspect the nearest leaf on each ray before applying the opaque depth.
// A rejected leaf can reveal another one behind it. These counts describe
// affected pixels, not submitted triangles or total overdraw.
export function diagnostic(opaque, before, after) {
  const [w,h] = size
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext('2d')
  const maps = Object.fromEntries(['campus','removed','retained'].map(key => [key,context.createImageData(w,h)]))
  const { campus, removed, retained } = maps
  const counts = { visible: 0, removed: 0, retained: 0 }
  for (let i = 0; i < before.length; i++) {
    const z = opaque[i], leaf = before[i], offset = i*4
    // A neutral log-depth background with local edge contrast. The map is
    // a diagnostic of the depth test, independent of scene colour or light.
    const delta = Math.max(0, z - (opaque[i-w] ?? z), z - (i%w ? opaque[i-1] : z))
    const distance = Math.max(1-z,.00001)
    let grey = z === 1 ? 240 : Math.max(54, Math.min(224, -10 - 18 * Math.log2(distance)))
    grey = Math.round(grey - Math.min(42, 56 * delta / distance))
    campus.data[offset] = grey
    campus.data[offset+1] = grey+3
    campus.data[offset+2] = grey+2
    campus.data[offset+3] = 255
    if (leaf >= 1) continue
    if (leaf < z) {
      counts.visible++
      campus.data.set([12,112,84,255], offset)
    } else if (after[i] > leaf) {
      counts.removed++
      removed.data.set([215,81,22,255], offset)
    } else {
      counts.retained++
      retained.data.set([67,81,166,255], offset)
    }
  }
  const images = {}
  for (const [name,img] of Object.entries(maps)) {
    context.putImageData(img,0,0)
    images[name] = canvas.toDataURL('image/png').split(',')[1]
  }
  return { counts, images }
}
