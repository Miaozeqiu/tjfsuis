// Bake EZ-Tree's skeletons once, with geometry only. Its browser texture
// loader is unused here. The campus materials are shared by every tree at runtime.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { writeFile, copyFile } from 'node:fs/promises'
const asset = (name) => new URL('../public/game/real/' + name, import.meta.url)
const lib = (name) => new URL('../node_modules/@dgreenheck/ez-tree/' + name, import.meta.url)
T.TextureLoader.prototype.load = () => new T.Texture()
const { Tree } = await import('@dgreenheck/ez-tree')
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const group = new T.Group()
const blank = new T.MeshStandardMaterial()
for (const [i, [name, seed, spread, size]] of [
  ['Ash Medium', 36330, 1.02, 4.85],
  ['Oak Medium', 35729, 0.94, 4.9],
  ['Ash Large', 15824, 0.82, 5.25],
  ['Oak Medium', 62319, 1.1, 5.75],
].entries()) {
  const tree = new Tree()
  tree.loadPreset(name)
  const { branch, leaves } = tree.options
  tree.options.seed = seed
  Object.assign(leaves, { count: 11, size, sizeVariance: 0.37, billboard: 'single', start: 0.04 })
  Object.assign(branch, { sections: [10, 6, 3, 2], segments: [10, 6, 4, 3], children: [8, 4, 3] })
  branch.start[1] = i % 2 ? 0.39 : 0.45
  branch.gnarliness[0] = 0.021
  branch.radius[0] = 1.42
  branch.length = [37, 16 + i, 10, 5]
  branch.force.strength = 0.042
  tree.generate()
  const wood = tree.branchesMesh.geometry,
    leaf = tree.leavesMesh.geometry
  leaf.computeBoundingBox()
  const bounds = leaf.boundingBox,
    span = bounds.getSize(new T.Vector3())
  const width = spread / Math.max(span.x, span.z)
  const mid = bounds.getCenter(new T.Vector3()).multiply(new T.Vector3(width, 1 / bounds.max.y, width))
  for (const [key, g] of [
    ['wood', wood],
    ['leaf', leaf],
  ]) {
    g.scale(width, 1 / bounds.max.y, width)
    const p = g.attributes.position,
      normal = g.attributes.normal
    // Clearance for the pruned lower limbs along campus footpaths.
    for (let v = 0; v < p.count; v++) {
      const t = p.getY(v)
      p.setY(v, t + 0.145 * (1 - t) * Math.min(1, Math.max(t, 0) / 0.14))
    }
    const tint = []
    if (key === 'leaf') {
      // Outward, partially smoothed canopy normals, with more sky occlusion
      // on the inner shoots. Keep the leaf tangent contribution near the tips.
      for (let j = 0; j < p.count; j += 4) {
        const radial = new T.Vector3().fromBufferAttribute(p, j).sub(mid)
        radial.y *= 1.35
        const exposure = T.MathUtils.clamp(0.39 + radial.length() * 0.92 + radial.y * 0.4, 0.34, 1.23)
        radial.normalize()
        const n = new T.Vector3().fromBufferAttribute(normal, j)
        if (n.dot(radial) < 0) n.negate()
        n.lerp(radial, 0.72).normalize()
        const tone = Math.sin(2.399 * j)
        for (let q = 0; q < 4; q++) {
          normal.setXYZ(j + q, n.x, n.y, n.z)
          tint.push(exposure * (1 + 0.12 * tone), exposure, exposure * (1 - 0.1 * tone))
        }
      }
      g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    }
    const mesh = new T.Mesh(g, blank)
    mesh.name = key + i
    group.add(mesh)
  }
  console.log(name, tree.triangleCount, leaf.attributes.position.count / 4, mid.toArray())
}
const glb = await new GLTFExporter().parseAsync(group, { binary: true })
await writeFile(asset('campus-trees.glb'), new Uint8Array(glb))
await copyFile(lib('src/lib/assets/leaves/ash_color.png'), asset('ash.png'))
await copyFile(lib('src/lib/assets/leaves/oak_color.png'), asset('oak.png'))
await copyFile(lib('LICENSE'), asset('ez-tree-license.txt'))
