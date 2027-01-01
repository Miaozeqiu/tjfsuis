import * as T from 'three'
import { speedReuse } from './renderPolicy'

// Keep one pre-exposure, world-only HDR and depth sample. Reuse ends
// at the first displacement, age or frame-count limit.
// The live roster is never drawn into it. The sight, exposure, projectiles
// and contact shadows are all evaluated using the current camera.
const reproject = `
  uniform mat4 earlier;
  #ifdef PROBE_FOREGROUND
    uniform mat4 projectionMatrix;
  #endif
  uniform sampler2D colour, depth;
  uniform vec2 dimensions, margin;
  uniform bool second;
  float readDepth(vec2 uv){return textureLod(depth,uv,0.).r;}
  void main(){
    if(!second){
      ivec2 pixel=ivec2(gl_FragCoord.xy+margin);
      gl_FragColor=texelFetch(colour,pixel,0);
      gl_FragDepth=texelFetch(depth,pixel,0).x;
      return;
    }
    // In the saved camera UV coordinates on a ray are linear
    // in its projected depth. Keep the closest fixed point at a step.
    vec4 farClip=earlier*vec4(2.*gl_FragCoord.xy/dimensions-1.,1.,1.);
    vec4 col=earlier[2];
    vec3 ray=farClip.xyz/farClip.w;
    vec2 slope=(col.xy-ray.xy*col.w)/(col.z-ray.z*col.w);
    vec3 base=ray*.5+.5;
    float z=readDepth(base.xy);
    #ifdef PROBE_FOREGROUND
      // The old ray can hit sky just outside a pillar. A second seed at
      // three metres can find its newly exposed silhouette. Project it
      // with this lens so it works with different near and far planes.
      float seed=.5*(1.-projectionMatrix[2].z+projectionMatrix[3].z/3.);
      z=min(z,readDepth(base.xy+slope*(seed-base.z)));
    #endif
    vec2 uv=base.xy+slope*(z-base.z);
    float d=readDepth(uv);
    vec2 next=base.xy+slope*(d-base.z);
    float d1=readDepth(next);
    vec2 third=base.xy+slope*(d1-base.z);
    float d2=readDepth(third);
    float e=abs(d-z),e1=abs(d1-d),e2=abs(d2-d1);
    if(e2<=min(e,e1)){ uv=third;d=d2; }
    else if(e1<e){ uv=next;d=d1; }
    vec2 grid=vec2(textureSize(colour,0));
    vec2 p=uv*grid-.5;
    ivec2 origin=ivec2(clamp(floor(p),vec2(0.),grid-2.));
    vec2 f=fract(p);
    vec4 plane=vec4(texelFetch(depth,origin,0).r,texelFetch(depth,origin+ivec2(1,0),0).r,
                    texelFetch(depth,origin+ivec2(0,1),0).r,texelFetch(depth,origin+ivec2(1,1),0).r);
    // Reconstruct slope on continuous ground. Never interpolate onto
    // the sky across the edge of a handrail or window mullion.
    vec4 valid=step(abs(plane-d),vec4((1.-d)*.028+.000001));
    vec4 weights=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y)*valid;
    float weight=dot(weights,vec4(1.));
    d+=dot(plane-d,weights)/max(.001,weight);
    vec2 delta=slope*(d-base.z)+base.xy-uv;
    if(dot(delta,delta)<1e-5){
      uv+=delta;
      p=uv*grid-.5;
      f=fract(p);
    }
    float zp=d*2.-1.;
    float dz=(farClip.z-zp*farClip.w)/(zp*col.w-col.z);
    gl_FragDepth=clamp(1.+.5*dz,0.,1.);
    vec2 sub=mix(f,f*f*(3.-2.*f),.5);
    vec2 sampleAt=mix(sub,step(vec2(.5),f),.75*(1.-weight));
    vec2 pixel=(floor(p)+.5+sampleAt)/grid;
    vec3 center=textureLod(colour,pixel,0.).rgb;
    vec3 left=textureLod(colour,pixel-vec2(1./grid.x,0.),0.).rgb;
    vec3 right=textureLod(colour,pixel+vec2(1./grid.x,0.),0.).rgb;
    vec3 up=textureLod(colour,pixel+vec2(0.,1./grid.y),0.).rgb;
    vec3 down=textureLod(colour,pixel-vec2(0.,1./grid.y),0.).rgb;
    vec2 edge=f*(1.-f);
    vec3 high=(2.*center-right-left)*edge.x+(2.*center-up-down)*edge.y;
    // HDR alpha, when present, is the roughness used by localSpecular.
    // Select a real material at the new sample, never a mix of sky
    // and glass that invents a new reflecting surface at the join.
    ivec2 texel=ivec2(clamp(floor(pixel*grid),vec2(0.),grid-1.));
    float roughness=texelFetch(colour,texel,0).a;
    gl_FragColor=vec4(max(vec3(0.),center+clamp(.50*high,-.32*center,.47*center)),roughness);
  }
`

