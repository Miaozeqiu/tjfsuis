import * as T from 'three'
import { pattern } from '../binhai3d/model'

// The contents are illustrative. Print once, with gutters between designs,
// and use instanced UV rectangles for spines, cartons and wraparound labels.
function stockPrint() {
  return pattern(1024, 1024, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const titles = [
      '语法',
      '阅读',
      '写作',
      '文学',
      '法语',
      '英语',
      '日语',
      '口译',
      '听力',
      '德语',
      '词汇',
      '文选',
      '西语',
      '韩语',
      '诗集',
      '笔记',
    ]
    const colors = [
      '#d0c8ad',
      '#3d6165',
      '#8d5147',
      '#efe4c7',
      '#705f52',
      '#caa561',
      '#455568',
      '#dfd7c8',
      '#f3ebd9',
      '#537575',
      '#893c32',
      '#dec296',
      '#9a9673',
      '#466179',
      '#25384c',
      '#caccbd',
    ]
    titles.forEach((title, i) => {
      const x = 64 * i
      c.fillStyle = colors[i]
      c.fillRect(x, 0, 64, 384)
      c.fillStyle = [0, 3, 5, 7, 8, 11, 12, 15].includes(i) ? '#342e2b' : '#f4ebd7'
      if (i % 3 !== 0) c.fillRect(x, 24, 64, 6)
      c.font = 'bold 39px serif'
      for (const [j, glyph] of [...title].entries()) c.fillText(glyph, x + 32, (i % 3) * 37 + 66 + 50 * j)
      c.fillRect(x + 16, 327, 32, 7)
      c.fillRect(x + 25, 305, 14, 14)
      if (i % 4 === 1) {
        c.fillStyle = '#d3b05f'
        c.fillRect(x, 273, 64, 3)
        c.fillRect(x, 281, 64, 3)
      }
    })
    const inks = ['#be553a', '#367473', '#324d77', '#b98832', '#ae4534', '#537647', '#5289a9', '#864433']
    for (const [i, ink] of inks.entries()) {
      const x = (i % 4) * 256,
        y = 384 + Math.floor(i / 4) * 320
      c.fillStyle = i % 3 === 0 ? '#f2dfb9' : '#e6e9df'
      c.fillRect(x, y, 256, 320)
      c.fillStyle = ink
      c.fillRect(x, y + 23, 256, 186)
      c.fillRect(x, y + 269, 256, 13)
      c.fillStyle = '#fdf0d4'
      c.font = 'bold 60px sans-serif'
      c.fillText(['橙汁', '绿茶', '牛乳', '乌龙', '果茶', '青柠', '山泉', '红茶'][i], x + 128, y + 105)
      c.fillRect(x + 59, y + 163, 138, 5)
      c.fillStyle = ink
      c.fillRect(x + 76, y + 230, 104, 5)
      c.fillRect(x + 83, y + 244, 90, 4)
    }
  })
}

function bottle() {
  const profile = [
    [0, 0],
    [0.38, 0],
    [0.5, 0.043],
    [0.48, 0.59],
    [0.5, 0.68],
    [0.45, 0.727],
    [0.225, 0.829],
    [0.214, 0.895],
    [0.26, 0.9],
    [0.26, 0.99],
    [0, 0.99],
  ]
  const g = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y - 0.5)),
    12,
  )
  // Use full height on the paper band. Bring the printing around twice.
  const { position, uv } = g.attributes
  const color = []
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) + 0.5
    color.push(
      ...(y > 0.896 ? [0.059, 0.083, 0.086] : y < 0.043 || y > 0.607 ? [0.39, 0.215, 0.084] : [1, 1, 1]),
    )
    uv.setY(i, T.MathUtils.clamp((y - 0.106) * 2, 0, 1))
  }
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  return g
}

