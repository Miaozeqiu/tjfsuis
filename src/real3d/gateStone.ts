import * as T from 'three'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import lettering from './gateType.json'
import { Joinery } from './entrance'

type Maps = Record<string, T.Texture>
const font = new Font(lettering)

// The historic S23 photograph shows raised individual strokes on separate
// dark slabs. Match the relief without baking a second sun into the face.
function type(side: number) {
  const cn = side > 0 ? '滨海外事学院' : '天津外国语大学'
  const en = side > 0 ? 'Binhai School of Foreign Affairs' : 'Tianjin Foreign Studies University'
  const shapes: T.BufferGeometry[] = []
  function cast(text: string, size: number, depth: number, x: number, y: number, baseline = false) {
    const glyphs = font.generateShapes(text, size)
    const g = new T.ExtrudeGeometry(glyphs, {
      depth,
      bevelSize: depth * 0.049,
      bevelThickness: depth * 0.075,
      bevelSegments: 1,
      curveSegments: 3,
    })
    g.computeBoundingBox()
    const center = g.boundingBox!.getCenter(new T.Vector3())
    g.translate(x - center.x, y - (baseline ? 0 : center.y), 186.405)
    shapes.push(g)
  }
  for (const [i, c] of [...cn].entries()) {
    cast(c, 1.146, 0.076, ((i + 0.5 - cn.length / 2) * 14.66) / cn.length, 1.707)
  }
  const words = en.split(' ')
  const widths = words.map((word) => [...word].reduce((n, c) => n + font.data.glyphs[c].ha / 1024, 0))
  const total = widths.reduce((a, b) => a + b, 0)
  const size = Math.min(0.401, 10.34 / total),
    gap = (13.31 - size * total) / (words.length - 1)
  let u = -13.31 / 2
  for (const [i, w] of words.entries()) {
    const width = widths[i] * size
    cast(w, size, 0.041, u + width / 2, 0.804, true)
    u += gap + width
  }
  const joined = mergeGeometries(shapes)
  for (const g of shapes) g.dispose()
  return joined.translate(side * 19.69, 0, 0)
}

export function gateStone(maps: Maps, polished = false) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: maps.render,
    normalMap: maps.trimNormal,
    normalScale: new T.Vector2().setScalar(polished ? 0.115 : 0.51),
    roughness: polished ? 0.26 : 0.79,
    envMapIntensity: polished ? 0.53 : 0.41,
  })
  mat.customProgramCacheKey = () => (polished ? 'gate-polished' : 'gate-split')
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 p=vMapUv*2.25;
      vec3 grain=texture2D(map,p/1.41).rgb;
      vec3 chip=texture2D(map,p/.217).rgb;
      float fp=length(fwidth(p));
      float flecks=fract(52.982*fract(dot(floor(p*610.),vec2(.06711056,.00583715))));
      float n=(flecks-.5)*(1.-smoothstep(.0009,.004,fp));
      diffuseColor.rgb*=.70+.77*grain+.49*chip+n*.32;
      ${
        polished
          ? `
        diffuseColor.rgb+=vec3(.064,.058,.047)*smoothstep(.39,.56,chip.r+n*.48);
        float drip=texture2D(map,p*vec2(4.1,.234)).r;
        diffuseColor.rgb*=.91+drip*.44;`
          : `
        diffuseColor.rgb*=.82+.57*smoothstep(.107,.412,grain.g+.23*chip.r);
      `
      }
   `,
    )
  }
  return mat
}

export function inscriptions(scene: T.Scene, maps: Maps, stone: Joinery, metal: Joinery) {
  const granite = new Joinery()
  const brass = new T.MeshStandardMaterial({
    color: '#d9b17a',
    roughness: 0.326,
    metalness: 0.608,
    envMapIntensity: 1.34,
  })
  const globe = new T.MeshStandardMaterial({
    color: '#f2e6be',
    roughness: 0.51,
    emissive: '#5d4c2d',
    emissiveIntensity: 0.13,
  })
  for (const s of [-1, 1]) {
    const x = s * 19.69
    const letters = new T.Mesh(type(s), brass)
    letters.name = s > 0 ? 'south-college' : 'south-university'
    letters.castShadow = letters.receiveShadow = true
    scene.add(letters)
    stone.box(x, 0.19, 186, 17.71, 0.38, 1.246, '#817970')
    for (let j = -5; j <= 5; j++)
      stone.box(x + j * 1.57, 0.279, 186.03, 1.552, 0.486, 1.355, j % 3 ? '#b3a995' : '#ada293')
    stone.box(x, 0.531, 186, 17.52, 0.072, 1.462, '#c3b7a2')
    granite.box(x, 1.417, 186, 16.1, 1.731, 0.672, '#201e21')
    const pitch = 15.68 / 8
    for (let j = 0; j < 8; j++) {
      const u = x + (j - 3.5) * pitch
      granite.box(u, 1.419, 186.355, pitch - 0.012, 1.712, 0.072, j % 3 ? '#43343a' : '#3d3238')
      granite.box(u, 2.311, 186, pitch - 0.012, 0.079, 0.828, '#4c4042')
    }
    for (const a of [11.44, 27.98]) {
      const u = a * s
      stone.box(u, 1.312, 186, 1.107, 2.621, 1.107, '#756e64')
      for (let j = 0; j < 7; j++)
        stone.box(u, 0.19 + j * 0.378, 186, 1.211, 0.353, 1.211, j % 3 ? '#b7ae9e' : '#c5bba9')
      stone.box(u, 2.662, 186, 1.389, 0.158, 1.389, '#d8cfc1')
      metal.add(new T.CylinderGeometry(0.14, 0.169, 0.085, 20), u, 2.766, 186, '#5c544d')
      const lamp = new T.Mesh(new T.SphereGeometry(0.26, 24, 16), globe)
      lamp.name = 'south-lantern'
      lamp.position.set(u, 3.008, 186)
      lamp.castShadow = lamp.receiveShadow = true
      scene.add(lamp)
    }
  }
  granite.finish(scene, 'south-granite', gateStone(maps, true))
}
