import * as T from 'three'
import { pattern } from '../binhai3d/model'

type Foot = { x: number; z: number; w: number; d: number; h: number }

// The static sun and housing are outside the moving campus shadow map.
// Cache their projected silhouettes and contact shading on the street plane.
// Use the exact roof outlines and tree transforms, not a generic blob texture.
export function residentialGround(scene: T.Scene, blocks: Foot[], sun: T.Vector3, road: T.Texture, limit?: number) {
  const west = -995,
    east = 246,
    north = 286,
    south = 840
  const width = east - west,
    depth = south - north
  const castX = -sun.x / sun.y,
    castZ = -sun.z / sun.y
  const map = pattern(3072, 1372, (c) => {
    c.scale(3072 / width, 1372 / depth)
    c.translate(-west, -north)
    const rect = (x: number, z: number, w: number, d: number, ink: string) => {
      c.fillStyle = ink
      c.fillRect(x - w / 2, z - d / 2, w, d)
    }
    rect((west + east) / 2, (north + south) / 2, width, depth, '#71794f')
    for (let i = 0; i < 17; i++) {
      const x = -893 + i * 69
      if (Math.abs(x + 112) < 31) continue
      // Narrow north/south access between the terraces.
      rect(x + 33, 453, 8.4, 314, '#b8a895')
      rect(x + 33, 453, 5.9, 314, '#757678')
      for (let row = 0; row < 5; row++) {
        const z = 360 + row * 45
        rect(x, z - 2, 59, 33, (i + row) % 3 ? '#878859' : '#8a784f')
        rect(x, z + 12, 66, 6.8, '#c7b7a3')
        rect(x, z + 12, 68, 4.6, '#838383')
        rect(x, z - 12, 53, 2.3, '#a99d86')
        for (let k = 0; k < 7; k++) rect(x - 23 + k * 7.5, z + 17, 4.5, 2.2, '#627445')
      }
    }
    for (const b of blocks) {
      const { x, z, w, d } = b
      rect(x, z, w + 4.7, d + 5.6, '#a6a294')
      rect(x, z, w + 2.8, d + 3.4, '#797364')
      rect(x, z, w + 1.1, d + 1.5, '#4c483c')
    }
    for (const z of [292, 332, 580, 635, 684, 742, 811]) {
      rect(-360, z, 1320, 14.4, '#afa291')
      rect(-360, z, 1320, 10, '#666b70')
      for (const s of [-1, 1]) rect(-360, z + s * 4.5, 1320, 0.27, '#d4cfb9')
      for (let x = -990; x < 250; x += 9) rect(x, z, 4.6, 0.24, '#e8dfc4')
    }
    rect(-360, 301.1, 1320, 8.2, '#b0a79b')
    for (let k = 0; k < 420; k++) rect(-990 + 3 * k, 300.6, 0.17, 5.32, '#e5e0d1')
    // The diagonal in A25 reads as a shaded boulevard behind the shops.
    for (const x of [-134, -522.5, 98.5]) {
      const wide = x === -134
      const start = wide ? 292 : 575
      const length = 850 - start
      const z = start + length * 0.5
      rect(x, z, wide ? 34 : 14, length, '#b5ab9e')
      rect(x, z, wide ? 28 : 10, length, '#5e646c')
      for (const sign of [-1, 1]) {
        rect(x + sign * (wide ? 13.5 : 4.6), z, 0.25, length, '#efeadf')
        if (wide) for (let j = start; j < south; j += 10) rect(x + sign * 8, j, 0.21, 4.7, '#ede6da')
      }
      if (wide) {
        for (const [a, b] of [
          [305, 323],
          [340, 572],
          [589, 626],
          [645, 675],
          [694, 733],
          [752, 803],
        ]) {
          rect(x, (a + b) * 0.5, 5.7, b - a, '#d5c7ac')
          rect(x, (a + b) * 0.5, 5.1, b - a - 0.55, '#46632d')
        }
        for (const u of [301, 340, 570, 590])
          for (let k = -13; k <= 13; k++) rect(x + k, u, 0.56, 3.5, '#efece0')
      }
    }

    // Fill the union in one pass so overlapping shadows do not multiply.
    c.beginPath()
    for (const { x, z, w, d, h } of blocks) {
      const l = x - w / 2,
        r = x + w / 2,
        t = z - d / 2,
        b = z + d / 2
      const u = h * castX,
        v = h * castZ
      c.moveTo(l, t)
      c.lineTo(r, t)
      c.lineTo(r + u, t + v)
      c.lineTo(r + u, b + v)
      c.lineTo(l + u, b + v)
      c.lineTo(l, b)
      c.closePath()
    }
    const trees = scene.getObjectByName('distant-trees') as T.InstancedMesh | undefined
    const matrix = new T.Matrix4(),
      p = new T.Vector3(),
      s = new T.Vector3(),
      q = new T.Quaternion()
    if (trees)
      for (let i = 0; i < trees.count; i++) {
        trees.getMatrixAt(i, matrix)
        matrix.decompose(p, q, s)
        if (p.x < west - 20 || p.x > east || p.z < north - 18 || p.z > south) continue
        const x = p.x + s.y * 0.69 * castX,
          z = p.z + s.y * 0.69 * castZ
        c.moveTo(x + s.x * 0.84, z)
        c.ellipse(x, z, s.x * 0.84, s.z * 0.47, 0.17, 0, Math.PI * 2)
      }
    c.fillStyle = 'rgba(20,28,47,.44)'
    c.fill()
  }, limit)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  const mat = new T.MeshLambertMaterial({ map })
  mat.customProgramCacheKey = () => 'xuefu-shadow'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grainRoad = { value: road }
    shader.fragmentShader =
      'uniform sampler2D grainRoad;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec2 meters=vMapUv*vec2(${width.toFixed(1)},${depth.toFixed(1)});
      diffuseColor.rgb*=.81+texture2D(grainRoad,meters/34.).r*.93;
    `,
      )
  }
  const plane = new T.Mesh(new T.PlaneGeometry(width, depth), mat)
  plane.rotation.x = -Math.PI * 0.5
  plane.position.set((west + east) * 0.5, 0.075, (north + south) * 0.5)
  plane.name = 'xuefu-residential-ground'
  scene.add(plane)
}
