import * as T from 'three'
import type { facadeSections } from './facadeSections'

export type Face = ReturnType<ReturnType<typeof facadeSections>['position']>
export type Maps = Record<string, T.Texture>

// Reproject a printed surface only. Use a subdivided patch for oblique
// photographs so the two triangles don't stretch opposite halves of text.
// Corners run clockwise on the source image, starting at the top left.
export function artwork(materials: Maps) {
  type Batch = { pos: number[]; coords: number[]; tri: number[] }
  const groups = new Map<string, Batch>()
  function at(x: number, z: number, yaw: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    return (
      key: string,
      u: number,
      y: number,
      d: number,
      w: number,
      h: number,
      source: number[],
      circle = false,
    ) => {
      const [l, t, r, b] = source
      const q = source.length === 4 ? [l, t, r, t, r, b, l, b] : source
      // Unit square to measured image quadrilateral. The third homogeneous
      // coordinate accounts for the van's far door being smaller in G05.
      const ax = q[2] - q[4],
        ay = q[3] - q[5],
        bx = q[6] - q[4],
        by = q[7] - q[5]
      const dx = q[0] - q[2] + q[4] - q[6],
        dy = q[1] - q[3] + q[5] - q[7]
      const det = ax * by - ay * bx
      const g = (dx * by - dy * bx) / det,
        lens = (dy * ax - dx * ay) / det
      const image = materials[key].image as HTMLImageElement
      const group = groups.get(key) ?? { pos: [], coords: [], tri: [] }
      groups.set(key, group)
      const { pos, coords, tri } = group
      const base = pos.length / 3
      function vertex(i: number, j: number) {
        const a = u + (i - 0.5) * w
        pos.push(x + c * a + s * d, y + (0.5 - j) * h, z - s * a + c * d)
        const sample = (k: number) =>
          ((1 - i - j) * q[k] + i * (1 + g) * q[k + 2] + j * (1 + lens) * q[k + 6]) / (1 + g * i + lens * j)
        coords.push(sample(0) / image.width, 1 - sample(1) / image.height)
      }
      if (circle) {
        vertex(0.5, 0.5)
        for (let k = 0; k <= 32; k++) {
          const a = (k * Math.PI) / 16
          vertex(0.5 + 0.5 * Math.cos(a), 0.5 - 0.5 * Math.sin(a))
          if (k) tri.push(base, base + k, base + k + 1)
        }
      } else {
        const n = source.length === 4 ? 1 : 8
        for (let j = 0; j <= n; j++)
          for (let i = 0; i <= n; i++) {
            const a = pos.length / 3
            vertex(i / n, j / n)
            if (i < n && j < n) tri.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2)
          }
      }
    }
  }
  function finish(scene: T.Scene) {
    for (const [key, { pos, coords, tri }] of groups) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
      g.setIndex(tri)
      g.computeVertexNormals()
      const screen = key === 'G06'
      const mat = new T.MeshStandardMaterial({
        map: materials[key],
        color: key === 'P41' ? 0xc8c5c1 : 0xffffff,
        roughness: screen ? 0.24 : 0.62,
        metalness: 0.04,
        envMapIntensity: 0.29,
        emissiveMap: materials[key],
        emissive: new T.Color(0xffffff),
        emissiveIntensity: screen ? 0.92 : key === 'P41' ? 0.057 : 0.142,
      })
      const mesh = new T.Mesh(g, mat)
      mesh.name = 'retail-print-' + key
      mesh.receiveShadow = true
      scene.add(mesh)
    }
    groups.clear()
  }
  return { at, finish }
}
export type Print = ReturnType<ReturnType<typeof artwork>['at']>

// Colour cannot distinguish painted steel from brick or foliage. Apply
// wear in world metres, preserving the selected paint at every distance.
export function finishCoat(maps: Maps) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.58, envMapIntensity: 0.54, metalness: 0.09 })
  mat.customProgramCacheKey = () => 'retail-coat'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.weather = { value: maps.render }
    shader.uniforms.coatN = { value: maps.trimNormal }
    const common = 'varying vec3 panel,axis;\n'
    shader.vertexShader =
      common +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    panel=(instanceMatrix*vec4(position,1.)).xyz;
    axis=normalize(mat3(instanceMatrix)*normal);
  `,
      )
    shader.fragmentShader =
      common +
      'uniform sampler2D weather,coatN;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
     #include <color_fragment>
     vec3 across=abs(axis.y)>.83?vec3(1.,0.,0.):normalize(vec3(axis.z,0.,-axis.x));
     vec3 up=cross(axis,across);
     vec2 p=vec2(dot(panel,across),dot(panel,up));
     float rain=texture2D(weather,p*vec2(.73,.086)).r;
     float fleck=texture2D(weather,p*1.07).g;
     float grime=(1.-smoothstep(.04,.53+rain*.34,panel.y));
     float shadow=1.-.23*grime;
     diffuseColor.rgb*=(.815+.32*rain+.39*fleck)*shadow;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      vec2 g=(texture2D(coatN,p*1.07).xy*2.-1.)*.127;
      normal=normalize(normal+mat3(viewMatrix)*(across*g.x+up*g.y));
      roughnessFactor=clamp(.49+fleck*.33+grime*.14,.42,.95);
    `,
        )
  }
  return mat
}

export function framed(
  f: Face,
  u: number,
  b: number,
  w: number,
  h: number,
  d: number,
  cols: number,
  through = true,
) {
  const metal = '#c5c7c4',
    seal = '#373e44'
  f.glassPane(u, b, w, h, d, through ? 'clear' : false)
  for (let j = 0; j <= cols; j++) {
    const x = u + w * (j / cols - 0.5)
    f.frameBar(x, b + h / 2, d + 0.023, 0.066, h + 0.07, 0.106, metal)
    for (const s of [-1, 1]) f.detail(x + s * 0.035, b + h / 2, d + 0.018, 0.013, h, 0.052, seal)
  }
  for (const y of [b, b + h - 0.48, b + h]) {
    f.frameBar(u, y, d + 0.02, w, 0.057, 0.108, metal)
    f.detail(u, y - 0.034, d + 0.023, w, 0.012, 0.046, seal)
  }
}
export function entry(f: Face, u: number, w: number, d: number, b = 0.14, h = 2.8, cols = 2) {
  const edge = '#b9bcba'
  framed(f, u, b, w, h, d, cols)
  f.shell(u, b / 2, d + 0.221, w + 0.166, b, 0.777, '#82786b')
  f.frameBar(u, b + 0.122, d + 0.035, w, 0.25, 0.076, edge)
  for (let j = 0; j < cols; j++) {
    const t = u + w * ((j + 0.5) / cols - 0.5)
    for (const s of [-1, 1]) {
      f.frameBar(t + s * (w / (2 * cols) - 0.067), b + h / 2 - 0.237, d + 0.065, 0.045, h - 0.48, 0.059, edge)
    }
    const x = t + (j % 2 ? -1 : 1) * (w / (2 * cols) - 0.199)
    f.frameBar(x, 1.29, d + 0.182, 0.036, 0.641, 0.04, '#f4e9cb')
    for (const y of [0.993, 1.59]) f.detail(x, y, d + 0.117, 0.049, 0.039, 0.144, '#646563')
  }
  f.detail(u, b + 0.01, d + 0.411, w, 0.021, 0.105, '#454649')
}