type Style = 'bottle' | 'box' | 'bread' | 'fruit'
type Item = { matrix: T.Matrix4; ink: T.Color; patch: number[] }
export function stock() {
  const groups: Record<Style, Item[]> = { bottle: [], box: [], bread: [], fruit: [] }
  const pose = new T.Object3D()
  function add(
    style: Style,
    center: number,
    u: number,
    y: number,
    d: number,
    w: number,
    h: number,
    thick: number,
    angle: number,
    ink: string,
    id = -1,
    flat = false,
  ) {
    pose.position.set(9 - d, y + h / 2, center + u)
    pose.rotation.set(0, -Math.PI / 2 + angle, flat ? Math.PI / 2 : 0, 'YXZ')
    pose.scale.set(flat ? h : w, flat ? w : h, thick)
    pose.updateMatrix()
    const patch =
      id < 0
        ? [0, 0, 0, 0]
        : id < 16
          ? [64 * id + 4, 648, 56, 368]
          : [256 * (id % 4) + 6, 710 - 320 * Math.floor((id - 16) / 4), 244, 308]
    groups[style].push({ matrix: pose.matrix.clone(), ink: new T.Color(ink), patch })
  }
  function shelf(kind: string, z: number, x: number, y: number, i: number, k: number) {
    const row = i * 4 + k
    let seed = (10007 * row + 143 * (z + 811)) >>> 0
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    if (kind === 'books') {
      let u = -0.726
      const stack = row % 3 === 1
      if (stack) {
        for (let j = 0; j < 5; j++)
          add(
            'box',
            z,
            x - 0.541 + rand() * 0.018,
            y + j * 0.042,
            -0.84,
            0.286,
            0.042,
            0.22,
            rand() * 0.157,
            '#f6efe1',
            Math.floor(rand() * 16),
            true,
          )
        u = -0.338
      }
      const stop = 0.74 - rand() * 0.193
      while (u < stop) {
        const w = 0.029 + 0.042 * rand()
        if (u + w > 0.736) break
        add(
          'box',
          z,
          x + u + w / 2,
          y,
          -0.84 + rand() * 0.055,
          w,
          0.196 + rand() * 0.114,
          0.197 + rand() * 0.042,
          rand() * 0.029,
          '#fffdf9',
          Math.floor(rand() * 16),
        )
        u += w + 0.002
      }
      return
    }
    if (kind === 'bread' || kind === 'fruit') {
      const loaf = kind === 'bread'
      const count = loaf ? 4 + (row % 3) : 9
      const fruit = ['#b44d30', '#d58927', '#829040', '#e3b553']
      for (let j = 0; j < count; j++) {
        if (rand() < 0.065) continue
        const u = x + ((j + 0.5) / count - 0.5) * 1.43
        if (loaf) {
          const width = 1.31 / count
          add(
            'bread',
            z,
            u,
            y,
            -0.838 + 0.038 * rand(),
            width,
            0.112 + rand() * 0.045,
            0.19 + rand() * 0.049,
            (rand() - 0.5) * 0.43,
            ['#b17238', '#ca904c', '#a86129', '#d49b54'][(j + row) % 4],
          )
        } else {
          const ink = fruit[(row + Math.floor(j / 6)) % 4]
          for (let q = 0; q < 2; q++)
            add(
              'fruit',
              z,
              u + rand() * 0.012,
              y,
              -0.741 - 0.155 * q,
              0.133,
              0.124 + rand() * 0.02,
              0.135,
              rand(),
              ink,
            )
          if (j < 8 && j % 4 !== 0)
            add('fruit', z, u + 0.079, y + 0.097, -0.818, 0.128, 0.133, 0.129, rand(), ink)
        }
      }
      return
    }
    const carton = kind === 'market' && row % 3 === 0
    const count = carton ? 10 : 13
    for (let j = 0; j < count; j++) {
      if (rand() < 0.085) continue
      const set = Math.floor(j / 5)
      const u = x + ((j + 0.5) / count - 0.5) * 1.46
      const id = (row * 3 + set) % 8
      const h = (carton ? 0.198 : 0.239) + ((row + set) % 3) * 0.031
      const side = carton ? 0.132 : 0.098
      for (let back = 0; back < 2; back++) {
        add(
          carton ? 'box' : 'bottle',
          z,
          u,
          y,
          -0.752 - 0.146 * back - rand() * 0.019,
          side,
          h,
          side,
          (rand() - 0.5) * (carton ? 0.08 : 0.69),
          '#fffcf2',
          16 + id,
        )
      }
    }
  }
  const batches: T.InstancedMesh[] = []
  const eye = new T.Vector3()
  function finish(scene: T.Scene) {
    if (!groups.box.length) return
    const print = stockPrint()
    for (const name of Object.keys(groups) as Style[]) {
      const items = groups[name]
      if (!items.length) continue
      const spin = name === 'bottle'
      const printed = spin || name === 'box'
      const geo = spin ? bottle() : printed ? new T.BoxGeometry() : new T.SphereGeometry(0.5, 12, 8)
      const material = new T.MeshStandardMaterial({
        vertexColors: spin,
        map: printed ? print : null,
        roughness: spin ? 0.29 : name === 'fruit' ? 0.45 : 0.72,
        envMapIntensity: 0.52,
      })
      material.customProgramCacheKey = () => 'stock-' + name
      if (printed) {
        const patches = new Float32Array(items.length * 4)
        for (const [i, piece] of items.entries()) patches.set(piece.patch, 4 * i)
        geo.setAttribute('labelRect', new T.InstancedBufferAttribute(patches, 4))
        material.onBeforeCompile = (shader) => {
          const varying = 'varying vec4 label;varying float pages;\n'
          shader.vertexShader =
            'attribute vec4 labelRect;' +
            varying +
            shader.vertexShader.replace(
              '#include <uv_vertex>',
              `
           #include <uv_vertex>
           label=labelRect/1024.;
           pages=step(.5,abs(normal.y))*step(labelRect.z,80.);
         `,
            )
          shader.fragmentShader =
            varying +
            shader.fragmentShader.replace(
              '#include <map_fragment>',
              `
           vec2 at=vMapUv;
           ${spin ? 'at.x=fract(at.x*2.+.5);' : ''}
           vec2 uvLabel=label.xy+at*label.zw;
           float lod=log2(max(1.,length(fwidth(vMapUv)*label.zw*1024.)));
           vec3 paint=textureLod(map,uvLabel,min(lod,3.)).rgb;
           diffuseColor.rgb*=mix(paint,vec3(.66,.62,.53),pages);
         `,
            )
        }
      } else {
        material.onBeforeCompile = (shader) => {
          const varying = 'varying vec3 shape;\n'
          shader.vertexShader =
            varying +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
           #include <begin_vertex>
           shape=position;
           ${name === 'bread' ? 'transformed.y=max(-.37,position.y)-.13;' : 'transformed.xz*=1.+.19*position.y;'}
         `,
            )
          shader.fragmentShader =
            varying +
            shader.fragmentShader.replace(
              '#include <color_fragment>',
              `
           #include <color_fragment>
           float fleck=sin(174.*shape.x+76.*shape.y)*sin(146.*shape.y-97.*shape.z);
           diffuseColor.rgb*=.91+.43*shape.y+.092*fleck/(1.+49.*length(fwidth(shape)));
           ${
             name === 'bread'
               ? `
           float score=abs(fract((shape.x+.37*shape.z)*3.+.5)-.5);
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.58,.23),.63*(1.-smoothstep(.057,.12,score))*smoothstep(.14,.34,shape.y));`
               : `
           diffuseColor.rgb*=1.-.78*smoothstep(.46,.495,shape.y);
           `
           }
         `,
            )
        }
      }
      const mesh = new T.InstancedMesh(geo, material, items.length)
      mesh.name = 'shop-stock-' + name
      mesh.receiveShadow = true
      items.forEach(({ matrix, ink }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, ink)
      })
      mesh.computeBoundingBox()
      scene.add(mesh)
      batches.push(mesh)
      items.length = 0
    }
  }
  function update(camera: T.Camera) {
    camera.getWorldPosition(eye)
    for (const mesh of batches)
      mesh.visible = mesh.boundingBox!.distanceToPoint(eye) < (mesh.visible ? 64 : 56)
  }
  return { shelf, finish, update }
}