export function handheldMotion() {
  const eye = new T.Vector3(),
    facing = new T.Quaternion(),
    lens = new T.Matrix4()
  let last = -Infinity
  return (
    camera: T.PerspectiveCamera,
    canvas: HTMLCanvasElement,
    output: T.WebGLRenderTarget,
    enabled: boolean,
  ) => {
    if (!enabled || output.texture.type !== T.HalfFloatType) {
      last = -Infinity
      return false
    }
    const now = performance.now()
    const distance = eye.distanceToSquared(camera.position)
    const orientation = Math.abs(facing.dot(camera.quaternion))
    const steady =
      now > last &&
      now - last < 30 &&
      distance < 0.017 &&
      orientation > 0.999984 &&
      (distance > 0 || orientation < 0.999999999999) &&
      output.width === canvas.width &&
      output.height === canvas.height &&
      lens.equals(camera.projectionMatrix)
    last = now
    eye.copy(camera.position)
    facing.copy(camera.quaternion)
    lens.copy(camera.projectionMatrix)
    return steady
  }
}
const fineDetail =
  /^foliage-.*-lod[01]$|^shoot-tips-|^willow-strands|^blossom-shoots-|^lawn-|^bark-.*-lod0$|^arbour-leaves$|^hedge-shoots$|^lotus-(flowers|leaves)$|^shrub-sprigs$|^plaza-flowers$|^basket-(cord|supports|glass)|^cut-kerbs$/

// Keep the fabric, thin canopy members and the sign in the same pass.
// A single depth layer can't represent the sky visible through the ribs.
export function movingDetail(name: string, handheld: boolean) {
  return fineDetail.test(name) || (!handheld && name.startsWith('south-'))
}

// Draw the complete reveal, glazing and mullions together. Reusing one
// side of a thin window bar can shift its silhouette across the glass.
export function liveOpenings(group: T.Object3D | null, handheld: boolean) {
  return !handheld && group?.name.startsWith('recesses-')
}

