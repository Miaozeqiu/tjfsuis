import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lake, island, outer, seaHill } from '../campus/binhaiPlan'

// All three surfaces share one horizontal plane, so they can use the same
// reflected camera and one shoreline texture. Coordinates are campus metres.
const level = 0.048
const basins = [
  [-196, -194, -77, 9],
  [-1150, -546, -197, 159],
  [-50, -331, -32, -313],
]
const boxes = basins.map(([x, z, u, v]) => new T.Box3(new T.Vector3(x, level, z), new T.Vector3(u, level, v)))

// A distant strip of water only samples a small part of the reflected
// image. Bound that area in the player's clip space, then reflect the
// frustum in the water plane. Reflector also flips the horizontal axis,
// which cancels between the texture coordinates and the mirrored view.
function waterView() {
  const tiles: T.Box3[] = []
  for (const [left, near, right, far] of basins) {
    const stride = right - left > 200 ? 36 : 12
    for (let x = left; x < right; x += stride)
      for (let z = near; z < far; z += stride)
        tiles.push(new T.Box3(
          new T.Vector3(x, level, z),
          new T.Vector3(Math.min(x + stride, right), level, Math.min(z + stride, far)),
        ).expandByScalar(.2))
  }
  const flip = new T.Matrix4().makeScale(1, -1, 1).setPosition(0, level * 2, 0)
  const clip = new T.Matrix4()
  const sample = new T.Frustum()
  const bounds = new T.Box3()
  const tmp = new T.Box3()
  const corner = new T.Vector3()
  return (view: T.Frustum, vp: T.Matrix4) => {
    bounds.makeEmpty()
    const plane = view.planes[5]
    for (const tile of tiles) {
      if (!view.intersectsBox(tile)) continue
      const { min, max } = tile
      const n = plane.normal
      // Underfoot, a tile can straddle the lens. Use the full scene in
      // that case instead of dividing by a vanishing homogeneous W.
      corner.set(n.x > 0 ? min.x : max.x, n.y > 0 ? min.y : max.y, n.z > 0 ? min.z : max.z)
      if (plane.distanceToPoint(corner) <= 0) return null
      bounds.union(tmp.copy(tile).applyMatrix4(vp))
    }
    if (bounds.isEmpty()) return null
    // Allow for the maximum ripple warp, subpixel filtering and the
    // bounded drift between consecutive captures (in NDC, not UVs).
    const x0 = Math.max(-1, bounds.min.x - .09), x1 = Math.min(1, bounds.max.x + .09)
    const y0 = Math.max(-1, bounds.min.y - .16), y1 = Math.min(1, bounds.max.y + .16)
    if (x0 >= x1 || y0 >= y1) return null
    clip.makeScale(2 / (x1 - x0), 2 / (y1 - y0), 1)
    clip.setPosition(-(x1 + x0) / (x1 - x0), -(y1 + y0) / (y1 - y0), 0)
    sample.setFromProjectionMatrix(clip.multiply(vp).multiply(flip))
    // Reflector replaces the depth row with an oblique clipping plane.
    // Only use the four side planes for rejection here.
    for (let i = 4; i < 6; i++) sample.planes[i].setComponents(0, 1, 0, 1e6)
    return sample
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

function shoreline() {
  const canvas = document.createElement('canvas')
  canvas.width = 1664
  canvas.height = 2304
  const c = canvas.getContext('2d', { alpha: false })!
  c.scale(4, 4)
  c.translate(440, 478)
  const land = new Path2D()
  land.rect(-440, -478, 416, 576)
  function basin(path: Path2D, depth: number) {
    land.addPath(path)
    c.save()
    c.clip(path, 'evenodd')
    c.fillStyle = 'white'
    c.fill(path, 'evenodd')
    c.lineJoin = 'round'
    // Distance to the closest bank, including the island. Reserve the
    // first quarter of the red channel for antialiasing the land mask.
    for (let i = 40; i >= 0; i--) {
      const gray = 64 + Math.round((191 * i) / 40)
      c.strokeStyle = 'rgb(' + gray + ',' + gray + ',' + gray + ')'
      c.lineWidth = (2 * (i + 0.5) * depth) / 40
      c.stroke(path)
    }
    c.restore()
  }
  const pond = new Path2D(lake)
  pond.addPath(new Path2D(island))
  basin(pond, 9)
  const pool = new Path2D()
  pool.arc(-41, -322, 8.49, 0, Math.PI * 2)
  basin(pool, 3.2)
  c.fillStyle = 'black'
  c.fill(land, 'evenodd')
  // Reuse the left-hand 966 pixels of the mask. Keep the original
  // quarter-metre shore detail on the campus side. A separate UV
  // rectangle gives the much larger outer lake one sample per metre.
  c.setTransform(1, 0, 0, 1, 1160, 560)
  c.beginPath()
  c.rect(-1160, -560, 966, 760)
  c.clip()
  const distant = new Path2D(outer)
  distant.addPath(new Path2D(seaHill))
  basin(distant, 14)
  c.fillStyle = 'black'
  const dry = new Path2D()
  dry.rect(-1160, -560, 966, 760)
  dry.addPath(distant)
  c.fill(dry, 'evenodd')
  const texture = new T.CanvasTexture(canvas)
  texture.flipY = false
  return texture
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
const fragmentShader = `
  uniform sampler2D shore;
  uniform sampler2D tDiffuse;
  uniform float seconds;
  uniform float clarity;
  #ifdef PHOTO_WATER
    uniform sampler2D lakeSky;
    uniform bool hasLakeSky;
  #endif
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
    #ifdef PHOTO_WATER
      vec3 base=mix(vec3(.028,.081,.069),vec3(.119,.182,.123),shallows);
      if (p.x > -196. && p.x < -77.) {
        // B06 looks down into pale sediment. In P31 and A25 the longer
        // path through the water suppresses the warm light from the bed.
        float silt=noise(.061*p+.22*swell);
        vec3 bed=mix(vec3(.241,.232,.096),vec3(.355,.317,.156),silt);
        float cosWater=sqrt(1.-.5625*grazing*(2.-grazing));
        float path=(.18+.56*depth+.16*(1.-silt))/cosWater;
        // Diffuse light from the suspended sediment dominates a steep
        // view. Low angles also pick up the cool light of the sky.
        vec3 extinction=mix(vec3(.40,.27,.38),vec3(1.32,.61,.74),smoothstep(.03,.69,grazing));
        vec3 transmission=exp(-extinction*path);
        base=mix(vec3(.035,.114,.143),bed,transmission);
      }
    #else
      vec3 base=mix(vec3(.038,.232,.317),vec3(.162,.476,.438),shallows);
      base*=.957+.085*noise(.19*p+.27*swell);
    #endif
    #ifdef PHOTO_WATER
      base*=.965+.07*swell+.028*wave.y;
    #else
      base*=.92+.23*swell+.14*wave.y;
    #endif
    float shadow=getShadowMask();
    base*=mix(vec3(.61,.59,.8),vec3(1.),shadow);

    #ifdef PHOTO_WATER
      vec3 rippleNormal=normalize(vec3(.093*slope.x,1.,.132*slope.y));
      vec3 toEye=normalize(eye);
      vec3 reflected=vec3(.68,.71,.72);
      if(clarity<1.){
        // A15, A25: beyond the live mirror range use the same sky as the
        // campus. Large calm patches alternate with wind-roughened water.
        vec3 ray=reflect(-toEye,rippleNormal);
        float gust=noise(wind*vec2(.016,.063)+swell*.14+t*.009);
        if(hasLakeSky){
          float elevation=max(.075,ray.y+.051*(gust-.5));
          vec2 uv=vec2(.5+atan(ray.z,ray.x)*.159155,.5+asin(min(1.,elevation))*.31831);
          vec3 cloud=textureLod(lakeSky,uv,0.).rgb;
          vec3 diffuse=cloud/(.54+.72*dot(cloud,vec3(.2126,.7152,.0722)));
          reflected=mix(vec3(.72,.697,.625),diffuse*vec3(.89,.94,1.),.38+.42*gust);
        }
        // Trace the reflected ray towards the *opposite* bank in the existing
        // shoreline atlas. A close bank behind the viewer casts no reflection.
        // The two rectangles have different resolutions (1 and .25 m/texel).
        vec2 metres=p.x< -196.5?vec2(966.,760.):vec2(416.,576.);
        vec2 size=p.x< -196.5?vec2(1664.,2304.):metres;
        vec2 stepUV=ray.xz/size*(1.9+.72*gust)/max(.145,ray.y);
        float border=0.;
        for(int i=1;i<=4;i++){
          vec2 at=shoreUV+stepUV*float(i);
          vec2 margin=min(at,metres/size-at);
          float land=1.-smoothstep(.06,.47,textureLod(shore,at,0.).r);
          border+=land*step(0.,min(margin.x,margin.y))*(.42-.063*float(i));
        }
        reflected=mix(reflected,vec3(.039,.066,.049),border*(.84+.16*swell));
        reflected*=.87+.21*gust;
      }
    #else
      vec3 reflected=vec3(.49,.78,1.);
    #endif
    if(clarity>0.){
      vec2 uv=mirror.xy/mirror.w;
      vec2 warp=slope*vec2(.011,.027)*(.54+grazing);
      #ifdef PHOTO_WATER
        warp*=mix(.23,1.,detail);
      #else
        warp*=mix(.24,.83,detail);
      #endif
      reflected=mix(reflected,texture2D(tDiffuse,clamp(uv+warp,.001,.999)).rgb,clarity);
    }
    #ifdef PHOTO_WATER
      float edge=1.-clamp(dot(rippleNormal,toEye),0.,1.);
      // Include rough, unresolved reflections between small wave crests.
      float fresnel=.029+.94*pow(edge,4.7)+.135*edge*(1.-pow(edge,3.));
    #else
      float fresnel=.12+.39*grazing*grazing;
    #endif
    vec3 color=mix(base,reflected,fresnel*(1.-.36*shallows));
    // Broken pale crests along the shoreline and little moving sun flecks.
    float bank=depth*9.+.15*sin(t*1.5+p.x*.78)+.18*(swell-.5);
    float rim=1.-smoothstep(.02,.29,abs(bank-.18));
    float wash=1.-smoothstep(.02,.14,abs(bank-.83-.22*sin(t+3.*swell)));
    #ifndef PHOTO_WATER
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
    #elif NUM_DIR_LIGHTS > 0
      // Wind-roughened surface. Broaden the sun lobe below pixel scale.
      vec3 sun=normalize(directionalLights[0].direction*mat3(viewMatrix));
      vec3 halfway=normalize(sun+toEye);
      float gloss=mix(270.,1380.,detail);
      float glint=pow(clamp(dot(rippleNormal,halfway),0.,1.),gloss);
      color+=directionalLights[0].color*shadow*glint*(.065+.31*detail)*(.38+fresnel);
    #endif
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`

export function addWater(scene: T.Scene, real = false) {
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
      fragmentShader: (real ? '#define PHOTO_WATER\n' : '') + fragmentShader,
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
  if (real) {
    const sky = scene.environment?.mapping === T.EquirectangularReflectionMapping ? scene.environment : null
    mat.uniforms.lakeSky = { value: sky }
    mat.uniforms.hasLakeSky = { value: !!sky }
  }
  mat.lights = true
  mat.fog = true
  const map = shoreline()
  mat.uniforms.shore.value = map
  water.getRenderTarget().texture.type = T.UnsignedByteType
  water.rotation.x = -Math.PI / 2
  water.position.y = level
  water.receiveShadow = true
  water.name = 'campus-water'
  scene.add(water)

  let configured = false
  const renderReflection = water.onBeforeRender.bind(water)
  const frustum = new T.Frustum(),
    vp = new T.Matrix4(),
    previous = new T.Matrix4()
  const distanceToLake = lakeRange()
  let mirrorView: ReturnType<typeof waterView> | undefined
  const reflectedEye = new T.Vector3(Infinity, 0, 0),
    reflectedAim = new T.Quaternion(),
    reflectedLens = new T.Vector2(),
    lastView = new T.Matrix4()
  let mirrorRange = 0,
    lightChanged = false,
    pending = false
  let animate = false
  let reuse = false
  function canReuse(camera: T.PerspectiveCamera) {
    // The cached textureMatrix still projects onto the same water plane.
    // Bound drift at the closest visible bank, including rotations and zoom.
    // Allow head bob below a texel, but always refresh close to the shore.
    const lens = camera.projectionMatrix.elements
    const minimumRange = real ? 36 : 9
    if (configured && !lightChanged && mirrorRange > minimumRange && !lastView.equals(vp)) {
      const target = water.getRenderTarget()
      const focal = Math.max(target.width * lens[0], target.height * lens[5]) * 0.5
      const zoom =
        Math.max(
          target.width * Math.abs(1 - reflectedLens.x / lens[0]),
          target.height * Math.abs(1 - reflectedLens.y / lens[5]),
        ) * 0.5
      const turn = reflectedAim.angleTo(camera.quaternion)
      const shift = reflectedEye.distanceTo(camera.position) / mirrorRange
      const drift = zoom + focal * (shift + 1.55 * turn)
      const tolerance = real ? 1 + 2 * T.MathUtils.smoothstep(mirrorRange, 56, 125) : 0.92
      return drift < tolerance
    }
    return false
  }
  // Ripples still move on the GPU between camera or lighting changes.
  water.onBeforeRender = (renderer, world, camera, geometry, material, group) => {
    if (mat.uniforms.clarity.value > 0 && (lightChanged || !previous.equals(vp))) {
      const lens = camera.projectionMatrix.elements
      if (reuse) {
        lastView.copy(vp)
        pending = true
        return
      }
      // Match the daylight pass on desktop without clipping bright reflected sky.
      if (!configured) {
        configured = true
        if (real && renderer.domElement.clientWidth >= 700) {
          const target = water.getRenderTarget()
          if (renderer.extensions.has('EXT_color_buffer_float')) target.texture.type = T.HalfFloatType
          target.setSize(960, 540)
        }
      }
      renderReflection(renderer, world, camera, geometry, material, group)
      previous.copy(vp)
      lightChanged = false
      reflectedEye.copy(camera.position)
      reflectedAim.copy(camera.quaternion)
      reflectedLens.set(lens[0], lens[5])
    }
  }
  return {
    // One exact render on the first stationary frame. No interval, and
    // no difference between approaching a view from either direction.
    get pending() {
      return pending
    },
    // undefined = no mirror render, null = full mirror, otherwise keep
    // everything seen by either the camera or this reflection frustum.
    reflection() {
      if (reuse || !mat.uniforms.clarity.value || (!lightChanged && previous.equals(vp))) return
      mirrorView ??= waterView()
      return mirrorView(frustum, vp)
    },
    update(camera: T.PerspectiveCamera, refreshLight = false) {
      pending = false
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
      animate = range < 85
      // Keep the reflected shore in oblique aerial views of the inner lake.
      // A glimpse of the outer reservoir alone should not trigger the extra pass.
      const aerial = real && camera.position.y > 18 && inlet < 290
      const near = 1 - T.MathUtils.smoothstep(range, 80, 130)
      const lakeReflection = aerial
        ? (1 - T.MathUtils.smoothstep(inlet, 215, 290)) * T.MathUtils.smoothstep(camera.position.y, 18, 42)
        : 0
      mat.uniforms.clarity.value = Math.max(near, lakeReflection)
      reuse = mat.uniforms.clarity.value > 0 && canReuse(camera)
    },
    animate(dt: number) {
      mat.uniforms.seconds.value += dt
      return animate
    },
    dispose() {
      map.dispose()
      water.getRenderTarget().dispose()
    },
  }
}
