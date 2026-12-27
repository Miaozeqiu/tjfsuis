import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { XYZ } from './model'

export type Loop = XYZ[]
type Ring = { points: Loop; tint: string }
const half = Math.PI / 2

// Counterclockwise in the local XY plane. Matching corner samples let a
// sill, a gasket and a curved window share precisely the same opening.
export function rectangle(
  w: number,
  h: number,
  r: number,
  steps: number,
  point: (u: number, v: number) => XYZ,
) {
  const ring: Loop = []
  for (let q = 0; q < 4; q++) {
    const x = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r)
    const y = (q < 2 ? 1 : -1) * (h / 2 - r)
    for (let i = 0; i <= steps; i++) {
      const a = half * (q + i / steps)
      ring.push(point(x + r * Math.cos(a), y + r * Math.sin(a)))
    }
  }
  return ring
}

// Index the parts once, in the local frame. The shell, lenses and four
// wheels can use different finishes without a draw call per tiny fitting.
export class Parts {
  private shapes: T.BufferGeometry[] = []

  add(g: T.BufferGeometry, tint: string, gloss = 0.25) {
    const n = g.attributes.position.count
    g.deleteAttribute('uv')
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i))
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.color) {
      const c = new T.Color(tint)
      const colors = new Float32Array(3 * n)
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
      g.setAttribute('color', new T.BufferAttribute(colors, 3))
    }
    g.setAttribute('gloss', new T.BufferAttribute(new Float32Array(n).fill(gloss), 1))
    this.shapes.push(g)
  }

  // Connect profiles in order. Use separate end faces to keep hard rims
  // straight, even when a panel is several metres long and only mm thick.
  loft(rows: Ring[], gloss: number, caps: boolean | 'top' = true) {
    const points: number[] = [],
      colors: number[] = [],
      indices: number[] = []
    const count = rows[0].points.length
    function face(i: number, j: number, k: number) {
      indices.push(i, j, k)
    }
    function vertices({ points: ring, tint }: Ring) {
      const c = new T.Color(tint)
      for (const point of ring) {
        points.push(...point)
        colors.push(c.r, c.g, c.b)
      }
    }
    for (const [i, row] of rows.entries()) {
      vertices(row)
      if (!i) continue
      const start = (i - 1) * count
      for (let j = 0; j < count; j++) {
        const a = start + j,
          b = start + ((j + 1) % count)
        face(a, b, a + count)
        face(a + count, b, b + count)
      }
    }
    if (caps) {
      for (const i of caps === 'top' ? [rows.length - 1] : [0, rows.length - 1]) {
        const base = points.length / 3
        vertices(rows[i])
        for (let j = 1; j < count - 1; j++) {
          if (i) face(base, base + j, base + j + 1)
          else face(base, base + j + 1, base + j)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(indices)
    this.add(g, '', gloss)
    return g
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: string,
    r = 0,
    gloss = 0.25,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const rotation = new T.Euler(rx, ry, rz, 'YXZ')
    if (!r) {
      this.add(
        new T.BoxGeometry(w, h, d)
          .applyQuaternion(new T.Quaternion().setFromEuler(rotation))
          .translate(x, y, z),
        tint,
        gloss,
      )
      return
    }
    // Extrude along the shortest axis so even a thin trim piece can have
    // a large radius in its face and a small rolled edge in depth.
    const alongY = h <= d && h <= w
    const alongX = !alongY && w < d
    const a = alongX ? d : w,
      b = alongY ? d : h,
      l = alongY ? h : alongX ? w : d
    r = Math.min(r, 0.499 * a, 0.499 * b)
    const bevel = Math.min(0.78 * r, l * 0.44)
    const v = new T.Vector3()
    const q = new T.Quaternion().setFromEuler(rotation)
    this.loft(
      [
        [-l / 2, bevel],
        [-l / 2 + bevel, 0],
        [l / 2 - bevel, 0],
        [l / 2, bevel],
      ].map(([depth, inset]) => ({
        tint,
        points: rectangle(a - 2 * inset, b - 2 * inset, r - inset, r > 0.06 ? 4 : 2, (u, t) => {
          if (alongY) v.set(u, depth, -t)
          else if (alongX) v.set(depth, t, -u)
          else v.set(u, t, depth)
          v.applyQuaternion(q)
          return [v.x + x, v.y + y, v.z + z]
        }),
      })),
      gloss,
    )
  }

  rod(a: XYZ, b: XYZ, r: number, tint: string, gloss = 0.3, segments = 8) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const axis = end.clone().sub(start)
    const g = new T.CylinderGeometry(r, r, axis.length(), segments)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    this.add(g.translate(...start.lerp(end, 0.5).toArray()), tint, gloss)
  }

  // Turning a profile is cheaper and smoother than stacking many cylinders.
  lathe(
    axis: 'x' | 'z',
    x: number,
    y: number,
    z: number,
    profile: [number, number, string][],
    gloss: number,
    segments = 24,
    caps = true,
  ) {
    this.loft(
      profile.map(([depth, radius, tint]) => {
        const points: Loop = []
        for (let j = 0; j < segments; j++) {
          const a = (Math.PI * 2 * j) / segments
          const u = Math.cos(a) * radius,
            v = Math.sin(a) * radius
          points.push(axis === 'x' ? [x + depth, y + u, z + v] : [x + u, y + v, z + depth])
        }
        return { points, tint }
      }),
      gloss,
      caps,
    )
  }

  geometry() {
    return mergeGeometries(this.shapes)
  }

  // Share the shell's position buffer with the moving shadow. Filter whole
  // fittings, never individual triangles, to keep the panel surfaces intact.
  silhouette(merged: T.BufferGeometry, minArea: number) {
    const span = new T.Vector3()
    const indices: number[] = []
    let offset = 0
    for (const g of this.shapes) {
      g.computeBoundingBox()
      const { x, y, z } = g.boundingBox!.getSize(span)
      const count = g.index!.count
      if (Math.max(x * y, x * z, y * z) >= minArea) {
        for (let j = offset; j < offset + count; j++) indices.push(merged.index!.getX(j))
      }
      offset += count
    }
    const shell = new T.BufferGeometry()
    shell.setAttribute('position', merged.attributes.position)
    shell.setIndex(indices)
    return shell
  }

  mesh(parent: T.Object3D, name: string, material: T.Material) {
    const mesh = new T.Mesh(this.geometry(), material)
    mesh.name = name
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
}

// A broad sky highlight along convex shoulders plus a small specular lobe
// from the campus sun. Rubber and canvas carry virtually no clear coat.
export function enamel() {
  const mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 37, specular: 0x897965 })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float gloss; varying float coat;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncoat = gloss;')
    shader.fragmentShader =
      'varying float coat;\n' +
      shader.fragmentShader
        .replace(
          '#include <specularmap_fragment>',
          '#include <specularmap_fragment>\nspecularStrength *= coat;',
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 eye = normalize(vViewPosition);
        float rim = pow(1. - max(dot(normal,eye),0.),3.);
        float sky = dot(reflect(-eye,normal),viewMatrix[1].xyz);
        float horizon = smoothstep(-.15,.16,sky)*(1.-smoothstep(.16,.68,sky));
        float up = dot(normal,viewMatrix[1].xyz);
        outgoingLight += diffuseColor.rgb * (.10 + .06 * clamp(up,0.,1.));
        outgoingLight += coat * (vec3(.067,.092,.125)*horizon + rim*vec3(.37,.40,.45)) * smoothstep(-.7,.22,up);
        #include <opaque_fragment>
      `,
        )
  }
  return mat
}
