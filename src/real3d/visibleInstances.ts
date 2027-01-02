import * as T from 'three'
import { cardRange } from './crownCards'

type Patch = { box: T.Box3; visible: boolean }
type AcceptSphere = (x: number, y: number, z: number, r: number) => boolean
type DrawGroup = { box: T.Box3; centre: T.Vector3; depth: number; rows: number[] }

// A pair of tree cards or abutting kerbstones can resolve to the
// same depth. Keep the old front-to-back draw order inside one batch.
// The finer visibility cells are independent of this sort key.
function batchOrder(max: number, width: number) {
  const groups = new Map<number, DrawGroup>()
  const sorted: DrawGroup[] = []
  const rows = new Int32Array(max)
  return {
    rows,
    clear() {
      groups.clear()
      sorted.length = 0
      rows.fill(-1)
    },
    add(i: number, x: number, z: number, box: T.Box3) {
      const key = Math.floor(x / width) * 4096 + Math.floor(z / width)
      let group = groups.get(key)
      if (!group) {
        group = { box: new T.Box3(), centre: new T.Vector3(), depth: 0, rows: [] }
        groups.set(key, group)
        sorted.push(group)
      }
      group.box.union(box)
      group.rows.push(i)
    },
    finish(world: T.Matrix4) {
      for (const g of sorted) g.box.getCenter(g.centre).applyMatrix4(world)
    },
    update(pv: T.Matrix4) {
      const e = pv.elements
      for (const g of sorted) {
        const { x, y, z } = g.centre
        g.depth = e[2] * x + e[6] * y + e[10] * z + e[14]
      }
      sorted.sort((a, b) => a.depth - b.depth || a.rows[0] - b.rows[0])
      let at = 0,
        changed = false
      for (const g of sorted) {
        if (rows[at] !== g.rows[0]) {
          rows.set(g.rows, at)
          changed = true
        }
        at += g.rows.length
      }
      return changed
    },
  }
}

