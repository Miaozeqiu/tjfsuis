import * as T from 'three'
import { bladeLighting } from './branchlets'
import { veinField, veinNormal, veinUv } from './leafSurface'
import { breeze } from './sprays'

// The last few twigs against the sky need parallax on both axes. At walking
// distance grow them from the bottom centre of real, full-detail shoots.
// A single prototype serves a whole species, with no per-tree geometry.
export function leafTips(source: T.BufferGeometry, spread: number, shape: number, count: number) {
  const positions: number[] = [],
    ribs: number[] = [],
    indices: number[] = []
  const twig: number[] = [],
    sockets: number[] = []
  const p = source.attributes.position
  const centre = new T.Vector3(),
    socket = new T.Vector3(),
    v = new T.Vector3()
  const up = new T.Vector3(0, 1, 0)
  let seed = 5363 * (shape + 1)
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function vertex(x: T.Vector3, width: number, length: number, tone: number) {
    positions.push(x.x, x.y, x.z)
    ribs.push(width, length, tone)
    twig.push(centre.x, centre.y, centre.z)
    sockets.push(socket.x, socket.y, socket.z)
  }
  function blade(start: T.Vector3, axis: T.Vector3, length: number) {
    const pigment = 0.74 + 0.58 * rand()
    const half = length * ((shape === 5 ? 0.319 : shape % 2 ? 0.26 : 0.196) + 0.052 * rand())
    const turn = rand() - 0.5
    const width = new T.Vector3()
      .crossVectors(axis, up)
      .normalize()
      .applyAxisAngle(axis, turn * 1.86)
    const first = positions.length / 3
    vertex(start, 0, 0, pigment)
    const rows = 5
    for (let row = 0; row < rows; row++) {
      const t = (row + 1) / (rows + 1)
      const mid = start.clone().addScaledVector(axis, length * t)
      mid.addScaledVector(width, half * turn * t * (1 - t))
      mid.y += length * t * ((1 - t) * (0.37 + 0.23 * turn) - 0.082 * t * t)
      const side = width.clone().applyAxisAngle(axis, t * turn * 1.7)
      const edge = half * Math.sin(Math.PI * t) ** 0.77 * (1 + (shape % 2 ? 0.39 : -0.5) * (t - 0.5))
      for (let j = -1; j <= 1; j++) {
        v.copy(mid).addScaledVector(side, edge * j * (1 + j * 0.096 * Math.sin(row * 2.379 + turn * 6)))
        v.y += Math.abs(j) * edge * (0.18 + 0.11 * turn)
        vertex(v, j, t, pigment)
      }
      const a = first + 1 + row * 3
      if (!row) indices.push(first, a, a + 1, first, a + 1, a + 2)
      else for (const k of [a, a + 1]) indices.push(k - 3, k, k + 1, k - 3, k + 1, k - 2)
    }
    v.copy(start).addScaledVector(axis, length)
    v.y -= 0.082 * length
    vertex(v, 0, 1, pigment)
    const end = first + 3 * rows + 1
    indices.push(end - 3, end, end - 2, end - 2, end, end - 1)
  }

  for (let i = 0; i < p.count; i += 4) {
    // Every fourth shoot belongs to the next coarser level. Do not attach
    // here: those sockets expand independently at a different distance.
    if (i % 16 === 0 || rand() > 0.167) continue
    socket.fromBufferAttribute(p, i + 1).lerp(v.fromBufferAttribute(p, i + 2), 0.5)
    if (Math.hypot(socket.x, socket.z, (socket.y - 0.61) * 0.82) < 0.23) continue
    centre
      .fromBufferAttribute(p, i)
      .lerp(v.fromBufferAttribute(p, i + 3), 0.5)
      .lerp(socket, 0.5)
    socket.lerp(centre, 1 - spread)
    socket.y = Math.max(socket.y, centre.y - 0.117)
    const dir = new T.Vector3(socket.x, 0.29 * (socket.y - 0.71), socket.z).normalize()
    dir.applyAxisAngle(up, (rand() - 0.5) * 1.97)
    dir.y += rand() * 0.68 - 0.57
    dir.normalize()
    const side = new T.Vector3().crossVectors(dir, up).normalize()
    const length = 0.044 + 0.039 * rand()
    const end = socket.clone().addScaledVector(dir, length)
    for (const axis of [up, side]) {
      const a = positions.length / 3
      for (const j of [-1, 1]) {
        vertex(v.copy(socket).addScaledVector(axis, 0.00041 * j), j, -1, 1)
        vertex(v.copy(end).addScaledVector(axis, 0.00016 * j), j, -1, 1)
      }
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
    for (let j = 0; j <= 6; j++) {
      const t = j === 6 ? 1 : 0.19 + j * 0.139 + 0.066 * rand()
      const start = socket.clone().lerp(end, t)
      const axis = dir.clone()
      if (j !== 6) axis.addScaledVector(side, (j % 2 ? 1 : -1) * (0.89 + 0.86 * rand()))
      axis.y += 0.83 * rand() - 0.64
      blade(start, axis.normalize(), 0.013 + 0.012 * rand())
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('rib', new T.Float16BufferAttribute(Uint16Array.from(ribs, T.DataUtils.toHalfFloat), 3))
  geo.setAttribute('twig', new T.Float32BufferAttribute(twig, 3))
  geo.setAttribute('socket', new T.Float32BufferAttribute(sockets, 3))
  geo.setAttribute(
    'growth',
    new T.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage),
  )
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const normal = Int16Array.from(geo.attributes.normal.array, n => Math.round(n * 32767))
  geo.setAttribute('normal', new T.BufferAttribute(normal, 3, true))
  return geo
}

export function tipMaterial(wind: T.IUniform<number>, sun: T.IUniform<T.Vector2>, veins?: T.Texture) {
  const material = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    alphaTest: 0.001,
    normalMap: veins ?? null,
  })
  material.customProgramCacheKey = () => 'binhai-folded-leaves'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = wind
    shader.uniforms.canopySun = sun
    shader.vertexShader =
      `
      attribute vec3 socket,twig,rib;
      attribute float growth;
      uniform float leafTime;
      varying vec3 bladeUv;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed=mix(socket,position,growth);
      ${breeze.replaceAll('position.', 'twig.')}
      // The hinge is fixed to the parent. Only the very end flutters.
      float flutter=phase+leafTime*(2.3+1.41*rib.z)+twig.z*43.+rib.z*13.;
      transformed.y+=growth*max(0.,rib.y)*(.0013+.00056*rib.x)*sin(flutter);
      bladeUv=rib;
      ${veinUv}
    `,
      )
    shader.fragmentShader =
      'uniform vec2 canopySun; varying vec3 bladeUv;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        ${veinField}
        float gold=smoothstep(1.16,2.18,vColor.r/max(.023,vColor.g));
        float w=abs(bladeUv.x);
        float vein=(veins.b-.11)*.46;
        float pigment=bladeUv.z*.53;
        vec3 green=mix(vec3(.083,.166,.043),vec3(.129,.217,.039),gold);
        diffuseColor.rgb*=green*bladeUv.z*(.79+.21*bladeUv.y+.09*w+vein*(1.-distant));
        diffuseColor.rgb=mix(vec3(.064,.039,.019),diffuseColor.rgb,leaf);
        vec4 shoot=vec4(0.,0.,0.,.55+.2*bladeUv.z);
      `,
        )
        .replace('#include <normal_fragment_maps>', veinNormal)
        .replace('#include <lights_fragment_begin>', bladeLighting)
  }
  return material
}
