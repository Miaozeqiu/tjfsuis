import { MeshFloats, quadIndex } from '../binhai3d/meshBuffers'
import * as T from 'three'
import type { WindowMirror } from './windowMirror'
import { glass } from './facadeMaterials'
import { furnishPanes } from './interiors'

type Aperture = [number, number, number, number]
class Pieces {
  matrices = new MeshFloats()
  colors = new MeshFloats()
  openings = new MeshFloats()
}

class Section {
  shell = new Pieces()
  frame = new Pieces()
  close = new Map<number, Pieces>()
  fans = new Map<number, Pieces>()
  pos = new MeshFloats()
  uv = new MeshFloats()
  room = new MeshFloats()
}
type LocalBox = (
  u: number,
  y: number,
  d: number,
  w: number,
  h: number,
  depth: number,
  color: string,
  angle?: number,
) => void

const seal = '#393c40'
const paneCodes = { clear: -2, curtain: -5, clerestory: -6, landing: -7 } as const

// A recessed fan, hub and stamped grille. Pattern follows the rotating
// blades behind the stationary guard. Handles pixel-sized units in the distance.
function grille() {
  const material = new T.MeshStandardMaterial({ roughness: 0.54, metalness: 0.18, envMapIntensity: 0.46 })
  material.customProgramCacheKey = () => 'residence-fan'
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 fanCoord;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfanCoord=uv*2.-1.;')
    shader.fragmentShader =
      'varying vec2 fanCoord;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float radius=length(fanCoord);
      float a=atan(fanCoord.y,fanCoord.x);
      float ring=fract(12.*radius);
      float blade=smoothstep(-.1,.35,sin(a*4.+radius*4.));
      float lift=mix(.018,.064,blade);
      float grid=max(1.-smoothstep(.065,.18,abs(ring-.5)),smoothstep(.98,.998,cos(12.*a)));
      lift=mix(lift,.32,grid*.73*(1.-smoothstep(.015,.085,fwidth(radius))));
      lift=mix(.53,lift,smoothstep(.168,.196,radius));
      lift=mix(lift,.21,smoothstep(.88,.945,radius));
      diffuseColor.rgb*=mix(lift,.105,smoothstep(.06,.19,fwidth(radius)));
    `,
      )
  }
  return material
}

// Roll a narrow highlight around the exposed edge of the extrusion. The
// radius is in metres even for a 20 mm strip on a 5 m long shop window.
// Computing the two face tangents per vertex works for inclined drip caps.
function extrusion(grain: T.Texture) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.48, metalness: 0.26, envMapIntensity: 0.43 })
  mat.customProgramCacheKey = () => 'extruded-alloy'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.oxide = { value: grain }
    const common = 'varying vec4 stock; varying vec3 tangentU,tangentV;\n'
    shader.vertexShader =
      common +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     vec3 u=abs(normal.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);
     vec3 v=abs(normal.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);
     mat3 toEye=mat3(modelViewMatrix)*mat3(instanceMatrix);
     tangentU=toEye*u;
     tangentV=toEye*v;
     vec2 span=vec2(length(tangentU),length(tangentV));
     stock=vec4(span*vec2(dot(position,u),dot(position,v)),.5*span);
     tangentU/=span.x;
     tangentV/=span.y;
   `,
      )
    shader.fragmentShader =
      common +
      'uniform sampler2D oxide;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
     #include <normal_fragment_maps>
     vec2 mm=stock.zw-abs(stock.xy);
     vec2 pixel=max(fwidth(stock.xy),vec2(.0001));
     float radius=clamp(.097*min(stock.z,stock.w),.0008,.005);
     vec2 lip=clamp((radius+.5*pixel-mm)/(pixel+.53*radius),0.,1.)*min(vec2(1.),vec2(radius)/pixel);
     vec2 slope=sign(stock.xy)*lip;
     normal=normalize(normal+.89*(tangentU*slope.x+tangentV*slope.y));
     vec3 place=cameraPosition-vViewPosition*mat3(viewMatrix);
     vec2 enamel=vec2(place.x+place.z,place.y);
     float dirt=texture2D(oxide,enamel*vec2(2.73,.53)).g;
     float settle=1.-smoothstep(.0,.053,stock.y+stock.w);
     float bevel=max(lip.x,lip.y);
     float fine=clamp(.34-dirt,-.16,.19);
     diffuseColor.rgb*=1.-fine*.47-settle*(.086+.39*fine)+.082*bevel;
     roughnessFactor=clamp(.45+fine*.64+.084*settle-.17*bevel,.23,.79);
   `,
      )
  }
  return mat
}

// View factor of a rectangular opening in the +Z face. Evaluate in world
// space, so the balcony stays sheltered even if the parapet is off screen.
// Centre X, floor Y, lip Z and clear half-width come from the building.
function shelter(material: T.Material) {
  const prior = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':balcony-opening'
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer)
    shader.vertexShader =
      'attribute vec4 opening; varying vec4 aperture;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\naperture=opening;')
    shader.fragmentShader =
      'varying vec4 aperture;\n' +
      shader.fragmentShader.replace(
        '#include <aomap_fragment>',
        `
      if(aperture.w>0.){
        vec3 recess=cameraPosition-vViewPosition*mat3(viewMatrix)-aperture.xyz;
        float bottom=aperture.y<.01?.18:1.01;
        float behind=max(.0,-recess.z);
        vec4 gap=vec4(aperture.w+recess.x,aperture.w-recess.x,recess.y-bottom,3.16-recess.y);
        // Separable approximation of projected solid angle, with extra
        // weight on the upper edge because the sky is brighter than the floor.
        vec4 arc=gap*inversesqrt(gap*gap+behind*behind+.0001);
        float view=clamp(dot(arc.xy,vec2(.5))*dot(arc.zw,vec2(.31,.69)),0.,1.);
        float visibility=mix(1.,view,smoothstep(.0,.32,behind));
        vec3 tint=mix(vec3(.96,.874,.817),vec3(1.),visibility);
        reflectedLight.indirectDiffuse*=tint*(.19+.81*visibility);
        reflectedLight.indirectSpecular*=.16+.84*visibility;
      }
      #include <aomap_fragment>
    `,
      )
  }
}

// A long narrow seal keeps its length as its cross section contracts.
// Each piece uses its own centre. The CPU may retire a whole cell only
// after the last piece has reached zero area, from either direction.
function fineTrim(material: T.Material, eye: T.Vector4, fan: boolean) {
  const prior = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':trim'
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer)
    shader.uniforms.trimEye = { value: eye }
    shader.vertexShader = 'uniform vec4 trimEye;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 gap=instanceMatrix[3].xyz-trimEye.xyz;
        float radius2=trimEye.w*trimEye.w;
        float fold=smoothstep(.42*radius2,radius2,dot(gap,gap));
        ${fan ? 'transformed.xy*=1.-fold;' : `
          vec3 lengths=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vec3 crossSection=step(lengths,1.01*max(lengths.yzx,lengths.zxy));
          transformed*=1.-fold*crossSection;
        `}
      `)
  }
}

