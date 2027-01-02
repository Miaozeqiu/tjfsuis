import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { RenderProfile } from '../real3d/renderPolicy'
import { shoreTexture } from './shore'
import { lakeFrame } from './lakeFrame'
import { lakeVisibility } from './lakeVisibility'
import { mirrorCoverage, probe } from './mirrorCoverage'
import { lakeLitter, windWaves } from './windWaves'
import { lakeOptics } from './lakeOptics'
import { waterEffects } from './waterEffects'
import { lake, island, outer, seaHill } from '../campus/binhaiPlan'

// All three surfaces share one horizontal plane, so they can use the same
// reflected camera and one shoreline texture. Coordinates are campus metres.
const level = 0.048

// The opaque draw list is assembled before Reflector enters its nested
// render. Only the lake pass needs the geometry across the far bank.
export interface LakeView extends T.Frustum {
  switchView?: (reflected: boolean) => void
}

const basins = [
  [-196, -194, -77, 9],
  [-1150, -546, -197, 159],
  [-50, -331, -32, -313],
]
const boxes = basins.map(([x, z, u, v]) => new T.Box3(new T.Vector3(x, level, z), new T.Vector3(u, level, v)))

// Bound the entire displaced surface, including dry parts of the mesh.
// A single box spanning the reservoir straddles most cameras and cannot
// prove the water hidden even when looking directly into a solid wall.
export function lakeBounds() {
  const cells: T.Box3[] = []
  for (const [left, near, right, far] of basins) {
    const step = right - left > 200 ? 48 : 16
    for (let x = left; x < right; x += step)
      for (let z = near; z < far; z += step)
        cells.push(new T.Box3(
          new T.Vector3(x, level - 0.03, z),
          new T.Vector3(Math.min(x + step, right), level + 0.03, Math.min(z + step, far)),
        ))
  }
  return cells
}

// Use the same shoreline as the water shader. A single box would put the
// virtual eye underwater even when the walker is on the island. Join adjacent
// cells into runs so looking down the lake still requires only a few clips.
function waterView() {
  const tiles: T.Box3[] = []
  for (const [index, [left, near, right, far]] of basins.entries()) {
    const stride = [2, 32, 2][index]
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil((right - left) / stride)
    canvas.height = Math.ceil((far - near) / stride)
    const c = canvas.getContext('2d')!
    c.scale(1 / stride, 1 / stride)
    c.translate(-left, -near)
    const shore = new Path2D(index === 0 ? lake : index === 1 ? outer : undefined)
    if (index < 2) shore.addPath(new Path2D(index === 0 ? island : seaHill))
    else shore.arc(-41, -322, 8.49, 0, Math.PI * 2)
    c.fill(shore, 'evenodd')
    c.lineWidth = index === 1 ? 6 : 1.5
    c.stroke(shore)
    const mask = c.getImageData(0, 0, canvas.width, canvas.height).data
    for (let j = 0; j < canvas.height; j++) {
      const wet = (i: number) => i < canvas.width && mask[(j * canvas.width + i) * 4 + 3]
      for (let i = 0; i < canvas.width; i++) {
        if (!wet(i)) continue
        const start = i
        while (wet(i + 1)) i++
        tiles.push(
          new T.Box3(
            new T.Vector3(left + start * stride, level - 0.025, near + j * stride),
            new T.Vector3(
              Math.min(left + (i + 1) * stride, right),
              level + 0.025,
              Math.min(near + (j + 1) * stride, far),
            ),
          ),
        )
      }
    }
  }

  const flip = new T.Matrix4().makeScale(1, -1, 1).setPosition(0, level * 2, 0)
  const clip = new T.Matrix4()
  const bounds = new T.Box3()
  // A convex quad clipped against six planes has at most ten corners.
  let polygon = Array.from({ length: 10 }, () => new T.Vector3())
  let output = polygon.map(() => new T.Vector3())
  return (view: T.Frustum, vp: T.Matrix4, eye: T.Vector3, crop: T.Vector4, sample: T.Frustum,
    prior?: ReturnType<typeof mirrorCoverage>, turning = false) => {
    bounds.makeEmpty()
    let nearest = Infinity
    for (const tile of tiles) {
      if (!view.intersectsBox(tile)) continue
      const { min, max } = tile
      polygon[0].set(min.x, level, min.z)
      polygon[1].set(min.x, level, max.z)
      polygon[2].set(max.x, level, max.z)
      polygon[3].set(max.x, level, min.z)
      // Clip before division by w. A bridge or a near bank can straddle
      // the lens without the reflection occupying the entire viewport.
      let count = 4
      for (const plane of view.planes) {
        let n = 0,
          a = polygon[count - 1]
        let da = plane.distanceToPoint(a) + 0.025
        for (let i = 0; i < count; i++) {
          const b = polygon[i]
          const db = plane.distanceToPoint(b) + 0.025
          if (da < 0 !== db < 0) output[n++].lerpVectors(a, b, da / (da - db))
          if (db >= 0) output[n++].copy(b)
          a = b
          da = db
        }
        count = n
        if (!count) break
        const swap = polygon
        polygon = output
        output = swap
      }
      if (count) nearest = Math.min(nearest, tile.distanceToPoint(eye))
      for (let i = 0; i < count; i++) {
        prior?.include(polygon[i])
        bounds.expandByPoint(polygon[i].applyMatrix4(vp))
      }
    }
    if (bounds.isEmpty()) return Infinity
    // Mirror UVs use the undisplaced water plane. Allow for maximum ripple
    // displacement, filtering, and the subpixel reuse budget in NDC.
    const u = turning ? .084 : .062, v = turning ? .134 : .104
    const x0 = Math.max(-1, bounds.min.x - u),
      x1 = Math.min(1, bounds.max.x + u)
    const y0 = Math.max(-1, bounds.min.y - v),
      y1 = Math.min(1, bounds.max.y + v)
    if (x0 >= x1 || y0 >= y1) return Infinity
    // Reflector flips the horizontal basis. Clip geometry in world space
    // and the framebuffer in mirror UVs; the lens and resolution stay put.
    crop.set((1 - x1) / 2, (1 + y0) / 2, (1 - x0) / 2, (1 + y1) / 2)
    clip.makeScale(2 / (x1 - x0), 2 / (y1 - y0), 1)
    clip.setPosition(-(x1 + x0) / (x1 - x0), -(y1 + y0) / (y1 - y0), 0)
    sample.setFromProjectionMatrix(clip.multiply(vp).multiply(flip))
    // Reflector replaces the depth row with an oblique clipping plane.
    sample.planes[4].setComponents(0, 1, 0, 1e6)
    sample.planes[5].setComponents(0, 1, 0, -level + 0.006)
    return nearest
  }
}

