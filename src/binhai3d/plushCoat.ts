import * as T from 'three'

// [fraction of pile, projected pixels]. Interleave heights so zooming adds
// detail between existing layers without moving a single strand.
// The outer shell finishes fading in by the 2.15 px follow-camera scale.
const levels = [
  [0.4, 1.26],
  [0.65, 1.73],
  [0.8, 1.91],
  [0.2, 2.64],
  [0.55, 2.95],
  [0.9, 3.31],
  [0.3, 3.61],
  [0.5, 3.91],
  [0.7, 4.23],
  [0.1, 4.53],
  [0.35, 4.76],
  [0.75, 4.99],
  [0.6, 5.38],
  [0.85, 5.8],
  [0.25, 6.2],
  [0.45, 6.6],
  [0.15, 7.06],
  [0.05, 7.52],
  [0.95, 7.96],
] as const
export const firstLayer = levels[0][1]
export const coatCentre = 0.676
export const pileRange = 1.6
export const referenceLength = 0.015
const layers = new WeakMap<T.BufferGeometry, T.InstancedBufferGeometry>()
const eye = new T.Vector3()

// Project 15 mm at the chest, using physical pixels for both camera types.
export function pilePixels(skin: T.SkinnedMesh, camera: T.Camera, renderer: T.WebGLRenderer) {
  const height = renderer.getRenderTarget?.()?.height ?? renderer.domElement.height
  eye.set(0, coatCentre, 0).applyMatrix4(skin.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
  const m = skin.matrixWorld.elements
  const scale = Math.hypot(m[4], m[5], m[6])
  const depth = (camera as T.PerspectiveCamera).isPerspectiveCamera ? Math.max(0.01, -eye.z) : 1
  return (referenceLength * scale * height * camera.projectionMatrix.elements[5]) / (2 * depth)
}

// Reuse the existing GPU buffers, including the skin weights. Only this
// coarser index and the layer heights are additional per-species data.
function shellGeometry(geo: T.BufferGeometry) {
  const previous = layers.get(geo)
  if (previous) return previous
  const shells = new T.InstancedBufferGeometry()
  for (const [name, attr] of Object.entries(geo.attributes)) shells.setAttribute(name, attr)
  shells.setAttribute('pileLevel', new T.InstancedBufferAttribute(new Float32Array(levels.flat()), 2))
  const pos = geo.getAttribute('position')
  const normal = geo.getAttribute('normal')
  const surface = geo.getAttribute('plushSurface')
  const bone = geo.getAttribute('skinIndex')
  const color = geo.getAttribute('color')
  const cells = new Map<number, number>()
  const next = new Uint32Array(pos.count)
  const remap = new Uint32Array(pos.count)
  const indices = geo.index!.array
  const faces: number[] = []
  // On a curved ear, two nearby roots can lie on different sides of
  // the rim. Bound the distance to both tangent planes before merging.
  const gap = (i: number, j: number) =>
    Math.abs(
      (pos.getX(i) - pos.getX(j)) * normal.getX(j) +
        (pos.getY(i) - pos.getY(j)) * normal.getY(j) +
        (pos.getZ(i) - pos.getZ(j)) * normal.getZ(j),
    )
  function representative(i: number) {
    if (remap[i]) return remap[i]! - 1
    const x = Math.round(pos.getX(i) * 18)
    const y = Math.round(pos.getY(i) * 18)
    const z = Math.round(pos.getZ(i) * 18)
    const key = x + 256 * (y + 256 * (z + 256 * bone.getX(i)))
    // A cell can hold several colours or surface directions. Store
    // one-based vertex indices so zero terminates each list.
    const head = cells.get(key) ?? 0
    for (let row = head; row; row = next[row - 1]!) {
      const pick = row - 1
      if (
        gap(i, pick) > 0.0018 ||
        gap(pick, i) > 0.0018 ||
        Math.abs(color.getY(i) - color.getY(pick)) > 0.075 ||
        Math.abs(color.getX(i) - color.getX(pick)) > 0.14
      )
        continue
      remap[i] = row
      return pick
    }
    next[i] = head
    cells.set(key, i + 1)
    remap[i] = i + 1
    return i
  }
  for (let i = 0; i < indices.length; i += 3) {
    if (surface.getX(indices[i]!) !== 1) continue
    const a = representative(indices[i]!)
    const b = representative(indices[i + 1]!)
    const c = representative(indices[i + 2]!)
    if (a !== b && b !== c && c !== a) faces.push(a, b, c)
  }
  shells.setIndex(faces)
  shells.instanceCount = 0
  layers.set(geo, shells)
  return shells
}

export function addUndercoat(skin: T.SkinnedMesh) {
  if (!('undercoat' in skin.material)) return
  const material = skin.material.undercoat
  if (!(material instanceof T.Material)) return
  const geo = shellGeometry(skin.geometry)
  const coat = new T.SkinnedMesh(geo, material)
  coat.name = 'undercoat'
  coat.bind(skin.skeleton, skin.bindMatrix)
  coat.boundingSphere = skin.boundingSphere
  coat.receiveShadow = true
  coat.raycast = () => {}
  coat.onBeforeRender = (renderer, scene, camera) => {
    // The base mesh already supplies the depth silhouette for the sun.
    const px = scene.overrideMaterial ? 0 : pilePixels(skin, camera, renderer)
    let count = 0
    while (count < levels.length && px > levels[count]![1]) count++
    geo.instanceCount = count
  }
  coat.onAfterRender = () => {
    geo.instanceCount = 0
  }
  skin.add(coat)
}