// Shared instancing and reflection registration. Keep building types
// in distinct batches so their wall finishes and room lighting stay separate.
export function facadeSections(
  maps: Record<string, T.Texture>,
  mirror: WindowMirror,
  prefix: 'residence' | 'classroom' | 'dining' | 'retail' | 'gatehouse',
  material: () => T.Material,
) {
  const zones = new Map<number, Section>()
  const seals = new T.Vector4(0, 0, 0, 1e4), fans = seals.clone()
  const nearby: { mesh: T.InstancedMesh; box: T.Box3; eye: T.Vector4 }[] = []
  const next = new T.Object3D()
  const tint = new T.Color()
  function position(x: number, z: number, yaw: number, opening?: Aperture) {
    const key = Math.floor((z + 10) / 64) * 10 + Math.floor((x + 15) / 91)
    let group = zones.get(key)
    if (!group) {
      group = new Section()
      zones.set(key, group)
    }
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    function part(batch: Pieces | Map<number, Pieces>): LocalBox {
      return (u, y, d, w, h, depth, color, angle = 0) => {
        next.rotation.set(angle, yaw, 0, 'YXZ')
        next.position.set(x + u * c + s * d, y, z - u * s + c * d)
        // Accessory runs can span an entire block. Split only the short
        // range parts, once, without duplicating matrices or balcony data.
        let pieces: Pieces
        if (batch instanceof Map) {
          const cell = Math.floor(next.position.x / 18) * 256 + Math.floor(next.position.z / 18)
          pieces = batch.get(cell) ?? new Pieces()
          if (!batch.has(cell)) batch.set(cell, pieces)
        } else pieces = batch
        next.scale.set(w, h, depth)
        next.updateMatrix()
        pieces.matrices.push(...next.matrix.elements)
        tint.set(color)
        pieces.colors.push(tint.r, tint.g, tint.b)
        if (prefix === 'residence') pieces.openings.push(...(opening ?? [0, 0, 0, 0]))
      }
    }
    const shell = part(group.shell),
      frameBar = part(group.frame),
      detail = part(group.close),
      fan = part(group.fans)
    const { pos, uv, room } = group
    function glassPane(
      mid: number,
      b: number,
      w: number,
      h: number,
      recess: number,
      kind: boolean | keyof typeof paneCodes = false,
    ) {
      const code = typeof kind === 'string' ? paneCodes[kind] : kind ? -1 : 0
      const seed = 0.5 + 0.49 * Math.sin((x + mid) * 77.51 + z * 24.7 + b * 17.89)
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        const off = mid + (u - 0.5) * w
        pos.push(x + off * c + s * recess, b + v * h, z - off * s + c * recess)
        uv.push(u, v)
        room.push(w, h, seed, code)
      }
    }
    function ac(u: number, y: number, d: number) {
      // P20: condenser sits on two brackets under the sill, with its
      // insulated service line turning up to the wall at the right.
      const w = 0.812,
        h = 0.526
      const age = Math.sin(13.7 * y + u * 1.3 + x * 6.67 + z * 4.13)
      frameBar(u, y, d, w, h, 0.33, age > 0.66 ? '#eaeae1' : age < -0.53 ? '#cec9bb' : '#deddd6')
      fan(u - 0.114, y, d + 0.183, 0.43, 0.43, 0.048, '#eee9df')
      for (const sign of [-1, 1]) {
        const foot = u + sign * 0.269
        detail(foot, y - 0.313, d - 0.022, 0.052, 0.044, 0.51, '#55585f')
        detail(foot, y - 0.153, d - 0.252, 0.057, 0.36, 0.055, '#676970')
        detail(foot, y - 0.275, d, 0.128, 0.027, 0.089, seal)
      }
      for (let j = -3; j <= 3; j++)
        detail(u + 0.237, y + j * 0.041, d + 0.168, 0.195, 0.013, 0.012, '#757a7c')
      detail(u + 0.25, y + 0.195, d + 0.167, 0.147, 0.036, 0.014, '#727e8a')
      detail(u + 0.427, y - 0.064, d, 0.06, 0.24, 0.053, '#af9d86')
      detail(u + 0.427, y - 0.165, d - 0.155, 0.06, 0.061, 0.36, '#c7b9a5')
      detail(u + 0.128, y, d + 0.168, 0.013, 0.51, 0.017, '#b9b7b1')
    }
    return { shell, detail, frameBar, glassPane, ac }
  }
  function finish(scene: T.Scene) {
    if (!zones.size) return
    const plaster = material()
    const metal = extrusion(maps.render)
    const trim = extrusion(maps.render)
    const cover = grille(),
      glazing = glass(maps, mirror, prefix === 'residence' || prefix === 'classroom' ? prefix : 'clear')
    if (prefix === 'residence') for (const mat of [plaster, metal, trim, cover]) shelter(mat)
    fineTrim(trim, seals, false)
    fineTrim(cover, fans, true)
    for (const [id, section] of zones) {
      const batch = (items: Pieces, name: string, material: T.Material, eye?: T.Vector4, cell?: number) => {
        const count = items.matrices.length / 16
        if (!count) return
        const geometry =
          name === 'fans' ? new T.CylinderGeometry(0.5, 0.5, 1, 14).rotateX(Math.PI / 2) : new T.BoxGeometry()
        if (prefix === 'residence') {
          const apertures = items.openings.write(new Float32Array(4 * count))
          geometry.setAttribute('opening', new T.InstancedBufferAttribute(apertures, 4))
        }
        const mesh = new T.InstancedMesh(geometry, material, count)
        mesh.name = prefix + '-' + name + '-' + id + (cell === undefined ? '' : '-' + cell)
        mesh.receiveShadow = true
        mesh.castShadow = !eye
        items.matrices.write(mesh.instanceMatrix.array as Float32Array)
        mesh.instanceColor = new T.InstancedBufferAttribute(items.colors.write(new Float32Array(3 * count)), 3)
        mesh.computeBoundingSphere()
        scene.add(mesh)
        if (eye) nearby.push({ mesh, box: new T.Box3().setFromObject(mesh), eye })
      }
      batch(section.shell, 'shell', plaster)
      batch(section.frame, 'frames', metal)
      for (const [cell, parts] of section.close) batch(parts, 'details', trim, seals, cell)
      for (const [cell, parts] of section.fans) batch(parts, 'fans', cover, fans, cell)
      if (!section.pos.length) continue
      const g = new T.BufferGeometry()
      g.setIndex(quadIndex(section.pos.length / 3))
      g.setAttribute('position', section.pos.attribute(3))
      g.setAttribute('uv', section.uv.attribute(2))
      g.setAttribute('room', section.room.attribute(4))
      g.computeVertexNormals()
      if (maps.interiors && (prefix === 'classroom' || prefix === 'residence')) furnishPanes(g, prefix)
      mirror.add(g)
      const mesh = new T.Mesh(g, glazing)
      mesh.name = prefix + '-glass-' + id
      mesh.castShadow = true
      scene.add(mesh)
    }
    zones.clear()
  }
  return {
    position,
    finish,
    update(camera: T.Camera, height?: number) {
      const scale = height ? T.MathUtils.clamp(height * camera.projectionMatrix.elements[5] / 1440, 0.65, 2.5) : 1
      const { x, y, z } = camera.position
      seals.set(x, y, z, 45 * scale)
      fans.set(x, y, z, 115 * scale)
      for (const { mesh, box, eye } of nearby) mesh.visible = box.distanceToPoint(camera.position) < eye.w + 0.01
    },
  }
}