// The nearest corner of the bounding rectangle is on dry land. From
// the main building it can be 60 m closer than the first visible inlet.
// Rasterise the same shoreline into conservative 6 m cells just once.
function lakeRange() {
  const [x, z, u, v] = basins[0]
  const cell = 6,
    radius = 0.71 * cell
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil((u - x) / cell)
  canvas.height = Math.ceil((v - z) / cell)
  const c = canvas.getContext('2d')!
  c.scale(1 / cell, 1 / cell)
  c.translate(-x, -z)
  const pond = new Path2D(lake)
  c.fill(pond)
  c.lineWidth = 1.5
  c.stroke(pond)
  const mask = c.getImageData(0, 0, canvas.width, canvas.height).data
  const centres: T.Vector3[] = []
  for (let j = 0; j < canvas.height; j++)
    for (let i = 0; i < canvas.width; i++)
      if (mask[4 * (i + j * canvas.width) + 3])
        centres.push(new T.Vector3(x + (i + 0.5) * cell, level, z + (j + 0.5) * cell))
  return (view: T.Frustum, eye: T.Vector3) => {
    let nearest = Infinity
    for (const p of centres) {
      const distance = p.distanceTo(eye) - radius
      if (distance >= nearest) continue
      // Increase distance continuously off-screen to avoid a jump in
      // reflectivity when the edge of the view passes a nearer headland.
      let outside = 0
      for (const plane of view.planes) outside = Math.max(outside, -plane.distanceToPoint(p) - radius)
      nearest = Math.min(nearest, distance + outside * 3)
    }
    return Math.max(0, nearest)
  }
}

const vertexShader = `
  uniform float seconds;
  uniform mat4 textureMatrix;
  varying vec4 mirror;
  varying vec2 shoreUV;
  varying vec3 surface;
  #include <common>
  #include <fog_pars_vertex>
  #include <shadowmap_pars_vertex>
  void main(){
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    transformed.z+=.013*sin(position.x*1.12+position.y*.68+seconds*1.21)
                  +.009*sin(position.y*1.68-position.x*.27-seconds*1.6);
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    #include <fog_vertex>
    surface = (modelMatrix*vec4(transformed,1.)).xyz;
    shoreUV = surface.x < -196.5
      ? (surface.xz+vec2(1160.,560.))/vec2(1664.,2304.)
      : (surface.xz+vec2(440.,478.))/vec2(416.,576.);
    mirror = textureMatrix*vec4(position,1.);
  }
`
const waterHeader = `
  uniform sampler2D shore;
  uniform sampler2D tDiffuse;
  uniform float seconds;
  uniform float clarity;
  varying vec4 mirror;
  varying vec2 shoreUV;
  varying vec3 surface;
  #include <common>
  #include <packing>
  #include <fog_pars_fragment>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>

`

