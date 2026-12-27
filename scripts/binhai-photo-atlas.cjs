// Run from the project checkout. Sample the surveyed planes from the original
// sources, omitting trees, neighbouring roofs, people and temporary signage.
const { chromium } = require('playwright')
const fs = require('node:fs'),
  path = require('node:path')
const source = path.resolve(__dirname, '../references/binhai')
const destination = path.resolve(__dirname, '../public/game/real')
if (!fs.existsSync(source)) {
  throw Error('Missing optional survey inputs in references/binhai/. A normal build uses the checked-in atlas.')
}
const files = {
  W: 'extracts/W01.jpg',
  B: 'frames/B05.png',
  A: 'frames/A18.png',
  gym: 'frames/B07.png',
  court: 'photos/P24.jpg',
  westRoof: 'frames/A08.png',
  P: 'photos/P03.jpg',
  entry: 'photos/P37.jpg',
  street: 'photos/P34.jpg',
  park: 'photos/P36.jpg',
  lake: 'grounds/G15.jpg',
}
;(async () => {
  const browser = await chromium.launch()
  try {
    const p = await browser.newPage()
    const origin = 'http://localhost/'
    await p.route(origin + '**', (route) => {
      const name = new URL(route.request().url()).pathname.slice(1)
      if (!name) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
      return Object.values(files).includes(name)
        ? route.fulfill({ path: path.join(source, name) })
        : route.abort()
    })
    await p.goto(origin)
    const result = await p.evaluate(
      async (urls) => {
        const images = {}
        function canvas(w, h) {
          const el = document.createElement('canvas')
          el.width = w
          el.height = h
          return el.getContext('2d', { willReadFrequently: true })
        }
        for (const [id, url] of Object.entries(urls)) {
          const img = new Image()
          img.src = url
          await img.decode()
          const c = canvas(img.width, img.height)
          c.drawImage(img, 0, 0)
          images[id] = c.getImageData(0, 0, img.width, img.height)
        }
        const target = canvas(1536, 1024),
          meta = {}
        const clamp = (t) => Math.min(1, Math.max(0, t))
        // Homography of the unit square onto a measured quadrilateral. The four
        // points are top left, top right, bottom right, bottom left in source pixels.
        function patch(name, id, x, y, w, h, [a, b, c, d, e, f, g, k], ox = 950, oy = 425) {
          const img = images[id],
            p = img.data
          if (id !== 'W') ox = oy = 0
          const dx = c - e,
            dy = d - f,
            ex = g - e,
            ey = k - f,
            u = a - c + e - g,
            v = b - d + f - k
          const det = dx * ey - dy * ex,
            r = (u * ey - v * ex) / det,
            s = (v * dx - u * dy) / det
          const pad = 6
          const out = target.createImageData(w + pad * 2, h + pad * 2)
          for (let j = -pad; j < h + pad; j++)
            for (let i = -pad; i < w + pad; i++) {
              const tx = clamp((i + 0.5) / w),
                ty = clamp((j + 0.5) / h),
                z = 1 + r * tx + s * ty
              const X = ox + (a + ((1 + r) * c - a) * tx + ((1 + s) * g - a) * ty) / z,
                Y = oy + (b + ((1 + r) * d - b) * tx + ((1 + s) * k - b) * ty) / z
              const ix = Math.floor(X),
                iy = Math.floor(Y),
                fx = X - ix,
                fy = Y - iy
              const idx = 4 * ((j + pad) * out.width + i + pad)
              for (let l = 0; l < 3; l++) {
                const q = 4 * (iy * img.width + ix) + l,
                  t = q + 4 * img.width
                out.data[idx + l] =
                  ((1 - fx) * p[q] + fx * p[q + 4]) * (1 - fy) + ((1 - fx) * p[t] + fx * p[t + 4]) * fy
              }
              out.data[idx + 3] = 255
            }
          target.putImageData(out, x - pad, y - pad)
          meta[name] = [x, y, w, h]
        }
        // The central risalit projects forward. The low section behind the portico is a separate plane.
        patch('tower', 'W', 10, 10, 320, 422, [522, 126, 799, 118, 799, 474, 541, 487])
        patch('west', 'W', 348, 10, 142, 446, [442, 142, 521, 138, 535, 546, 453, 553])
        patch('east', 'W', 508, 10, 155, 446, [834, 125, 901, 122, 903, 506, 838, 514])
        patch('wingWest', 'W', 682, 10, 290, 290, [143, 385, 410, 367, 418, 611, 152, 638])
        patch('wingEast', 'W', 992, 10, 260, 290, [1021, 319, 1221, 301, 1224, 513, 1024, 535])
        patch('side', 'P', 1272, 10, 250, 323, [58, 354, 212, 293, 206, 535, 61, 547])
        patch('stone', 'W', 10, 450, 170, 86, [460, 562, 538, 556, 540, 619, 462, 624])
        patch('gate', 'W', 10, 555, 290, 81, [156, 657, 247, 647, 248, 697, 158, 705])
        patch('north', 'B', 683, 328, 405, 267, [526, 381, 836, 310, 819, 480, 536, 567])
        patch('northWing', 'B', 1105, 353, 389, 267, [1020, 336, 1222, 282, 1191, 474, 1009, 544])
        patch('northSide', 'B', 325, 485, 310, 222, [887, 299, 1016, 338, 998, 540, 876, 487])
        patch('northBase', 'B', 10, 665, 249, 110, [1041, 551, 1093, 529, 1087, 581, 1036, 605])
        patch('sideBay', 'P', 281, 729, 172, 174, [110, 382, 210, 346, 206, 473, 112, 499])
        patch('high', 'W', 689, 620, 326, 82, [242, 149, 520, 138, 522, 183, 242, 194])
        patch('librarySash', 'B', 1042, 655, 218, 258, [891, 355, 1000, 390, 984, 527, 881, 484])
        // The eastern teaching court, right of the main block in W01.
        patch('classArch', 'W', 480, 730, 188, 270, [143, 219, 253, 242, 250, 339, 144, 314], 2190, 570)
        patch('classWindow', 'W', 690, 733, 251, 158, [598, 236, 705, 226, 704, 294, 597, 307], 2190, 570)
        patch('classStone', 'W', 960, 780, 68, 120, [113, 307, 152, 318, 151, 350, 113, 342], 2190, 570)
        patch('eastReturn', 'A', 1280, 645, 180, 242, [835, 236, 902, 236, 896, 417, 827, 417])
        // P37. Isolated masonry between the arch and glazing. No people,
        // stands, reflections of faces or signs are included in these UVs.
        patch('porchAshlar', 'entry', 12, 796, 146, 208, [950, 264, 1098, 259, 1099, 473, 952, 474])
        patch('porchBrick', 'entry', 176, 796, 91, 130, [1010, 10, 1116, 7, 1116, 142, 1011, 148])
        patch('basement', 'entry', 289, 923, 140, 38, [1853, 582, 1998, 579, 1999, 620, 1854, 623])
        patch('lintel', 'entry', 1282, 914, 196, 65, [951, 168, 1138, 164, 1139, 225, 951, 232])
        // A08: oblique western slope and the clear section of metal above
        // the plant rooms. Leave gutters for the first two mip levels.
        patch('wingClay', 'westRoof', 690, 933, 352, 80, [684, 423, 1009, 438, 1041, 520, 686, 513])
        patch('crownMetal', 'westRoof', 1070, 944, 150, 52, [642, 145, 777, 145, 790, 184, 632, 181])
        // Clear of vents on B07 and of painted lines and chairs on P24.
        patch('tennisMetal', 'gym', 1490, 689, 36, 169, [559, 529, 592, 544, 480, 637, 443, 621])
        patch('tennisPaint', 'court', 185, 943, 64, 68, [279, 342, 319, 342, 319, 393, 279, 393])
        patch('tennisFloor', 'court', 1340, 992, 164, 25, [474, 625, 686, 618, 716, 667, 511, 679])
        // Branch spray silhouettes. Keep twig gaps even inside the crown. A feathered,
        // noncircular edge only trims leaves cut off by the photo frame.
        const foliage = canvas(768, 768)
        function tree(slot, key, x, y, w, h) {
          const side = 384,
            src = images[key],
            p = src.data,
            arr = foliage.createImageData(side, side)
          for (let j = 0; j < side; j++)
            for (let i = 0; i < side; i++) {
              const u = (i + 0.5) / side,
                v = (j + 0.5) / side,
                l = 4 * (Math.floor(y + v * h) * src.width + Math.floor(x + u * w))
              const r = p[l],
                g = p[l + 1],
                b = p[l + 2],
                t = 4 * (j * side + i)
              const edge =
                Math.hypot(2 * u - 1, 2 * v - 1) +
                0.06 * Math.sin(28 * u + 13 * v) +
                0.06 * Math.sin(29 * v - 11 * u)
              const keying = clamp((g - b - 3) / 14) * clamp((g - r + 4) / 11)
              const mask =
                keying *
                clamp((0.97 - edge) * 7) *
                clamp((224 - b) / 58) *
                (slot === 0 ? clamp((0.85 - v) * 15) : 1)
              const bright = [1.06, 1.42, 0.83, 1.15][slot]
              arr.data.set([r * bright, g * bright, b * bright, 255 * mask], t)
            }
          foliage.putImageData(arr, (slot % 2) * side, Math.floor(slot / 2) * side)
        }
        tree(0, 'street', 12, 0, 355, 287)
        tree(1, 'lake', 26, 75, 211, 208)
        tree(2, 'park', 155, 65, 170, 144)
        tree(3, 'street', 336, 0, 380, 297)
        return {
          meta,
          facades: target.canvas.toDataURL('image/webp', 0.97),
          branches: foliage.canvas.toDataURL('image/webp', 0.95),
        }
      },
      Object.fromEntries(Object.entries(files).map(([k, f]) => [k, origin + f])),
    )
    for (const k of ['facades', 'branches'])
      fs.writeFileSync(
        path.join(destination, 'binhai-' + k + '.webp'),
        Buffer.from(result[k].split(',')[1], 'base64'),
      )
    fs.writeFileSync(
      path.resolve(__dirname, '../src/real3d/atlas.json'),
      JSON.stringify(result.meta, null, 2) + '\n',
    )
  } finally {
    await browser.close()
  }
})()
