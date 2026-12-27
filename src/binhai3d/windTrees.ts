import * as T from 'three'
import { leafCards, leafPrint, type Habit } from '../vegetation/crown'
import { branchMotion, crownMaterial } from '../vegetation/trees'
import { distantMaterial, treePortrait } from '../vegetation/distance'
import type { Wind } from '../vegetation/wind'
import type { Model } from './model'
import { clearSightline, markLeafCoverage } from './grove'

type AvenueTree = Exclude<Habit, 'garden'>
type GroveMesh = T.InstancedMesh<T.BufferGeometry, T.MeshLambertMaterial>
const trees = ['round', 'poplar', 'wide'] as const

// Interleave both silhouettes through the transition. Use the main eye
// for the reflection pass too, so it samples the same set of trees.
const fadeStart = 82, fadeEnd = 100
function treeTransition(material: T.Material, eye: T.Vector3, far = false) {
  const patch = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + (far ? ':to-card' : ':to-crown')
  material.onBeforeCompile = (shader, renderer) => {
    patch.call(material, shader, renderer)
    shader.uniforms.detailEye = { value: eye }
    const coverage = 'varying float cardCoverage;\n'
    shader.vertexShader = coverage + 'uniform vec3 detailEye;\n' + shader.vertexShader.replace(
      '#include <clipping_planes_vertex>',
      `#include <clipping_planes_vertex>
      float treeDistance=distance((modelMatrix*instanceMatrix[3]).xyz,detailEye);
      cardCoverage=smoothstep(${fadeStart}.0,${fadeEnd}.0,treeDistance);`,
    )
    shader.fragmentShader = coverage + shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      float mask=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(mask ${far ? '>=' : '<'} cardCoverage) discard;`,
    )
  }
}

function avenue(world: Model, renderer: T.WebGLRenderer, wind: Wind, atlas: T.Texture, habit: AvenueTree) {
  const prefix = 'grove-' + habit + '-'
  const rows = world.scene.children.filter(
    (mesh): mesh is GroveMesh => mesh instanceof T.InstancedMesh && mesh.name.startsWith(prefix),
  )
  const leaves = rows.filter((m) => m.name === prefix + 'leaves')
  const trunks = rows.filter((m) => m.name === prefix + 'wood')
  if (!leaves.length || !trunks.length) return
  const wood = trunks[0]
  const portrait = treePortrait(renderer, atlas, wind, habit, wood.geometry)
  const canopy = treePortrait(renderer, atlas, wind, habit, wood.geometry, true)
  const crown = leafCards(habit)
  const mat = crownMaterial(atlas, wind, true)
  markLeafCoverage(mat)
  crown.computeBoundingBox()
  const box = crown.boundingBox!
  const span = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)
  clearSightline(mat, world.grove!.subject, new T.Vector3(span, box.min.y, box.max.y))
  branchMotion(wood.material, wind)

  // Keep all root transforms and their colours, including the narrower
  // trees by the grandstand. Repartition only on crossing a distance band.
  const sites: { root: T.Matrix4; tint: T.Color; level: number }[] = []
  for (const row of leaves) {
    for (let i = 0; i < row.count; i++) {
      const root = new T.Matrix4(),
        tint = new T.Color()
      row.getMatrixAt(i, root)
      row.getColorAt(i, tint)
      sites.push({ root, tint, level: -1 })
    }
  }
  const flowers = rows.find((m) => m.name === prefix + 'flowers')
  const orchard: { root: T.Matrix4; tint: T.Color }[] = []
  if (flowers) {
    for (let i = 0; i < flowers.count; i++) {
      const root = new T.Matrix4(),
        tint = new T.Color()
      flowers.getMatrixAt(i, root)
      flowers.getColorAt(i, tint)
      orchard.push({ root, tint })
    }
    branchMotion(flowers.material, wind)
    flowers.frustumCulled = false
  }
  const near = new T.InstancedMesh(crown, mat, sites.length)
  const branch = new T.InstancedMesh(wood.geometry, wood.material, sites.length)
  // The capture covers [-4.6,4.6] m around y=4.14 in tree space.
  const far = new T.InstancedMesh(
    new T.PlaneGeometry(9.2, 9.2).translate(0, 4.14, 0),
    distantMaterial(portrait.texture, true, canopy.texture),
    sites.length,
  )
  near.name = prefix + 'leaves'
  branch.name = prefix + 'wood'
  far.name = prefix + 'billboard'
  near.castShadow = branch.castShadow = true
  near.receiveShadow = branch.receiveShadow = true
  near.frustumCulled = branch.frustumCulled = far.frustumCulled = false
  for (const mesh of [...trunks, ...leaves]) {
    mesh.removeFromParent()
    mesh.dispose()
  }
  leaves[0].geometry.dispose()
  leaves[0].material.dispose()
  world.scene.add(near, branch, far)

  const detailEye = new T.Vector3()
  treeTransition(mat, detailEye)
  treeTransition(wood.material, detailEye)
  treeTransition(far.material, detailEye, true)
  if (flowers) treeTransition(flowers.material, detailEye)
  let first = true
  const last = new T.Vector3(Infinity, 0, 0)
  function update(eye: T.Vector3) {
    detailEye.copy(eye)
    if (last.distanceToSquared(eye) < 1) return
    last.copy(eye)
    const distance2 = (root: T.Matrix4) =>
      (root.elements[12] - eye.x) ** 2 + (root.elements[13] - eye.y) ** 2 + (root.elements[14] - eye.z) ** 2
    let changed = first
    for (const site of sites) {
      // One metre of slack covers the movement since the last partition.
      const d = distance2(site.root)
      const level = d < (fadeStart - 1) ** 2 ? 0 : d > (fadeEnd + 1) ** 2 ? 2 : 1
      if (level !== site.level) {
        changed = true
        site.level = level
      }
    }
    if (!changed) return
    first = false
    let a = 0,
      b = 0
    for (const { root, tint, level } of sites) {
      if (level !== 2) {
        branch.setMatrixAt(a, root)
        near.setMatrixAt(a, root)
        near.setColorAt(a++, tint)
      }
      if (level !== 0) {
        far.setMatrixAt(b, root)
        far.setColorAt(b++, tint)
      }
    }
    near.count = branch.count = a
    far.count = b
    if (flowers) {
      let n = 0
      for (const { root, tint } of orchard)
        if (distance2(root) < (fadeEnd + 1) ** 2) {
          flowers.setMatrixAt(n, root)
          flowers.setColorAt(n++, tint)
        }
      flowers.count = n
      flowers.instanceMatrix.needsUpdate = true
      if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true
    }
    for (const mesh of [near, branch, far]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
  return { portrait, canopy, update }
}

export function windTrees(world: Model, renderer: T.WebGLRenderer, wind: Wind) {
  const atlas = leafPrint()
  const rows = trees.map((habit) => avenue(world, renderer, wind, atlas, habit))
  const seen = new Set<T.Material>()
  for (const mesh of world.scene.children) {
    if (!(mesh instanceof T.InstancedMesh) || seen.has(mesh.material)) continue
    if (mesh.name.startsWith('grove-willow-')) {
      // Preserve the weeping fringe along the lake.
      branchMotion(mesh.material, wind)
      seen.add(mesh.material)
    }
    if (mesh.name === 'distant-trees' && rows[0]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh.geometry = new T.PlaneGeometry(2.34, 2.21)
      mesh.material = distantMaterial(rows[0].portrait.texture, true)
      mesh.computeBoundingSphere()
    }
  }
  return {
    atlas,
    update(eye: T.Vector3) {
      for (const row of rows) row?.update(eye)
    },
    dispose() {
      for (const row of rows) {
        row?.portrait.dispose()
        row?.canopy.dispose()
      }
      atlas.dispose()
    },
  }
}
