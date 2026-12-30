import type { MobileBudget } from './mobile'
import * as T from 'three'
import { innerShoots } from './branchlets'
import { type Garden, shrubForm } from './shrubForm'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// A slightly lobed, closed volume underneath the branches. The squarish
// shoulders meet along a long hedge, but the narrow lower skirt leaves
// irregular openings between adjacent stools when viewed from the path.
function privetCore(mobile: boolean) {
  const g = new T.IcosahedronGeometry(1, mobile ? 1 : 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const s = (x ** 4 + y ** 4 + z ** 4) ** -0.25
    const rib = Math.sin(8.3 * z + 3.4 * x) * Math.cos(3.1 * y - 2.4 * x)
    p.setXYZ(
      i,
      x * s * (0.432 + 0.043 * rib + 0.072 * y),
      0.47 + 0.423 * s * y + (0.052 - 0.034 * y) * rib,
      z * s * 0.597,
    )
  }
  return g
}

// Keep coarse mass in the sun map even after the last sprays recede.
function innerLeaves(map: T.Texture, recessed: boolean) {
  const mat = new T.MeshLambertMaterial({ map })
  mat.customProgramCacheKey = () => (recessed ? 'privet-shade' : 'privet-inner')
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec4 privetPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       privetPoint = vec4((instanceMatrix * vec4(position,1.)).xyz,position.y);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal = normalize(normal + mat3(viewMatrix)*vec3(0.,.42,0.));',
      )
      .replace(
        '#include <map_pars_fragment>',
        `
      #include <map_pars_fragment>
      varying vec4 privetPoint;
      vec3 foliageLayer(vec3 base, vec2 st) {
        vec4 leaf = textureGrad(map,fract(st),dFdx(st),dFdy(st));
        return mix(base,leaf.rgb,leaf.a);
      }
    `,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 pH = privetPoint.xyz;
       ${
         recessed
           ? innerShoots('map', 'pH')
           : `
       vec3 leaves = foliageLayer(vec3(.035,.075,.017),vec2(pH.x+pH.z,pH.y-.72*pH.z)*2.91);
       leaves = mix(leaves,foliageLayer(leaves,vec2(pH.z-.83*pH.x,pH.y+.75*pH.x)*2.47),.76);
       leaves = mix(leaves,foliageLayer(leaves,vec2(pH.x-.6*pH.y,pH.z+.82*pH.y)*3.13),.66);`
       }
       float growth = .84 + .12*sin(pH.x*4.7+pH.z*3.8) + .09*cos(pH.z*8.-pH.x*2.5);
       ${
         recessed
           ? `
       float under=1.-smoothstep(6.,22.,distance(cameraPosition,pH));
       float pocket=.5+.5*sin(pH.x*7.3+pH.y*6.4+2.5*sin(pH.z*3.84));
       leaves*=mix(vec3(1.),vec3(.83,.85,.87)*(.81+.41*pocket),under);`
           : ''
       }
       diffuseColor.rgb *= leaves * vec3(1.04,.91,.85)*growth*(.54+.53*privetPoint.w);`,
      )
  }
  return mat
}

// Sample the shoulders, sides and crown of a clipped metre of foliage.
// Tilt shoots independently of the smooth lighting normal, so back faces
// never turn into black patches when viewed from below or across the path.
function sprigs(count: number, round = false) {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  let seed = 987 + count
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sky = new T.Vector3(0, 1, 0)
  for (let i = 0; i < count; i++) {
    const center = new T.Vector3(),
      dir = new T.Vector3()
    if (round) {
      const y = (2 * (i + 0.5)) / count - 1,
        r = Math.sqrt(1 - y * y)
      dir.set(r * Math.cos(i * 2.4), y, r * Math.sin(i * 2.4))
      center.copy(dir).multiplyScalar(0.46)
      center.y += 0.5
    } else {
      const face = i % 12
      if (face < 4) center.set(0.92 * (rand() - 0.5), 0.94, rand() - 0.5)
      else if (face < 10) center.set(i % 2 ? 0.47 : -0.47, 0.104 + 0.84 * rand(), rand() - 0.5)
      else center.set(0.92 * (rand() - 0.5), 0.104 + 0.84 * rand(), i % 2 ? 0.57 : -0.57)
      const inner = center.clone().clamp(new T.Vector3(-0.31, 0.21, -0.5), new T.Vector3(0.31, 0.78, 0.5))
      dir.subVectors(center, inner).normalize()
      center.copy(inner).addScaledVector(dir, 0.16)
    }
    const right = new T.Vector3(dir.z, 0, -dir.x)
    if (!right.lengthSq()) right.set(1, 0, 0)
    right.normalize().applyAxisAngle(dir, (rand() - 0.5) * (dir.y > 0.85 ? 6.28 : 2.64))
    const up = new T.Vector3().crossVectors(dir, right)
    if (i % 5 === 2) up.negate()
    up.addScaledVector(dir, 0.09 + rand() * 0.85).normalize()
    const size = (round ? 0.23 : 0.34) + rand() * 0.139
    right.multiplyScalar(size * (0.74 + rand() * 0.26))
    up.multiplyScalar(size)
    center.addScaledVector(dir, rand() * 0.071 - 0.015)
    const tone = 0.62 + 0.51 * rand()
    const base = position.length / 3
    for (const t of [0, 0.5, 1]) {
      for (const s of [-0.5, 0.5]) {
        const v = center
          .clone()
          .addScaledVector(right, s)
          .addScaledVector(up, t - 0.54)
        v.addScaledVector(dir, -0.13 * size * Math.abs(t - 0.5))
        if (!round) v.y = Math.max(0.027, v.y)
        const n = dir
          .clone()
          .addScaledVector(sky, 0.54)
          .addScaledVector(right, s * 1.34)
          .addScaledVector(up, t - 0.5)
          .normalize()
        position.push(v.x, v.y, v.z)
        normal.push(n.x, n.y, n.z)
        uv.push(s + 0.5, t)
        const light = tone * (0.51 + 0.48 * v.y) * (0.6 + 0.46 * t)
        color.push(light * 1.08, light * 0.92, light * 0.85)
      }
      if (t) {
        const k = base + 4 * t
        indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
      }
    }
  }
  const g = new T.BufferGeometry()
  for (const [name, data] of Object.entries({ position, normal, uv, color }))
    g.setAttribute(name, new T.Float32BufferAttribute(data, name === 'uv' ? 2 : 3))
  g.setIndex(indices)
  return g
}

// Flowers above the flanking hedges of the square. A staggered spray
// replaces the oversized solid spheres used in the illustrated view.
function flowers() {
  const vertices: number[] = [],
    colors: number[] = [],
    idx: number[] = []
  const add = (x: number, y: number, z: number, r: number, g: number, b: number) => {
    vertices.push(x, y, z)
    colors.push(r, g, b)
    return colors.length / 3 - 1
  }
  for (let k = 0; k < 4; k++) {
    const x = 0.103 * Math.cos(k * 2.38),
      z = 0.101 * Math.sin(k * 2.38),
      y = 0.22 + 0.069 * Math.sin(k * 3.8)
    const stem = add(0, 0, 0, 0.14, 0.35, 0.038)
    add(0.009, 0, 0.012, 0.14, 0.35, 0.038)
    add(x, y, z, 0.17, 0.4, 0.058)
    add(x + 0.007, y, z + 0.006, 0.13, 0.34, 0.062)
    idx.push(stem, stem + 1, stem + 2, stem + 2, stem + 1, stem + 3)
    const center = add(x, y, z, 0.72, 0.274, 0.015)
    for (let j = 0; j < 9; j++) {
      const a = (j * 2 * Math.PI) / 9,
        r = 0.038 + 0.012 * Math.cos(j * 7 + k)
      const at = (d: number, h: number, size: number) => {
        const u = r * size * Math.sin(a + d),
          v = r * size * Math.cos(a + d)
        return add(x + u, y + h + 0.43 * v * Math.sin(k * 3) + 0.26 * u, z + v, 1, 0.51 + 0.25 * size, 0.27)
      }
      const p = at(-0.43, 0.011, 0.57),
        q = at(0, 0.017, 1),
        t = at(0.43, 0.011, 0.57)
      idx.push(center, p, q, center, q, t)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export function clippedHedges(map: T.Texture, garden?: Garden, budget?: MobileBudget) {
  const density = garden?.density ?? (budget?.lite ? 0.4 : budget ? 0.65 : 1)
  const tiles = new Map<number, T.Matrix4[]>()
  const cores = new Map<T.Matrix4[], { mesh: T.InstancedMesh; recess: Float32Array }>()
  function add(x: number, z: number, w: number, h: number, d: number, angle = 0, curved = false, base = 0) {
    if (!curved && w > d) {
      ;[w, d] = [d, w]
      angle += Math.PI / 2
    }
    const n = Math.ceil(d)
    // Stagger the cuts without opening gaps or moving either endpoint.
    let start = -d / 2
    for (let j = 0; j < n; j++) {
      const jitter = j === n - 1 ? 0 : 0.105 * Math.sin(x * 30.91 + z * 2.37 + j * 8.1)
      const end = ((j + 1 + jitter) / n - 0.5) * d
      const delta = (start + end) * 0.5
      const u = x + Math.sin(angle) * delta,
        v = z + Math.cos(angle) * delta
      const key = Math.floor(u / 40) * 100 + Math.floor(v / 40)
      if (!tiles.has(key)) tiles.set(key, [])
      const m = new T.Matrix4().makeRotationY(angle + (Math.sin(u * 33 + v * 15) > 0 ? Math.PI : 0))
      m.scale(
        new T.Vector3(
          w * (1 + 0.022 * Math.sin(u * 3 + v * 7)),
          h * (1 + 0.034 * Math.sin(u * 123 + v * 32)),
          end - start,
        ),
      ).setPosition(u, base, v)
      tiles.get(key)!.push(m)
      if (garden && base < 0.08) garden.beds.push(m)
      start = end
    }
  }
  const crowns = garden?.crowns ?? []
  function topiary(x: number, z: number) {
    crowns.push(
      new T.Matrix4()
        .makeRotationY(x)
        .scale(new T.Vector3(1.19, 0.95, 1.16))
        .setPosition(x, 0.35, z),
    )
  }
  const beds: T.Matrix4[] = []
  function flower(x: number, y: number, z: number) {
    beds.push(
      new T.Matrix4()
        .makeRotationY(x * 23 + z * 4)
        .scale(new T.Vector3(1, 0.8 + (y - 0.95) * 1.46, 1))
        .setPosition(x, 0.731, z),
    )
  }
  let topiaryMesh: T.InstancedMesh | undefined
  const layers: { mesh: T.InstancedMesh; start: number; end: number }[] = []
  function finish(scene: T.Scene) {
    if (beds.length) {
      const mesh = new T.InstancedMesh(
        flowers(),
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
        beds.length,
      )
      mesh.name = 'plaza-flowers'
      mesh.receiveShadow = true
      beds.forEach((m, i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, new T.Color(1, 0.43 + 0.51 * (0.5 + 0.5 * Math.cos(i * 0.59)), 0.55))
      })
      scene.add(mesh)
      beds.length = 0
    }
    if (!tiles.size && !crowns.length) return
    const mat =
      garden?.leaves ??
      new T.MeshLambertMaterial({
        map,
        alphaTest: 0.4,
        vertexColors: true,
        side: T.DoubleSide,
        alphaToCoverage: true,
      })
    if (!garden) {
      mat.customProgramCacheKey = () => 'privet-shoots'
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n normal*=faceDirection;',
        )
      }
    }
    const batch = (g: T.BufferGeometry, list: T.Matrix4[], material = mat) => {
      const mesh = new T.InstancedMesh(g, material, list.length)
      if (garden && material === mat) {
        mesh.renderOrder = 6
        mesh.customDepthMaterial = garden.depth
      }
      mesh.name = material === mat ? 'hedge-shoots' : 'hedge-core'
      list.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.computeBoundingSphere()
      mesh.receiveShadow = true
      mesh.castShadow = material !== mat || !!garden
      scene.add(mesh)
      return mesh
    }
    if (tiles.size) {
      const core = garden
        ? privetCore(!!budget)
        : new RoundedBoxGeometry(0.89, 0.88, 1.19, budget ? 1 : 2, 0.127).translate(0, 0.46, 0)
      const inner = innerLeaves(garden?.leaves.map ?? map, !!garden)
      for (const list of tiles.values()) {
        const mesh = batch(core, list, inner)
        if (garden) {
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
          cores.set(list, { mesh, recess: new Float32Array(list.length) })
        }
      }
      // Retain a light fringe beyond the dense close-up layer.
      const all = Array.from(tiles.values()).flat()
      const shoots = garden && shrubForm('hedge', density)
      const detail = shoots?.detail ?? sprigs(Math.ceil(324 * density))
      const fringe = shoots?.fringe ?? sprigs(Math.ceil(108 * density))
      for (const [geometry, start, end] of [
        [detail, 10, 21],
        [fringe, 24, 44],
      ] as const) {
        const mesh = batch(geometry, all)
        if (geometry === detail) garden?.nearby.push(mesh)
        // Keep the cutout fringe as the shadow caster on smaller devices.
        if (budget && geometry === detail) mesh.castShadow = false
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.frustumCulled = false
        mesh.count = 0
        layers.push({ mesh, start, end })
      }
    }
    if (crowns.length) {
      const ball = garden ? shrubForm('ball', density).detail : sprigs(Math.ceil(244 * density), true)
      topiaryMesh = batch(ball, crowns)
      if (garden) {
        topiaryMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        garden.nearby.push(topiaryMesh)
      }
    }
  }
  const eye = new T.Vector3(Infinity, Infinity, Infinity)
  const point = new T.Vector3(),
    scale = new T.Vector3(),
    pose = new T.Matrix4()
  return {
    add,
    flower,
    topiary,
    finish,
    update(camera: T.Camera) {
      if (eye.distanceToSquared(camera.position) < 0.04) return
      eye.copy(camera.position)
      if (topiaryMesh && garden) {
        // Keep the centre fixed as individual crowns recede into their
        // solid cores. Opposite wings of the library can be 80 m apart.
        topiaryMesh.count = 0
        for (const m of crowns) {
          const d = point.setFromMatrixPosition(m).distanceTo(eye)
          if (d >= 34) continue
          const f = 1 - 0.48 * T.MathUtils.smoothstep(d, 17, 34)
          pose.copy(m).scale(scale.setScalar(f))
          pose.elements[13] += m.elements[5] * (1 - f) * 0.5
          topiaryMesh.setMatrixAt(topiaryMesh.count++, pose)
        }
        topiaryMesh.visible = topiaryMesh.count > 0
        if (topiaryMesh.visible) topiaryMesh.instanceMatrix.needsUpdate = true
      } else if (topiaryMesh) topiaryMesh.visible = topiaryMesh.boundingSphere!.distanceToPoint(eye) < 54
      // Ease the outer shoots back inside the evergreen core before culling.
      for (const { mesh } of layers) mesh.count = 0
      for (const list of tiles.values()) {
        const core = cores.get(list)
        let dirty = false
        for (let i = 0; i < list.length; i++) {
          const m = list[i]
          const distance = point.setFromMatrixPosition(m).distanceTo(eye)
          if (core) {
            // At walking distance open a skirt below the foliage and
            // expose its branches. Restore the full mass before the
            // leaves thin out, with the same matrix in the sun pass.
            const f = 1 - T.MathUtils.smoothstep(distance, 6, 21)
            if (Math.abs(f - core.recess[i]) > 0.004) {
              core.recess[i] = f
              pose.copy(m).scale(scale.set(1 - 0.34 * f, 1 - 0.4 * f, 1 - 0.14 * f))
              pose.elements[13] += m.elements[5] * 0.227 * f
              core.mesh.setMatrixAt(i, pose)
              dirty = true
            }
          }
          for (const { mesh, start, end } of layers) {
            if (distance >= end) continue
            const f = 1 - 0.38 * T.MathUtils.smoothstep(distance, start, end)
            mesh.setMatrixAt(mesh.count++, pose.copy(m).scale(scale.setScalar(f)))
          }
        }
        if (core && dirty) core.mesh.instanceMatrix.needsUpdate = true
      }
      for (const { mesh } of layers)
        if (mesh.count) {
          mesh.instanceMatrix.clearUpdateRanges()
          mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
          mesh.instanceMatrix.needsUpdate = true
        }
    },
  }
}
