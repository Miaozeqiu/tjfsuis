import * as T from 'three'
import { barkRelief } from './bark'
import { rootAngle, rootCount } from './treeForm'
import { veinUv } from './leafSurface'
import { Parts } from '../binhai3d/vehicleParts'
import { streetHeight } from '../binhai3d/roads'
import type { TreeSite } from '../binhai3d/scenery'
import type { lawnField } from './lawn'

// Low ridges taper below the soil. Each radius meanders independently
// from the trunk flare. Their top halves share the bark UV scale.
function rootFan() {
  const position: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    color: number[] = []
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * Math.PI) / 7 + 0.16 * Math.sin(i * 51.32)
    const length = 0.614 + 0.241 * Math.sin(i * 4.57)
    for (let k = 0; k <= 6; k++) {
      const t = k / 6,
        r = 0.092 + length * t
      const side = 0.125 * Math.sin(7 * t + i * 3) * t,
        half = (0.122 + 0.025 * Math.sin(i * 3.64)) * (1 - 0.83 * t)
      const high = (0.284 + 0.084 * Math.cos(i * 2.8)) * (1 - t) ** 3 + 0.043 * (1 - t)
      for (let j = 0; j <= 4; j++) {
        const turn = (Math.PI * j) / 4,
          u = side + Math.cos(turn) * half
        const y = Math.sin(turn) * high - 0.019
        const id = position.length / 3
        position.push(Math.cos(a) * r + Math.sin(a) * u, y, Math.sin(a) * r - Math.cos(a) * u)
        color.push(0.72 + 0.8 * high, 0.68 + 0.8 * high, 0.63 + 0.8 * high)
        uv.push(i * 0.32 + j * half * 0.67, r * 0.97)
        if (k && j) index.push(id - 6, id - 5, id, id - 6, id, id - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// The lakeside trees are wider than the planting strip beside the path.
// Give each ridge its own run into the soil, without reducing the height
// of the whole collar to fit the shortest side.
function ridge() {
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    color: number[] = []
  const edges = 9
  for (let step = 0; step <= 16; step++) {
    const t = step / 16
    const crest = 0.284 * (1 - t) ** 4.92 + (0.052 + 0.019 * Math.cos(15.4 * t)) * (1 - t)
    const width = (0.139 + 0.015 * Math.sin(t * Math.PI * 3)) * (1 - t * 0.95)
    const turn = t * t * (0.117 * Math.sin(t * 7.6) + 0.052 * Math.cos(t * 18))
    for (let i = 0; i <= edges; i++) {
      const v = (i * Math.PI) / edges
      const slope = Math.sin(v) ** 1.63
      const offset = Math.cos(v) * width + 0.014 * slope * Math.sin(9 * t)
      const light = (0.225 + 0.51 * slope) * (0.58 + 0.39 * T.MathUtils.smoothstep(t, 0.13, 0.49))
      const k = pos.length / 3
      pos.push(t, crest * slope - 0.013, turn + offset)
      uv.push(i * 0.025 + 0.053 * turn, t * 0.8)
      color.push(light * 0.94, light, light * 0.89)
      if (step && i) index.push(k - edges - 2, k - edges - 1, k, k - edges - 2, k, k - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Fallen leaves curve on either side of the midrib. Use physical, two-sided
// triangles so they can sit on top of the earth without an alpha fringe.
function litter(detailed: boolean) {
  const pos: number[] = [],
    color: number[] = [],
    ribs: number[] = [],
    index: number[] = []
  let seed = 623
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 49; i++) {
    const a = rand() * Math.PI * 2,
      r = 0.26 + rand() ** 1.57 * 1.64
    const x = r * Math.sin(a),
      z = r * Math.cos(a)
    const yaw = rand() * Math.PI * 2,
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    const w = 0.012 + rand() * 0.018,
      l = 0.06 + rand() * 0.066
    const tone = new T.Color(
      ['#906337', '#987544', '#b7984f', '#61402d', '#a9713e', '#69653a'][i % 6],
    ).multiplyScalar(0.71 + rand() * 0.74)
    const rows = detailed ? 7 : 4
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      for (const side of [-1, 0, 1]) {
        const f = pos.length / 3
        const twist = detailed ? 0.18 * Math.sin(i * 22.38 + t * 4.55) : 0
        const u = l * (t - 0.5),
          v = w * side * (0.028 + Math.sin(t * Math.PI)) * (1.47 - t + twist * side)
        if (detailed) ribs.push(side, t, i * 0.371)
        pos.push(
          x + c * u + s * v,
          0.006 + 0.011 * t * t + 0.009 * Math.abs(side) * Math.sin(Math.PI * t) + twist * v,
          z - s * u + c * v,
        )
        const amount = detailed ? 0.84 + 0.19 * t + twist : side === 0 ? 0.67 : side === 1 ? 0.93 : 1.16
        color.push(tone.r * amount, tone.g * amount, tone.b * amount)
        if (j && side > -1) index.push(f - 4, f - 1, f, f - 4, f, f - 3)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  if (detailed) g.setAttribute('rib', new T.Float32BufferAttribute(ribs, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// A fallen blade is dry and opaque but retains its vascular relief.
function litterMaterial(veins?: T.Texture) {
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, normalMap: veins ?? null })
  if (!veins) return mat
  mat.userData.grove = true
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 rib;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + veinUv)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec3 dry=texture2D(normalMap,vNormalMapUv).rgb;
        diffuseColor.rgb*=.89+.66*dry.b;
      `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
        vec2 slope=(dry.xy*2.-1.)*normalScale;
        normal=normalize(tbn*vec3(slope,sqrt(max(.05,1.-dot(slope,slope)))));
      `,
      )
  }
  return mat
}

// Two matching cast-iron halves have a round opening, drainage slots
// and a narrow stone edge. All the paved sites share a single draw.
function treeGrate() {
  const g = new Parts()
  for (const side of [-1, 1]) {
    g.box(0, 0.017, side * 0.609, 1.296, 0.05, 0.09, '#958d81', 0.009)
    g.box(side * 0.609, 0.017, 0, 0.09, 0.05, 1.124, '#aaa293', 0.009)
    g.box(0, 0.021, side * 0.55, 1.12, 0.028, 0.025, '#373c39')
    g.box(side * 0.55, 0.021, 0, 0.025, 0.028, 1.08, '#373c39')
    for (let j = -11; j <= 11; j++) {
      const x = j * 0.0465
      const inner = Math.sqrt(Math.max(0, 0.324 ** 2 - x ** 2))
      const far = 0.537
      g.box(x, 0.02, (side * (far + inner)) / 2, 0.031, 0.025, far - inner, '#48504a')
    }
    for (const x of [-0.5, 0.5]) {
      g.add(new T.CylinderGeometry(0.016, 0.018, 0.008, 6).translate(x, 0.034, side * 0.495), '#81857a')
    }
  }
  g.add(new T.TorusGeometry(0.326, 0.014, 6, 48).rotateX(Math.PI / 2).translate(0, 0.022, 0), '#393d38')
  return g.geometry()
}

export function rootBeds(
  scene: T.Scene,
  maps: Record<string, T.Texture>,
  sites: TreeSite[],
  lawn: ReturnType<typeof lawnField>,
  city: boolean,
  topiaries: T.Matrix4[] = [],
) {
  const pose = new T.Object3D()
  function make(name: string, geo: T.BufferGeometry, material: T.Material, copies = 1, extra = 0) {
    const mesh = new T.InstancedMesh(geo, material, sites.length * copies + extra)
    mesh.name = name
    mesh.count = 0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  const roots = make(
    'buttress-roots',
    city ? rootFan() : ridge(),
    new T.MeshStandardMaterial({
      map: maps.bark,
      normalMap: maps.barkNormal,
      normalScale: new T.Vector2().setScalar(city ? 0.51 : maps.barkArm ? 0.88 : 0.7),
      roughnessMap: maps.barkArm ?? null,
      aoMap: maps.barkArm ?? null,
      roughness: maps.barkArm ? 0.94 : 0.92,
      vertexColors: true,
      side: T.DoubleSide,
      envMapIntensity: 0.42,
    }),
    city ? 1 : rootCount,
  )
  roots.material.userData.grove = true
  roots.castShadow = !city
  if (roots.material instanceof T.MeshStandardMaterial) barkRelief(roots.material, maps.barkHeight)
  const veins = city ? undefined : maps.veins
  const leaves = make('leaf-litter', litter(!!veins), litterMaterial(veins), 1, topiaries.length)
  const soil = make(
    'tree-pit-soil',
    new T.PlaneGeometry(1.089, 1.089),
    new T.MeshStandardMaterial({
      map: maps.soil,
      normalMap: maps.soilNormal,
      envMapIntensity: 0.42,
      roughness: 0.91,
    }),
    1,
    topiaries.length,
  )
  const grates = city
    ? undefined
    : make(
        'tree-pit-grate',
        treeGrate(),
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.22 }),
      )
  const layers = grates ? [roots, leaves, soil, grates] : [roots, leaves, soil]
  const bank = sites.flatMap((site) => {
    const { x, z, avenue } = site
    const boulevard = Math.abs(Math.abs(x) - 8.85) < 0.1 && z < -100
    const courts = x > -84 && x < -11 && z < -97 && z > -201
    const k = lawn.offset(x, z)
    const paved = !city && !site.treePit && (courts || boulevard) && !lawn.field[k]
    const lined = (city && avenue) || site.treePit === true || paved
    if (!lined && !(city ? lawn.clear(k) : lawn.field[k])) return []
    const girth = site.treePit ? 0.81 : lined ? 0.53 : T.MathUtils.clamp(site.width * 0.13, 0.68, 1.33)
    let r = girth
    // Keep litter away from paths without reading the GPU depth buffer.
    let spread = lined ? 0.24 : 1
    if (!lined) {
      for (let j = 0; j < 16; j++) {
        const theta = (j * Math.PI) / 8
        for (let d = 0.5; d <= 2.5; d += 0.25) {
          if (!lawn.field[lawn.offset(x + d * Math.cos(theta), z + d * Math.sin(theta))]) {
            r = Math.min(r, d - 0.35)
            spread = Math.min(spread, (d - 0.35) / 2)
            break
          }
        }
      }
    }
    const ridges = []
    if (!city) {
      for (let j = 0; j < rootCount; j++) {
        const phase = site.angle * 3.2 + j * 4.37
        const angle = (site.form?.azimuth ?? site.angle) + rootAngle(j) + 0.039 * Math.cos(phase)
        let run = girth * (0.93 + 0.253 * Math.sin(phase))
        const c = Math.cos(angle),
          s = Math.sin(angle)
        if (!lined) {
          for (let d = 0.32; d < run + 0.19; d += 0.12) {
            if (!lawn.field[lawn.offset(x + d * c, z - d * s)]) {
              run = Math.min(run, d - 0.17)
              break
            }
          }
        }
        if (run < 0.31) continue
        const thickness = girth * (0.87 + 0.32 * Math.cos(phase))
        ridges.push({ angle, run, thickness })
      }
    }
    const y = site.treePit ? 0.165 : paved ? streetHeight(x, z) + 0.005 : lined ? 0.181 : city ? 0.138 : 0
    return [{ site, r, spread, lined, paved, y, ridges }]
  })
  const last = new T.Vector3(Infinity, Infinity, Infinity)
  return (eye: T.Vector3) => {
    if (last.distanceToSquared(eye) < 0.36) return
    last.copy(eye)
    for (const mesh of layers) mesh.count = 0
    // Use the tree-pit batches without giving the library shrubs the
    // grates, buttresses or collision radius of a full-grown tree.
    for (const crown of topiaries) {
      const x = crown.elements[12], z = crown.elements[14]
      const range = Math.hypot(eye.x - x, eye.z - z, eye.y)
      if (range >= 36) continue
      pose.position.set(x, 0.036, z)
      pose.rotation.set(-Math.PI / 2, 0, Math.round(x) * Math.PI / 2)
      pose.scale.setScalar(1)
      pose.updateMatrix()
      soil.setMatrixAt(soil.count++, pose.matrix)
      if (range > 16) continue
      pose.rotation.set(0, x, 0)
      pose.scale.set(0.256, 0.56, 0.256)
      pose.updateMatrix()
      leaves.setMatrixAt(leaves.count++, pose.matrix)
    }
    for (const {
      site: { x, z, angle, treePit },
      r,
      spread,
      lined,
      paved,
      y,
      ridges,
    } of bank) {
      const range = Math.hypot(eye.x - x, eye.z - z, eye.y)
      if (range >= 36) continue
      pose.position.set(x, y, z)
      if (paved && grates) {
        pose.rotation.set(0, 0, 0)
        pose.scale.setScalar(1)
        pose.updateMatrix()
        grates.setMatrixAt(grates.count++, pose.matrix)
      }
      if (lined) {
        pose.rotation.set(-Math.PI / 2, 0, 0)
        pose.scale.setScalar(treePit ? 1.24 : paved ? 1.05 : 1)
        pose.updateMatrix()
        soil.setMatrixAt(soil.count++, pose.matrix)
      }
      if ((city && r < 0.38) || range >= 26) continue
      const visible = 1 - T.MathUtils.smoothstep(range, 18, 26)
      if (city) {
        pose.rotation.set(0, angle, 0)
        pose.scale.set(r, r * visible, r)
        pose.updateMatrix()
        roots.setMatrixAt(roots.count++, pose.matrix)
      } else {
        for (const ridge of ridges) {
          pose.rotation.set(0, ridge.angle, 0)
          pose.scale.set(ridge.run, ridge.thickness * visible, ridge.thickness)
          pose.updateMatrix()
          roots.setMatrixAt(roots.count++, pose.matrix)
        }
      }
      if (spread < 0.21 || range > 16) continue
      pose.rotation.set(0, angle, 0)
      pose.scale.set(spread, 1, spread)
      pose.updateMatrix()
      leaves.setMatrixAt(leaves.count++, pose.matrix)
    }
    for (const mesh of layers) {
      if (!mesh.count) continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
