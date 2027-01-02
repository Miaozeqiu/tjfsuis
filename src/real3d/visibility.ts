import * as T from 'three'
import { visibleInstances } from './visibleInstances'
import { liveOpenings, movingDetail } from './shift'
import { visibleTiles } from './visibleTiles'
import { masonry, sightlines } from './sightlines'
import { lakeBounds, type LakeView } from '../binhai3d/water'
import type { Footprint } from '../binhai3d/model'

// Only batches whose per-instance data consists of a transform and
// optional tint. Window and facade batches carry additional attributes.
function patchWidth(mesh: T.InstancedMesh, batch?: string) {
  if (
    batch?.startsWith('leaves:') ||
    /^(arbour-leaves|hedge-shoots|lotus-leaves|lotus-flowers|shrub-sprigs|plaza-flowers|basket-cord(-distant)?|bay-stops)$/.test(
      mesh.name,
    )
  )
    return 0
  if (/^distant-(trees|trunks)$/.test(mesh.name)) return 16
  // Long rows of columns and cornices share a campus-wide batch. Only
  // compact ordinary instances, never reorder an independent material mask.
  if (batch?.startsWith('box:') || batch?.startsWith('post:')) {
    const post = batch.startsWith('post:')
    if (mesh.count <= (post ? 100 : 200) || mesh.morphTexture) return
    for (const a of Object.values(mesh.geometry.attributes)) {
      if (a instanceof T.InstancedBufferAttribute || a instanceof T.InterleavedBufferAttribute) return
    }
    return post ? 8 : 10
  }
  if (/^(cut-kerbs|library-pavers|lake-gravel)$/.test(mesh.name)) return 12
  // The street fleet is keyed by the model's surface, the car parks by
  // cell. A single 46 m cell can straddle a wall or a mirror's edge.
  if (batch === 'saloon-body' || batch === 'saloon-trim' ||
    (mesh.instanceMatrix.count > 1 && /^parked-(body|glass|trim)-/.test(mesh.name))) return 3
  if (/^(hedge-core|approach-privet|library-clay|saloon-trim|saloon-body|basket-supports)$/.test(mesh.name))
    return 3
}

