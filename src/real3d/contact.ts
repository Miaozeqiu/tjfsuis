import * as T from 'three'

// A short, soft loss of light under low chassis and feet that are much
// smaller than a sky probe. Store the footprint once per kind of prop.
// Each entry is centre X/Z, half spans, falloff distance and occlusion.
type Foot = [number, number, number, number, number, number]
export function groundContact(
  scene: T.Scene,
  name: string,
  locations: T.Matrix4[],
  w: number,
  d: number,
  feet: Foot[],
) {
  if (!locations.length) return
  const width = 96,
    height = Math.round((d / w) * width)
  const data = new Uint8Array(width * height * 4)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const u = ((i + 0.5) / width - 0.5) * w,
        v = (0.5 - (j + 0.5) / height) * d
      let light = 1
      for (const [x, z, a, b, penumbra, strength] of feet) {
        const dist = Math.hypot(Math.max(0, Math.abs(x - u) - a), Math.max(0, Math.abs(z - v) - b))
        light *= 1 - strength * Math.exp(-((dist / penumbra) ** 2))
      }
      data[(j * width + i) * 4 + 3] = Math.round((1 - light) * 255)
    }
  const map = new T.DataTexture(data, width, height)
  map.minFilter = T.LinearMipMapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0.003, 0),
    mat,
    locations.length,
  )
  for (const [i, pose] of locations.entries()) mesh.setMatrixAt(i, pose)
  mesh.name = name
  mesh.renderOrder = -2
  scene.add(mesh)
}