export function landscapeShift(handheld = false) {
  // Work in whole derivative quads. A capture keeps the native spacing,
  // with some of its horizontal margin shifted into the turn. Reserve the
  // old walking margin behind us as well, for parallax and a quick reversal.
  const padX = (h: number) => Math.ceil(h * (handheld ? 0.011 : 0.032)) * 2
  const padY = (h: number) => Math.ceil(h * (handheld ? 0.008 : 0.024)) * 2
  let pan = 0
  function widenLens(view: T.Matrix4, width: number, height: number) {
    const w = width + 2 * padX(height)
    const sx = width / w
    const sy = height / (height + 2 * padY(height))
    const lens = view.elements
    lens[0] *= sx
    lens[8] = lens[8] * sx + (2 * pan) / w
    lens[5] *= sy
    lens[9] *= sy
  }
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    colorSpace: T.LinearSRGBColorSpace,
  })
  const margin = { value: new T.Vector2() }
  const dimensions = { value: new T.Vector2() }
  const second = { value: false }
  const earlier = { value: new T.Matrix4() }
  const material = new T.ShaderMaterial({
    name: 'MovingLandscape',
    defines: handheld ? {} : { PROBE_FOREGROUND: 1 },
    uniforms: {
      colour: { value: frame.texture },
      depth: { value: frame.depthTexture },
      dimensions,
      margin,
      second,
      earlier,
    },
    depthFunc: T.AlwaysDepth,
    blending: T.NoBlending,
    vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: reproject,
  })
  const surface = new T.BufferGeometry()
  surface.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const background = new T.Mesh(surface, material)
  background.frustumCulled = false
  background.renderOrder = -Infinity
  const stage = new T.Scene()
  stage.name = 'LiveForeground'
  stage.add(background)
  const right = new T.Vector3()
  const aim = new T.Vector3()
  const test = new T.Matrix4()
  // The far part of a view transforms projectively. All four corners
  // must lie inside the old lens, with three texels for jitter and filtering.
  function covered(camera: T.PerspectiveCamera) {
    test.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    test.premultiply(previous)
    const a = test.elements
    const maxX = 1 - 6 / frame.width
    const maxY = 1 - 6 / frame.height
    for (let y = -1; y <= 1; y += 2) {
      for (let x = -1; x <= 1; x += 2) {
        const u = a[0] * x + a[4] * y + a[8] + a[12]
        const v = a[1] * x + a[5] * y + a[9] + a[13]
        const w = a[3] * x + a[7] * y + a[11] + a[15]
        if (Math.abs(u) > w * maxX || Math.abs(v) > w * maxY) return false
      }
    }
    return true
  }
  const previous = new T.Matrix4(),
    ray = new T.Matrix4(),
    projection = new T.Matrix4(),
    inverse = new T.Matrix4()
  const eye = new T.Vector3(),
    facing = new T.Quaternion()
  let then = -Infinity,
    now = -Infinity
  const lights: T.Object3D[] = []
  // Always rasterise fine cutouts against the restored depth. A lookup
  // can fill the gap between two thin blades, or leave a basket net
  // behind after its pole is already in the new camera.
  const thin: T.Object3D[] = []
  const front: T.Object3D[] = []
  let saved: T.Scene | undefined
  let remaining = 0,
    childCount = 0
  function collect(world: T.Scene) {
    thin.length = 0
    // The walking culler draws its own InstancedMesh copies inside
    // a container. Include the copies as well as the originals.
    for (const child of world.children) {
      if (movingDetail(child.name, handheld)) thin.push(child)
      else if (liveOpenings(child, handheld)) thin.push(...child.children)
      else if (child.userData.walkingBatches)
        for (const view of child.children) {
          if (movingDetail(view.name, handheld)) thin.push(view)
        }
    }
    saved = world
    childCount = world.children.length
  }
  return {
    material,
    widenLens,
    // Preserve physical size at stop/start. A fixed view uses only the
    // lower-left native rectangle, with zero offset for texelFetch.
    still(width: number, height: number) {
      then = -Infinity
      frame.setSize(width + padX(height) * 2, height + padY(height) * 2)
      frame.viewport.set(0, 0, width, height)
      return frame
    },
    invalidate() {
      then = -Infinity
    },
    // Choose on the unjittered lens before the CPU scans batches. The
    // draw and visibility passes must use exactly the same decision.
    plan(
      renderer: T.WebGLRenderer,
      world: T.Scene,
      camera: T.PerspectiveCamera,
      output: T.WebGLRenderTarget,
      fast: boolean,
    ) {
      now = performance.now()
      if (saved !== world || childCount !== world.children.length) {
        then = -Infinity
        collect(world)
      }
      const { width, height } = output
      const compact = !handheld && output.texture.type === T.UnsignedInt101111Type
      const type = compact ? T.UnsignedInt101111Type : T.HalfFloatType
      if (type !== frame.texture.type) {
        frame.dispose()
        frame.texture.type = type
        frame.texture.format = compact ? T.RGBFormat : T.RGBAFormat
        then = -Infinity
      }
      second.value =
        remaining > 0 &&
        now > then &&
        now - then < (fast ? speedReuse.ms : 26) &&
        !renderer.shadowMap.needsUpdate &&
        width === dimensions.value.x &&
        height === dimensions.value.y &&
        Math.abs(facing.dot(camera.quaternion)) > (handheld ? 0.999984 : 0.99945) &&
        eye.distanceToSquared(camera.position) < (fast ? speedReuse.distanceSq : 0.017) &&
        camera.projectionMatrix.elements[10] === projection.elements[10] &&
        camera.projectionMatrix.elements[14] === projection.elements[14] &&
        camera.projectionMatrix.elements[0] === projection.elements[0] &&
        camera.projectionMatrix.elements[5] === projection.elements[5]
      if (!handheld) {
        if (second.value && !covered(camera)) second.value = false
        if (!second.value) {
          right.set(1, 0, 0).applyQuaternion(facing)
          aim.set(0, 0, -1).applyQuaternion(camera.quaternion)
          const yaw = right.dot(aim)
          const reserve = Math.ceil(height * 0.011) * 2
          pan = Math.abs(yaw) > 0.009 ? Math.sign(yaw) * (padX(height) - reserve) : 0
        }
      }
      return second.value
    },
    draw(
      renderer: T.WebGLRenderer,
      world: T.Scene,
      camera: T.PerspectiveCamera,
      actors: T.Group,
      output: T.WebGLRenderTarget,
      fast: boolean,
    ) {
      front.length = 0
      for (const mesh of thin) if (mesh.visible && mesh.parent?.visible) front.push(mesh)
      const { width, height } = output
      if (second.value) {
        remaining--
        ray.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
        earlier.value.multiplyMatrices(previous, ray)
      } else {
        const active = actors.visible
        eye.copy(camera.position)
        facing.copy(camera.quaternion)
        projection.copy(camera.projectionMatrix)
        inverse.copy(camera.projectionMatrixInverse)
        const x = padX(height),
          y = padY(height)
        dimensions.value.set(width, height)
        margin.value.set(x - pan, y)
        frame.setSize(width + x * 2, height + y * 2)
        frame.viewport.set(0, 0, frame.width, frame.height)
        try {
          then = -Infinity
          for (const part of front) part.visible = false
          actors.visible = false
          widenLens(camera.projectionMatrix, width, height)
          camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
          previous.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
          renderer.setRenderTarget(frame)
          renderer.render(world, camera)
        } finally {
          actors.visible = active
          for (const part of front) part.visible = true
          camera.projectionMatrix.copy(projection)
          camera.projectionMatrixInverse.copy(inverse)
        }
        lights.length = 0
        for (const child of world.children) if ((child as T.Light).isLight) lights.push(child)
        // Additional reuse is bounded by total displacement and age.
        // At 60 Hz this means one previous view, or two in speed mode.
        remaining = fast ? 3 : 2
        then = now
      }
      stage.environment = world.environment
      stage.environmentRotation.copy(world.environmentRotation)
      stage.environmentIntensity = world.environmentIntensity
      stage.fog = world.fog
      // Borrow the draw list only. Reparenting would break animation
      // bindings and remove the meshes from the next shadow pass.
      stage.children.push(...lights, ...front, actors)
      try {
        renderer.setRenderTarget(output)
        renderer.render(stage, camera)
      } finally {
        stage.children.length = 1
      }
    },
    release() {
      then = -Infinity
      frame.setSize(1, 1)
      saved = undefined
      front.length = thin.length = lights.length = 0
    },
    dispose() {
      material.dispose()
      surface.dispose()
      frame.dispose()
    },
  }
}