export function walkVisibility(scene: T.Scene, blocks: Footprint[], handheld = false) {
  // Leave the complete meshes available for raycasts, aerial views,
  // shadows and secondary cameras. The chunks share their attributes.
  const chunks = new T.Group()
  chunks.visible = false
  chunks.userData.walkingBatches = true
  const tiled: ReturnType<typeof visibleTiles>[] = []
  const using: typeof tiled = []
  scene.add(chunks)
  const instances = new Map<T.InstancedMesh, ReturnType<typeof visibleInstances>>()
  const statics: { mesh: T.Mesh; box: T.Box3; tree?: T.Box3 }[] = []
  scene.updateMatrixWorld()
  // Very close to a wall the new eye can expose an entire door jamb
  // in a single sidestep. Prefer a fresh draw there. Use the collision
  // extents, which also protect the player at recessed doorways.
  const barriers = blocks
    .filter(b => b.h > 0.65)
    .map(b => {
      const c = Math.abs(Math.cos(b.yaw ?? 0)),
        s = Math.abs(Math.sin(b.yaw ?? 0))
      const px = (c * b.w + s * b.d) * 0.5 + 2.2
      const pz = (s * b.w + c * b.d) * 0.5 + 2.2
      return { x0: b.x - px, x1: b.x + px, z0: b.z - pz, z1: b.z + pz, top: b.h + 1.2 }
    })
  const walls = sightlines(masonry(scene, blocks))
  const { behind } = walls
  scene.traverse(o => {
    if (!(o instanceof T.Mesh) || o.parent === chunks || o.parent?.parent === chunks) return
    const batch = o.userData.surface as string | undefined
    if (o instanceof T.InstancedMesh) {
      const size = patchWidth(o, batch)
      if (size !== undefined) {
        instances.set(o, visibleInstances(o, chunks, size))
        return
      }
    }
    if (!o.frustumCulled) return
    if (
      !(o instanceof T.InstancedMesh) &&
      o.geometry.index &&
      !Array.isArray(o.material) &&
      !o.material.transparent
    ) {
      const spread =
        o.name === 'campus-terrain' ||
        batch === 'solid' ||
        o.parent?.name.startsWith('recesses-') ||
        o.name === 'garden-stone-walks' ||
        o.name === 'yuexin-paving'
      if (spread && o.geometry.index.count > 30000) {
        tiled.push(visibleTiles(o))
        return
      }
    }
    const fixed =
      /^(campus-terrain|cut-kerbs|distant-|library-|residence-|classroom-|retail-|dining-|gatehouse-|saloon-|basket-|bay-stops|garden-stone-|lake-gravel|south-|approach-privet|parked-|auditorium-|arbour-|lotus-|teaching-|binhai-district-|plaza-flowers|hedge-core)/.test(
        o.name,
      )
    if (!fixed && (!batch || o.userData.sprays || /^(leaves:|water|grass)/.test(batch))) return
    const bounds = o instanceof T.InstancedMesh ? o : o.geometry
    if (!bounds.boundingBox) bounds.computeBoundingBox()
    if (!bounds.boundingBox || bounds.boundingBox.isEmpty()) return
    const box = bounds.boundingBox.clone().applyMatrix4(o.matrixWorld)
    // The shader can move the tips of a spray outside the rest pose.
    if (o.name.includes('leaves')) box.expandByScalar(0.25)
    // The library trunks are also parents. Only an occluder covering
    // their entire moving crown is allowed to hide the whole tree.
    const tree = o.name === 'library-tree' ? new T.Box3().setFromObject(o).expandByScalar(0.28) : undefined
    statics.push({ mesh: o, box, tree })
  })
  // A cached landscape skips every solid building, terrain range and
  // background cluster. The live cutouts still use current occluders.
  const movingBatches = [...instances].filter(([source]) => movingDetail(source.name, handheld))
  const movingTiles = tiled.filter(({ mesh }) => movingDetail(mesh.name, handheld) || liveOpenings(mesh.parent, handheld))
  const movingStatics = statics.filter(({ mesh }) => movingDetail(mesh.name, handheld))
  const hidden: T.Object3D[] = []
  const frustum = new T.Frustum()
  const pv = new T.Matrix4()
  const tree = new T.Box3()
  let water: T.Object3D | undefined
  const surface = lakeBounds()
  let mirror: LakeView | undefined
  const onlyLake: T.Mesh[] = [],
    onlyEye: T.Mesh[] = []
  const inView = ({ min, max }: T.Box3) => !behind(min.x, max.x, min.y, max.y, min.z, max.z)
  // Evaluate the positive support vertex directly against each plane.
  // This is the inner loop for every strip of paving and facade.
  const inFrustum = ({ min, max }: T.Box3) => {
    for (let i = 0; i < 6; i++) {
      const { normal, constant } = frustum.planes[i]
      const { x, y, z } = normal
      const d = (x > 0 ? max.x : min.x) * x + (y > 0 ? max.y : min.y) * y + (z > 0 ? max.z : min.z) * z
      if (d + constant < 0) return false
    }
    return true
  }
  const directView = (box: T.Box3) => inFrustum(box) && inView(box)
  const lakeView = (box: T.Box3) => mirror!.intersectsBox(box)
  function switchView(reflected: boolean) {
    for (const batch of using) {
      if (reflected) batch.select(lakeView, true)
      else batch.resume()
    }
    for (const mesh of onlyLake) mesh.visible = reflected
    for (const mesh of onlyEye) mesh.visible = !reflected
  }

  const sphere = new T.Sphere()
  const visibleSphere = (x: number, y: number, z: number, r: number) => {
    sphere.center.set(x, y, z)
    sphere.radius = r
    return (
      (frustum.intersectsSphere(sphere) && !behind(x - r, x + r, y - r, y + r, z - r, z + r)) ||
      !!mirror?.intersectsSphere(sphere)
    )
  }
  const eitherView = (box: T.Box3) => directView(box) || !!mirror?.intersectsBox(box)
  return {
    nearWall({ x, y, z }: T.Vector3) {
      for (const b of barriers) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.top) return true
      return false
    },
    skipTree(visible: boolean, x: number, z: number, r: number, height: number) {
      if (visible && !behind(x - r, x + r, -0.12, height, z - r, z + r)) return false
      if (!mirror) return true
      tree.min.set(x - r, -0.12, z - r)
      tree.max.set(x + r, height, z + r)
      return !mirror.intersectsBox(tree)
    },
    hide(camera: T.PerspectiveCamera, reflection?: T.Frustum | null, view: 'main' | 'window' | 'detail' = 'main',
      aperture?: T.Frustum) {
      chunks.visible = true
      camera.updateMatrixWorld()
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      if (aperture) frustum.copy(aperture)
      else frustum.setFromProjectionMatrix(pv)
      walls.update(camera, frustum)
      // The surface is attached after the buildings. If it is entirely
      // occluded, neither the opaque copy nor the far bank is sampled.
      if (!water?.parent || water.name !== 'campus-water') water = scene.getObjectByName('campus-water')
      mirror = reflection ?? undefined
      if (water?.visible && !surface.some(directView)) {
        water.visible = false
        hidden.push(water)
        mirror = undefined
      }
      if (mirror) mirror.switchView = switchView
      const detail = view === 'detail'
      for (const batch of detail ? movingTiles : tiled) {
        if (!batch.mesh.visible || !batch.mesh.parent?.visible) continue
        using.push(batch)
        // Some of these details sit inside open entrances of the
        // buildings used as blockers. Only test them against the lens.
        batch.select(batch.mesh.parent.name.startsWith('recesses-') ? inFrustum : directView)
      }
      for (const [source, filter] of detail ? movingBatches : instances) {
        if (!filter(eitherView, visibleSphere, pv)) continue
        source.visible = false
        hidden.push(source)
      }
      for (const { mesh, box, tree } of detail ? movingStatics : statics) {
        if (!mesh.visible) continue
        // The main camera uses the trunk to enable a whole library tree.
        // Preserve that frustum gate. A window, however, can see the crown
        // while the trunk lies behind the glass clip plane or a wall.
        if (mesh.children.length && view === 'window') continue
        const direct = mesh.children.length ? inFrustum(box) && (!tree || inView(tree)) : directView(box)
        if (mirror) {
          // Match the original trunk frustum gate in the reflected camera
          // too. The expanded crown is only for testing opaque blockers.
          const reflected = mirror.intersectsBox(box)
          if (direct && !reflected) onlyEye.push(mesh)
          if (!direct && reflected) onlyLake.push(mesh)
        }
        if (!direct) {
          mesh.visible = false
          hidden.push(mesh)
        }
      }
      return mirror
    },
    restore() {
      if (mirror) {
        mirror.switchView = undefined
        onlyLake.length = onlyEye.length = 0
        mirror = undefined
      }
      for (const batch of using) batch.restore()
      using.length = 0
      chunks.visible = false
      for (const mesh of hidden) mesh.visible = true
      hidden.length = 0
    },
  }
}