const classicWater = `
  float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
    float mask=texture2D(shore,shoreUV).r;
    vec2 p=surface.xz;
    vec3 eye=cameraPosition-surface;
    float dist=length(eye);
    float grazing=1.-clamp(eye.y/dist,0.,1.);
    float footprint=length(fwidth(p));
    float detail=1.-smoothstep(.09,.76,footprint);
    if(mask<.20)discard;
    float depth=clamp((mask-.25)/.75,0.,1.);
    float t=seconds;
    // Broad wind lanes and crossing capillary waves. Fade frequencies
    // smaller than a screen pixel at grazing angles.
    vec2 wind=mat2(.94,.34,-.34,.94)*p;
    float swell=noise(wind*vec2(.24,.58)+t*vec2(.07,.22));
    vec2 wave=vec2(
      noise(wind*vec2(.63,2.2)+vec2(.16*t,swell-.57*t)),
      noise(wind*vec2(.97,3.8)+vec2(.23*t,.84*t)+swell)
    )-.5;
    wave *= detail;
    vec2 slope=wave+vec2(swell-.5,.5-swell)*.43;
    float shallows=1.-smoothstep(.04,.91,depth+.07*(swell-.5));
    vec3 base=mix(vec3(.038,.232,.317),vec3(.162,.476,.438),shallows);
    base*=.957+.085*noise(.19*p+.27*swell);
    base*=.92+.23*swell+.14*wave.y;
    float shadow=getShadowMask();
    base*=mix(vec3(.61,.59,.8),vec3(1.),shadow);

    vec3 reflected=vec3(.49,.78,1.);
    if(clarity>0.){
      vec2 uv=mirror.xy/mirror.w;
      vec2 warp=slope*vec2(.011,.027)*(.54+grazing);
      warp*=mix(.24,.83,detail);
      reflected=mix(reflected,texture2D(tDiffuse,clamp(uv+warp,.001,.999)).rgb,clarity);
    }
    float fresnel=.12+.39*grazing*grazing;
    vec3 color=mix(base,reflected,fresnel*(1.-.36*shallows));
    // Broken pale crests along the shoreline and little moving sun flecks.
    float bank=depth*9.+.15*sin(t*1.5+p.x*.78)+.18*(swell-.5);
    float rim=1.-smoothstep(.02,.29,abs(bank-.18));
    float wash=1.-smoothstep(.02,.14,abs(bank-.83-.22*sin(t+3.*swell)));
    color=mix(color,vec3(.86,1.,.92),(.44*rim+.23*wash*smoothstep(.36,.69,swell))*detail);
    // Sparse concentric rings, with different start times per patch.
    vec2 cell=floor(p/9.);
    float phase=fract(t*.19+hash(cell));
    vec2 center=vec2(hash(cell+1.),hash(cell-1.))*.56+.22;
    float radius=length((fract(p/9.)-center)*9.);
    float ring=abs(radius-1.65*phase);
    float rings=1.-smoothstep(.015,.071+min(footprint,.2),min(ring,abs(radius-1.65*phase+.31)));
    color+=vec3(.22,.36,.32)*rings*smoothstep(.12,.34,phase)*(1.-smoothstep(.37,.79,phase))*detail*step(.72,hash(cell+7.));
    float crest = smoothstep(.37,.52,wave.y+.22*wave.x+.17*(swell-.5));
    float sparkle=pow(max(0.,dot(normalize(eye),normalize(vec3(.98,.48,-.51)))),12.);
    color+=vec3(1.,.95,.73)*crest*(.36+sparkle)*shadow;
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`