// Keep source order within each batch, including equal-depth leaves.
export function visibleInstances(source: T.InstancedMesh, chunks: T.Group, cellWidth: number) {
  const { material } = source
  let geometry = source.geometry
  const max = source.instanceMatrix.count
  const view = new T.InstancedMesh(geometry, material, max)
  view.name = source.name
  if (source.userData.mirrorCount === 0) view.userData.mirrorCount = 0
  view.renderOrder = source.renderOrder
  view.frustumCulled = false
  // Three also uses the sphere centre to order draws with a shared
  // material. Keep the original sort key on adjacent hedge sections,
  // independent of which part of the hedge was visible on first use.
  if (cellWidth && source.boundingSphere) view.boundingSphere = source.boundingSphere
  view.matrixAutoUpdate = false
  view.matrix.copy(source.matrixWorld)
  view.castShadow = source.castShadow
  view.receiveShadow = source.receiveShadow
  view.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const tint = source.instanceColor
  if (tint)
    view.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage)
  const range = cardRange(view)
  chunks.add(view)

  const patches: Patch[] = []
  const owner: Patch[] = []
  const groupWidth = source.name === 'distant-trees' ? 120 : source.name === 'cut-kerbs' ? 64 : 0
  const ordering = groupWidth ? batchOrder(max, groupWidth) : undefined
  const centres = cellWidth ? undefined : new Float32Array(max * 4)
  // Sprigs and flowers were planted in runs. Reject a whole run only if
  // its union is invisible. Surviving rows keep their exact sphere test
  // and their original draw order in both the direct and reflected view.
  const runs: T.Box3[] = []
  const runLength = 32
  const sequence = new Int32Array(max)
  const m = new T.Matrix4(),
    bound = new T.Box3(),
    sphere = new T.Sphere()
  let version = -1,
    colorVersion = -1,
    count = -1
  function measure() {
    count = source.count
    version = source.instanceMatrix.version
    sequence.fill(-1)
    if (centres) {
      // Moving hedges and showers of petals keep their individual bounds.
      if (!geometry.boundingSphere) geometry.computeBoundingSphere()
      for (let i = 0; i < count; i++) {
        source.getMatrixAt(i, m)
        sphere.copy(geometry.boundingSphere!).applyMatrix4(m).applyMatrix4(source.matrixWorld)
        sphere.center.toArray(centres, i * 4)
        centres[i * 4 + 3] = sphere.radius + 0.25
      }
      if (count >= runLength * 2) {
        const p = sphere.center
        for (let start = 0; start < count; start += runLength) {
          const box = (runs[start / runLength] ??= new T.Box3()).makeEmpty()
          const end = Math.min(count, start + runLength)
          for (let i = start * 4; i < end * 4; i += 4) {
            const r = centres[i + 3]
            box.min.min(p.fromArray(centres, i).addScalar(-r))
            box.max.max(p.fromArray(centres, i).addScalar(r))
          }
        }
      } else runs.length = 0
      return
    }
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    patches.length = 0
    ordering?.clear()
    const cells = new Map<number, Patch>()
    for (let i = 0; i < count; i++) {
      source.getMatrixAt(i, m)
      const a = m.elements
      const key = Math.floor(a[12] / cellWidth) * 4096 + Math.floor(a[14] / cellWidth)
      let patch = cells.get(key)
      if (!patch) {
        patch = { box: new T.Box3(), visible: false }
        cells.set(key, patch)
        patches.push(patch)
      }
      patch.box.union(bound.copy(geometry.boundingBox!).applyMatrix4(m))
      ordering?.add(i, a[12], a[14], bound)
      owner[i] = patch
    }
    ordering?.finish(source.matrixWorld)
    for (const patch of patches) patch.box.applyMatrix4(source.matrixWorld).expandByScalar(0.05)
  }
  if (cellWidth) measure()
  return (visible: (box: T.Box3) => boolean, accept: AcceptSphere, pv?: T.Matrix4) => {
    if (!source.visible || !source.count) {
      if (centres) view.count = 0
      view.visible = false
      if (centres && !view.boundingSphere) view.computeBoundingSphere()
      return false
    }
    // A car park cell can switch its wheel geometry with the same transforms.
    if (geometry !== source.geometry) {
      view.geometry = geometry = source.geometry
      version = -1
    }
    let dirty = version !== source.instanceMatrix.version || count !== source.count
    if (dirty) measure()
    if (tint && colorVersion !== tint.version) {
      sequence.fill(-1)
      colorVersion = tint.version
      dirty = true
    }
    let any = false
    for (const patch of patches) {
      const next = visible(patch.box)
      if (next !== patch.visible) dirty = true
      patch.visible = next
      any ||= next
    }
    if (!centres && !any) {
      view.visible = false
      return true
    }
    if (pv && ordering?.update(pv)) dirty = true
    if (dirty || centres) {
      view.count = 0
      let first = max,
        last = 0
      for (let row = 0; row < count; row++) {
        const i = ordering && pv ? ordering.rows[row] : row
        if (centres) {
          if (runs.length && row % runLength === 0 && !visible(runs[row / runLength])) {
            row += runLength - 1
            continue
          }
          const k = i * 4
          if (!accept(centres[k], centres[k + 1], centres[k + 2], centres[k + 3])) continue
        } else if (!owner[i].visible) continue
        const at = view.count++
        if (sequence[at] === i) continue
        first = Math.min(first, at)
        last = at + 1
        sequence[at] = i
        view.instanceMatrix.copyAt(at, source.instanceMatrix, i)
        if (tint) view.instanceColor!.copyAt(at, tint, i)
      }
      if (first < last) {
        for (const a of [view.instanceMatrix, view.instanceColor]) {
          if (!a) continue
          a.addUpdateRange(first * a.itemSize, (last - first) * a.itemSize)
          a.needsUpdate = true
        }
      }
    }
    // Three sorts equal-material draws by the initial sphere, even for an
    // empty set. Keep its original depth key without issuing empty draws.
    if (centres && !view.boundingSphere) view.computeBoundingSphere()
    view.visible = view.count > 0
    if (view.visible) range?.()
    return true
  }
}