export function addWater(scene: T.Scene, real = false, sky?: T.Mesh, mobile = false) {
  // Keep triangles local so a camera at the end of a bridge never clips
  // an entire basin at once. Peak displacement stays below the lotus pads.
  const planes = basins.map(([x, z, u, v], i) => {
    const step = i === 1 ? 4.3 : 1.4
    return new T.PlaneGeometry(u - x, v - z, Math.ceil((u - x) / step), Math.ceil((v - z) / step)).translate(
      (x + u) / 2,
      -(z + v) / 2,
      0,
    )
  })
  const water = new Reflector(mergeGeometries(planes), {
    multisample: 0,
    textureWidth: 640,
    textureHeight: 448,
    shader: {
      name: 'CampusWater',
      vertexShader,
      fragmentShader: waterHeader + (real ? lakeOptics : classicWater),
      uniforms: {
        ...T.UniformsLib.lights,
        ...T.UniformsLib.fog,
        color: { value: null },
        textureMatrix: { value: null },
        tDiffuse: { value: null },
        seconds: { value: 0 },
        clarity: { value: 0 },
        shore: { value: null },
      },
    },
  })
  const mat = water.material as T.ShaderMaterial
  const frame = real ? lakeFrame(mat, sky, mobile) : undefined
  const waves = real ? windWaves() : undefined
  const litter = real ? lakeLitter() : undefined
  const effects = waves && waterEffects(scene, mat, level, waves)
  const depthRow = new T.Vector4()
  const mirrorGrid = new T.Vector4(1, 1, probe.rippleX, probe.rippleY)
  const eyeShift = new T.Vector3(),
    delta = new T.Vector4()
  const inverse = new T.Matrix4()
  if (real) {
    // Render first in the transmissive part of the draw list. The surface
    // writes resolved colour and depth itself; no second alpha blend.
    mat.transparent = true
    mat.blending = T.NoBlending
    water.renderOrder = -100
    mat.uniforms.windField = { value: waves }
    mat.uniforms.litterField = { value: litter }
    mat.uniforms.waterLevel = { value: level }
    mat.uniforms.depthRow = { value: depthRow }
    mat.uniforms.mirrorGrid = { value: mirrorGrid }
    mat.uniforms.eyeShift = { value: eyeShift }
    mat.uniforms.trackShore = { value: false }
    mat.uniforms.reflectedDepth = { value: null }
  }
  mat.lights = true
  mat.fog = true
  const map = shoreTexture(scene, mobile)
  map.flipY = false
  mat.uniforms.shore.value = map
  water.getRenderTarget().texture.type = T.UnsignedByteType
  water.rotation.x = -Math.PI / 2
  water.position.y = level
  water.receiveShadow = true
  water.name = 'campus-water'
  scene.add(water)

  let configured = false
  // Three's Reflector only consumes the first three arguments of the
  // standard mesh callback. It also works before the main colour pass.
  const renderReflection = water.onBeforeRender.bind(water) as (
    renderer: T.WebGLRenderer, world: T.Scene, camera: T.Camera,
  ) => void
  const frustum = new T.Frustum(),
    vp = new T.Matrix4(),
    previous = new T.Matrix4()
  const distanceToLake = lakeRange()
  let mirrorView: ReturnType<typeof waterView> | undefined
  let slice: LakeView | undefined
  const mirrorFrustum = new T.Frustum()
  const crop = new T.Vector4()
  const hidden: T.Mesh[] = []
  const limited = new Map<T.InstancedMesh, number>()
  const reflectedEye = new T.Vector3(Infinity, 0, 0),
    reflectedAim = new T.Quaternion(),
    lastView = new T.Matrix4()
  let mirrorRange = 0,
    lightChanged = false,
    pending = false
  let animate = false
  let reuse = false
  const lastSurface = new T.Matrix4()
  let coverage: ReturnType<typeof lakeVisibility> | undefined
  let measureSurface = false, screened = false, primeCoverage = false
  // Only a rotation about a fixed eye preserves all reflected rays.
  // Keep the ripple warp and filtering margin inside the old projection.
  let guardX = 1 / 1.34, guardY = 1 / 1.3
  const expandedVP = new T.Matrix4(), reflectionVP = new T.Matrix4()
  const remap = new T.Matrix4(), corner = new T.Vector3()
  const expandedFrustum = new T.Frustum()
  let expanded = false, widen = false
  const lastEye = new T.Vector3(Infinity, 0, 0), step = new T.Vector3()
  const nextVP = new T.Matrix4(), anticipated = new T.Vector3()
  const sweep = mirrorCoverage()
  let extend = false, canWarpCentre = false
  // The landscape decides how much of the next frame to retain from
  // the last requested view. The shader always warps the last real
  // colour and depth. Keep the two poses separate across short steps.
  let projectedCentre = false, checkPadded = false
  const plannedEye = new T.Vector3(), plannedAim = new T.Quaternion(), plannedLens = new T.Vector2()
  function rememberView(camera: T.Camera, projected: boolean) {
    const p = camera.projectionMatrix.elements
    plannedEye.copy(camera.position)
    plannedAim.copy(camera.quaternion)
    plannedLens.set(p[0], p[5])
    projectedCentre = projected
  }
  let next: T.PerspectiveCamera | undefined
  const lastAim = new T.Quaternion()
  let steady = false, turning = false
  let plan: 'advance' | 'turn' | 'ready' | undefined
  const needsReflection = () => expanded || lightChanged || !previous.equals(vp)
  function insideReflection(movement: number) {
    // Bound the parallax at the nearest visible shore as well as the turn.
    const drift = movement > 1e-4 ? 4 * movement / mirrorRange : 0
    remap.copy(vp).invert().premultiply(reflectionVP)
    for (let i = 0; i < 4; i++) {
      // Keep at least .029 / .049 UV for shoreReflection and two texels for filtering.
      corner.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, drift ? 1 : 0).applyMatrix4(remap)
      if (Math.abs(corner.x) + drift > 0.935 || Math.abs(corner.y) + drift > 0.895) return false
    }
    return true
  }
  function withinMirrorBudget(camera: T.PerspectiveCamera, constrained: boolean, tracking: boolean) {
    // The cached textureMatrix still projects onto the same water plane.
    // Bound drift at the closest visible bank, including rotations and zoom.
    // The real pass also has an opaque depth buffer. Even at the bank,
    // motion can reuse the probe within its small reprojection budget.
    const lens = camera.projectionMatrix.elements
    const minimumRange = real ? 0.18 : 9
    if (configured && !lightChanged && mirrorRange > minimumRange && !lastView.equals(vp)) {
      const target = water.getRenderTarget()
      if (target.viewport.z > probe.width && !projectedCentre) return false // Only sweep.begin can validate this capture.
      const width = Math.min(probe.width, target.viewport.z)
      const focal = Math.max(width * lens[0], target.height * lens[5]) * 0.5
      const zoom =
        Math.max(
          width * Math.abs(1 - plannedLens.x / lens[0]),
          target.height * Math.abs(1 - plannedLens.y / lens[5]),
        ) * 0.5
      const turn = plannedAim.angleTo(camera.quaternion)
      const movement = plannedEye.distanceTo(camera.position)
      if (expanded) {
        const stable = movement < 1e-4 ||
          (mirrorRange > 45 && movement < 0.47 && Math.abs(camera.position.y - plannedEye.y) < 0.08)
        return widen && stable && turn < 0.21 && zoom === 0 && insideReflection(movement)
      }
      const shift = movement / mirrorRange
      // Bound newly exposed edges inside the guard band. The depth warp
      // corrects a small translation, but cannot recover disoccluded objects.
      if (real) {
        if (constrained && !mobile && width === probe.width) {
          // Leave two texels for filtering inside shoreReflection's warp.
          // A stationary frame always refreshes the exact projection.
          const guard = Math.min(width * probe.rippleX, target.height * probe.rippleY) - 2
          // On level ground parallax depends on the depth of the reflected
          // object, not just the distance to the water under the bridge.
          // Keep the angular guard. Rebuild on a jump or a large strafe
          // that could reveal a previously hidden object behind a column.
          const maxTravel = Math.min(0.55, 0.3 + Math.max(0, mirrorRange - 2) * 0.07)
          if (
            tracking && mirrorRange > 1.1 && movement < maxTravel &&
            zoom + focal * 1.55 * turn < guard * 0.68
          ) {
            const { x, y, z } = camera.position
            const axis = camera.matrixWorld.elements
            const sideways = (x - plannedEye.x) * axis[0] + (z - plannedEye.z) * axis[2]
            if (Math.abs(y - plannedEye.y) < 0.1 && Math.abs(sideways) < 0.19) return true
          }
          return zoom + focal * (shift + 1.55 * turn) < guard && focal * shift < guard * 0.75
        }
        return zoom + focal * (shift + 1.55 * turn) < 14 && focal * shift < 10
      }
      return zoom + focal * (shift + 1.55 * turn) < 0.92
    }
    return false
  }
  // Ripples still move on the GPU between camera or lighting changes.
  water.onBeforeRender = (renderer, world, camera) => {
    const opaque = frame?.capture(renderer, camera, animate && !screened)
    effects?.draw(renderer, camera, opaque)
    if (plan !== 'ready') refreshMirror(renderer, world, camera)
  }
  function refreshMirror(renderer: T.WebGLRenderer, world: T.Scene, camera: T.Camera) {
    const ahead = camera === next
    if (mat.uniforms.clarity.value > 0 && (ahead || needsReflection())) {
      const lens = camera.projectionMatrix.elements
      if (!ahead && canWarpCentre) {
        rememberView(camera, true)
        reuse = true
        mat.uniforms.trackShore.value = true
      }
      if (!ahead && reuse) {
        anticipated.set(0, 0, 0)
        if (real) {
          // Old minus current eye, reflected about the horizontal lake.
          const eye = camera.position
          delta
            .set(reflectedEye.x - eye.x, eye.y - reflectedEye.y, reflectedEye.z - eye.z, 0)
            .applyMatrix4(water.camera.matrixWorldInverse)
            .applyMatrix4(water.camera.projectionMatrix)
          eyeShift.set(0.5 * (delta.x + delta.w), 0.5 * (delta.y + delta.w), delta.w)
        }
        lastView.copy(vp)
        pending = true
        return
      }
      // Match the daylight pass on desktop without clipping bright reflected sky.
      if (!configured) {
        configured = true
        if (real && !mobile && renderer.domElement.clientWidth >= 700) {
          const target = water.getRenderTarget()
          if (renderer.extensions.has('EXT_color_buffer_float')) target.texture.type = T.HalfFloatType
          target.setSize(probe.width, probe.height)
        }
        if (real) {
          const target = water.getRenderTarget()
          target.depthTexture = new T.DepthTexture(target.width, target.height, T.UnsignedIntType)
          mat.uniforms.reflectedDepth.value = target.depthTexture
        }
      }
      const target = water.getRenderTarget()
      // Grow once on the first sustained desktop turn. A 960 px viewport
      // continues to use its original texel grid after the pan. There is
      // no per-frame reallocation when the player changes direction.
      const extended = ahead && extend
      if (extended && target.width === probe.width) target.setSize(probe.turnWidth, probe.height)
      const width = extended ? target.width : Math.min(probe.width, target.width)
      target.viewport.z = width
      mirrorGrid.set(width / target.width, 1, probe.rippleX * (extended ? probe.width / width : 1), probe.rippleY)
      target.scissorTest = !!slice
      const flying = effects?.spray.visible
      try {
        if (slice) {
          slice.switchView?.(true)
          const x = Math.floor(crop.x * width),
            y = Math.floor(crop.y * target.height)
          target.scissor.set(x, y, Math.ceil(crop.z * width) - x, Math.ceil(crop.w * target.height) - y)
          world.traverseVisible((o) => {
            // A downward lens can see more trees in the lake than on land.
            if (
              o instanceof T.InstancedMesh &&
              o.userData.mirrorCount != null &&
              o.userData.mirrorCount !== o.count
            ) {
              limited.set(o, o.count)
              o.count = o.userData.mirrorCount
            }
            if (!(o instanceof T.Mesh) || !o.frustumCulled || o === water || o.children.length) return
            if (mirrorFrustum.intersectsObject(o)) return
            hidden.push(o)
            o.visible = false
          })
        }
        if (flying) effects.spray.visible = false
        const sx = lens[0], sy = lens[5]
        if (widen) {
          lens[0] *= guardX
          lens[5] *= guardY
        }
        try {
          renderReflection(renderer, world, camera)
        } finally {
          lens[0] = sx
          lens[5] = sy
        }
        expanded = widen
        if (expanded) {
          reflectionVP.copy(expandedVP)
          pending = true
        }
      } finally {
        if (flying) effects.spray.visible = true
        for (const [o, count] of limited) o.count = count
        limited.clear()
        for (const o of hidden) o.visible = true
        hidden.length = 0
        slice?.switchView?.(false)
      }
      previous.copy(ahead ? nextVP : vp)
      if (extended) sweep.record(nextVP, crop, camera)
      else sweep.reset()
      if (ahead) {
        // A sudden stop must resolve the real lens on its first frame.
        if (plan === 'advance') anticipated.copy(step)
        else anticipated.set(0, 0, 0)
        lastView.copy(vp)
        pending = true
      } else anticipated.set(0, 0, 0)
      if (real) {
        eyeShift.set(0, 0, 0)
        const m = inverse.copy(water.camera.projectionMatrix).invert().elements
        depthRow.set(m[3], m[7], m[11], m[15])
      }
      lightChanged = false
      reflectedEye.copy(camera.position)
      reflectedAim.copy(camera.quaternion)
      // Filling missing pixels for an existing request doesn't extend
      // the request's lifetime. An explicit forward prefetch starts a new one.
      if (!checkPadded || !turning || plan === 'advance') rememberView(camera, false)
    }
  }
  return {
    effects,
    get canCaptureTurn() {
      return turning && !!slice && water.visible
    },
    // Plan before visibility culling, draw with the same fog and light as
    // the main scene. Both paths leave the physical camera untouched.
    planMirror(camera: T.PerspectiveCamera, kind: 'advance' | 'turn') {
      if (!(kind === 'advance' ? steady : turning) ||
          !slice || !mirrorView || !water.visible || !mat.uniforms.clarity.value) return
      next ??= new T.PerspectiveCamera()
      next.position.copy(camera.position)
      next.quaternion.copy(camera.quaternion)
      next.far = camera.far
      next.near = camera.near
      next.projectionMatrix.copy(camera.projectionMatrix)
      if (kind === 'advance') {
        // Only prefetch if the next stride would exhaust the shore guard.
        // Centre the probe between the next two likely positions. The real
        // eye still has to pass the mirror budget on every subsequent draw.
        next.position.add(step)
        next.updateMatrixWorld()
        if (withinMirrorBudget(next, true, true)) return
        next.position.addScaledVector(step, 0.5)
      }
      next.updateMatrixWorld()
      // At the shore the landscape may already have room for the next
      // stride. Test that padded frustum against the last actual capture,
      // never against a reconstructed image. Water still animates live.
      extend = kind === 'turn' && sweep.canExtend(next)
      if (extend && sweep.begin(next)) {
        nextVP.multiplyMatrices(next.projectionMatrix, next.matrixWorldInverse)
        frustum.setFromProjectionMatrix(nextVP)
        const range = mirrorView(frustum, nextVP, next.position, crop, mirrorFrustum, sweep)
        if (Number.isFinite(range) && sweep.covered) {
          if (!checkPadded) rememberView(next, false)
          reuse = true
          mat.uniforms.trackShore.value = true
          return
        }
      }
      if (extend) sweep.extend(next)
      nextVP.multiplyMatrices(next.projectionMatrix, next.matrixWorldInverse)
      frustum.setFromProjectionMatrix(nextVP)
      const range = mirrorView(frustum, nextVP, next.position, crop, mirrorFrustum, undefined, extend)
      if (!Number.isFinite(range)) return
      // waterView clips in the eye's padded frustum. Three's Reflector
      // reverses the horizontal basis, so the lens offset must flip too.
      if (kind === 'turn') next.projectionMatrix.elements[8] *= -1
      next.projectionMatrixInverse.copy(next.projectionMatrix).invert()
      plan = kind
      return slice
    },
    renderPlanned(renderer: T.WebGLRenderer, world: T.Scene) {
      if (!plan || plan === 'ready' || !next) return
      refreshMirror(renderer, world, next)
      plan = 'ready'
    },
    get nearby() {
      return animate
    },
    // One exact render on the first stationary frame. No interval, and
    // no difference between approaching a view from either direction.
    get pending() {
      return pending
    },
    // undefined = no mirror render, null = full mirror, otherwise keep
    // everything seen by either the camera or this reflection frustum.
    reflection() {
      if (reuse || !mat.uniforms.clarity.value || !needsReflection()) return
      return slice ?? null
    },
    update(camera: T.PerspectiveCamera, refreshLight = false, constrained = false, checkSurface = false,
      profile: RenderProfile = checkSurface ? 'balanced' : 'quality') {
      const shoreMotion = profile !== 'quality'
      // Keep the native shader untouched for quality, the island view and
      // mobile. Only change its variant when switching the graphics profile.
      if (real && !mobile && !!mat.defines.TRACK_SHORE !== shoreMotion) {
        if (shoreMotion) mat.defines.TRACK_SHORE = 1
        else {
          delete mat.defines.TRACK_SHORE
          // The native shader reads the complete texture on this profile.
          const target = water.getRenderTarget()
          if (target.width > probe.width) {
            target.setSize(probe.width, probe.height)
            sweep.reset()
            lightChanged = true
          }
        }
        mat.needsUpdate = true
      }
      pending = false
      eyeShift.set(0, 0, 0)
      if (refreshLight) lightChanged = true
      camera.updateMatrixWorld()
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(vp)
      let range = Infinity,
        inlet = Infinity
      mirrorRange = Infinity
      for (const box of boxes) {
        if (!frustum.intersectsBox(box)) continue
        // The small plaza pool occupies only a handful of pixels from afar.
        let distance = box.distanceToPoint(camera.position)
        if (box === boxes[0]) {
          inlet = distanceToLake(frustum, camera.position)
          distance = Math.max(distance, inlet)
        }
        mirrorRange = Math.min(mirrorRange, distance)
        range = Math.min(range, box === boxes[2] ? distance * 2 : distance)
      }
      water.visible = Number.isFinite(range)
      animate = real ? mirrorRange < 88 : range < 85
      // Keep the reflected shore in oblique aerial views of the inner lake.
      // A glimpse of the outer reservoir alone should not trigger the extra pass.
      const aerial = real && camera.position.y > 18 && inlet < 290
      const near = 1 - T.MathUtils.smoothstep(range, 80, 130)
      const lakeReflection = aerial
        ? (1 - T.MathUtils.smoothstep(inlet, 215, 290)) * T.MathUtils.smoothstep(camera.position.y, 18, 42)
        : 0
      mat.uniforms.clarity.value = Math.max(near, lakeReflection)
      slice = undefined
      widen = false
      if (
        real &&
        mat.uniforms.clarity.value &&
        needsReflection() &&
        !camera.view?.enabled &&
        !camera.filmOffset
      ) {
        mirrorView ??= waterView()
        // Give distant reflections extra space while turning. Keep the
        // old narrow guard at the bank. A stationary camera always returns
        // to the native lens, and active ripples still update the probe.
        const distant = mirrorRange > 54
        const moving = reflectedEye.distanceToSquared(camera.position) >= 1e-8
        widen = (profile === 'speed' || (profile === 'balanced' && distant)) &&
          constrained && checkSurface && !mobile && configured && !lightChanged &&
          !effects?.active && water.getRenderTarget().width >= probe.width && !lastSurface.equals(vp) &&
          (distant || !moving) && (reflectedAim.angleTo(camera.quaternion) > 0.007 || (expanded && moving))
        if (widen) {
          guardX = 1 / (distant ? 1.61 : 1.34)
          guardY = 1 / (distant ? 1.48 : 1.3)
          expandedVP.copy(camera.projectionMatrix)
          expandedVP.elements[0] *= guardX
          expandedVP.elements[5] *= guardY
          expandedVP.multiply(camera.matrixWorldInverse)
          expandedFrustum.setFromProjectionMatrix(expandedVP)
        }
        mirrorRange = mirrorView(widen ? expandedFrustum : frustum, widen ? expandedVP : vp,
          camera.position, crop, mirrorFrustum)
        if (Number.isFinite(mirrorRange)) slice = mirrorFrustum
        else mat.uniforms.clarity.value = 0
        animate = mirrorRange < 88
      }
      // Keep drawing the water itself. Only switch to its existing distant
      // optics when foliage or buildings hide all but isolated glints.
      // Recheck with a stable projection when movement stops.
      const canMeasure = real && !mobile && checkSurface
      measureSurface = canMeasure && constrained && !lightChanged &&
        !effects?.active && !vp.equals(lastSurface) && mirrorRange > 9 && mat.uniforms.clarity.value > 0
      lastSurface.copy(vp)
      // Link the visibility shader during the first draw. Otherwise the
      // first step towards the water must wait for a new GPU program.
      primeCoverage = canMeasure && !coverage
      if (primeCoverage) coverage = lakeVisibility(map, level)
      screened = coverage?.screened(camera, measureSurface) ?? false
      if (screened) {
        mat.uniforms.clarity.value = 0
        pending = true
      }
      const tracking = canMeasure && constrained && !effects?.active && mirrorRange < 20
      step.subVectors(camera.position, lastEye)
      lastEye.copy(camera.position)
      const distanceSq = step.lengthSq()
      const angle = lastAim.angleTo(camera.quaternion)
      lastAim.copy(camera.quaternion)
      const levelStep = tracking && !widen && !lightChanged && configured && Math.abs(step.y) < 0.06
      steady = levelStep && !expanded && angle < 0.032 && distanceSq > 0.0001 && distanceSq < 0.059 &&
        plannedAim.angleTo(camera.quaternion) < 0.04
      step.y = 0
      plan = undefined
      // Do not display a speculative reflection after a reversal or jump,
      // even if the new eye would just fit the ordinary parallax bound.
      const expected = !anticipated.lengthSq() || (steady && anticipated.dot(step) > 0)
      reuse = expected && mat.uniforms.clarity.value > 0 && withinMirrorBudget(camera, constrained, tracking)
      // A recent centred request can be valid for the main camera
      // even when its pixels came from a pan. Plan the same landscape,
      // then test the actual padded lens before skipping its reflection.
      checkPadded = reuse && projectedCentre
      if (checkPadded) reuse = false
      // At smaller angles the normal mirror already spans multiple frames.
      turning = levelStep && !reuse && (checkPadded || angle >= 0.032) && angle < 0.067 && water.getRenderTarget().width >= probe.width
      sweep.advance(camera, step, shoreMotion && levelStep && mirrorRange > 1.1 &&
        distanceSq < .059 && angle > .001 && angle < .067)
      // Uneven cadence can alternate padded turns and native views.
      // Never let a skipped native capture cancel the forward prefetch.
      canWarpCentre = false
      if (!turning && !reuse && slice && mirrorView && sweep.begin(camera, true)) {
        const range = mirrorView(frustum, vp, camera.position, crop, mirrorFrustum, sweep)
        canWarpCentre = Number.isFinite(range) && sweep.covered
      }
      if (real) mat.uniforms.trackShore.value = reuse && tracking
    },
    observe(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, depth: T.Texture, shift?: T.Vector2) {
      if (measureSurface || primeCoverage) coverage?.submit(renderer, camera, depth, shift)
    },
    animate(dt: number) {
      mat.uniforms.seconds.value += dt
      return animate
    },
    dispose() {
      effects?.dispose()
      frame?.dispose()
      coverage?.dispose()
      waves?.dispose()
      litter?.dispose()
      map.dispose()
      water.getRenderTarget().dispose()
    },
  }
}
