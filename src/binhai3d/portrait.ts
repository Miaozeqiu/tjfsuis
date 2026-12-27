import * as T from 'three'

// Only the moving cast needs a fresh shadow every frame. Reusing the main
// campus map would redraw thousands of static windows and leaves each time.
export const castLayer = 7
const vertexShader = 'varying vec2 v;void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}'
const composition = `
  varying vec2 v;
  uniform sampler2D imageMap,depthMap,castDepth;
  uniform vec2 size;
  uniform vec3 lens;
  float distanceAt(vec2 uv){
    float z=texture2D(depthMap,uv).x;
    return lens.x*lens.y/(lens.y-z*(lens.y-lens.x));
  }
  // History uses sRGB for colour and the spare alpha byte for logarithmic
  // view depth (roughly 2 percent per step at every distance).
  // Only reproject distant, opaque surfaces above the lawn. The depth
  // comparison rejects newly revealed walls, leaves, sky and passing actors.
  uniform sampler2D history;
  uniform mat4 toPrevious;
  uniform vec4 worldHeight;
  uniform bool moving;
  float tag(float d){return clamp(log2(d)*.133-.41,0.,1.);}
  vec4 resolveFacade(vec3 col, float d, float surface) {
    vec4 clip=vec4(v*2.-1.,texture2D(depthMap,v).x*2.-1.,1.);
    if(surface<.996||d<38.||d>min(1120.,lens.y*.998)||dot(worldHeight,clip)*d<.86)
      return vec4(col,0.);
    float marker=tag(d);
    if(!moving)return vec4(col,marker);
    vec4 before=toPrevious*clip;
    if(before.w<=.001)return vec4(col,marker);
    vec2 uv=.5+.5*before.xy/before.w;
    vec2 shift=(uv-v)*size;
    float travel=length(shift);
    if(max(abs(uv.x-.5),abs(uv.y-.5))>.498||travel>52.)return vec4(col,marker);
    vec4 last=texture2D(history,uv);
    float valid=1.-smoothstep(.004,.012,abs(last.a-tag(d*before.w)));
    // Correct just the interpolation lost in a fractional-pixel move.
    // Limit the correction near silhouettes and never sharpen a still.
    vec2 f=fract(shift);
    vec2 amount=.48*f*(1.-f);
    vec2 dx=vec2(1./size.x,0.),dy=vec2(0.,1./size.y);
    vec3 sharp=last.rgb;
    sharp+=amount.x*(last.rgb*2.-texture2D(history,uv-dx).rgb-texture2D(history,uv+dx).rgb);
    sharp+=amount.y*(last.rgb*2.-texture2D(history,uv-dy).rgb-texture2D(history,uv+dy).rgb);
    sharp=clamp(sharp,last.rgb-.047,last.rgb+.047);
    float blend=mix(.79,.46,smoothstep(.02,.31,travel))*(1.-smoothstep(24.,52.,travel));
    return vec4(mix(col,sharp,valid*blend*smoothstep(38.,88.,d)),marker);
  }
  uniform mat4 toLight;
  uniform bool movingShadow;

  float shadeAt(float d){
    if(d>28.||!movingShadow)return 0.;
    vec4 p=toLight*vec4(v*2.-1.,texture2D(depthMap,v).x*2.-1.,1.);
    vec3 projected=p.xyz/p.w*.5+.5;
    vec2 q=projected.xy;
    float edge=max(abs(q.x-.5),abs(q.y-.5));
    if(edge>.498)return 0.;
    float hit=0.;
    vec2 dir=vec2(1.,0.);
    float depthDifference=projected.z-texture2D(castDepth,q).r;
    float radius=mix(.0016,.0045,smoothstep(.003,.028,abs(depthDifference)));
    for(int i=0;i<10;++i){
      float z=texture2D(castDepth,q+dir*radius*sqrt(.05+.1*float(i))).r;
      hit+=smoothstep(.0016,.0053,projected.z-z);
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    return hit*.1*(1.-smoothstep(.405,.49,edge));
  }

  // Depth curvature over paired taps rejects planar slopes. Discard
  // pairs spanning a silhouette, so a nearby ear cannot darken a far wall.
  float occlusion(float d,float fur){
    if(d>168.)return 0.;
    float px=clamp(lens.z*.39/max(1.,d),3.,31.);
    float radius=max(.052,px*d/lens.z);
    vec2 dir=vec2(.91,.41);
    float shade=0.;
    for(int i=0;i<7;++i){
      float f=.148+.14*float(i);
      vec2 offset=dir*px*f/size;
      float span=radius*(.22+f);
      vec2 delta=(d-vec2(distanceAt(v+offset),distanceAt(v-offset)))/span;
      float bound=max(abs(delta.x),abs(delta.y));
      float weight=1.-smoothstep(1.4,3.4,bound);
      vec2 height=clamp(delta,-.82,.82);
      // Each tap can land on a tip while the centre sees the root.
      // Allow 12 mm per side in world space, independent of zoom.
      float pileBias=.024*fur/span;
      shade+=weight*max(0.,height.x+height.y-.084-pileBias);
      dir=mat2(.362,.932,-.932,.362)*dir;
    }
    return min(.127*shade,.43)*(1.-smoothstep(52.,168.,d));
  }

  vec3 shoulder(vec3 x){
    // Keep middle values open, only compress the sunlit end of the range.
    vec3 over=max(vec3(0.),x-.59);
    return min(x,vec3(.59))+over/(1.+2.22*over);
  }
  void main(){
    float d=distanceAt(v);
    vec4 pixel=texture2D(imageMap,v);
    vec3 col=pixel.rgb;
    // Fur writes zero, scenery one. At up to 4x MSAA their mixtures land
    // on quarters. Leaves contribute up to .20 between those steps. Bias
    // by one byte so rounding on RGBA8 never tags a fur edge as foliage.
    float fur=1.-smoothstep(0.,1./255.,pixel.a);
    float leaves=smoothstep(.008,.17,mod(pixel.a+1./255.,.25));
    float contact=occlusion(d,fur)*(1.-.24*fur-.76*leaves);
    float castMask=shadeAt(d);
    col*=1.-mix(vec3(1.22,1.18,.99),vec3(1.,1.,.91),fur)*contact;
    vec3 shadowTint=mix(vec3(.53,.525,.62),vec3(.805,.685,.64),fur);
    col*=mix(vec3(1.),shadowTint,castMask);

    // Cooler skylight in shade, butter-coloured light on high values.
    float lum=dot(col,vec3(.25,.65,.10));
    col=mix(vec3(lum),col,mix(1.036,.98,fur));
    float shade=1.-smoothstep(.024,.36,lum);
    col=col*mix(vec3(1.,.988,1.),vec3(1.028,1.,.96),smoothstep(.14,.82,lum));
    col=col*(1.02-.30*dot(v-.5,v-.5));
    col+=mix(vec3(.006,.006,.016),vec3(.003,.004,.011),fur)*shade;
    col=shoulder(max(vec3(0.),col));
    gl_FragColor=resolveFacade(col,d,pixel.a);
  }
`

// Ambient occlusion belongs to the surface that wrote depth. An overlay
// (fountain spray, dust or a contact shadow) still blends its usual RGB,
// but must not turn a fur or pavement sample into a leaf in the mask.
function keepSurfaceMask(material: T.Material) {
  if (!material.transparent || material.depthWrite || material.blending !== T.NormalBlending) return
  material.blending = T.CustomBlending
  material.blendSrc = material.premultipliedAlpha ? T.OneFactor : T.SrcAlphaFactor
  material.blendDst = T.OneMinusSrcAlphaFactor
  material.blendSrcAlpha = T.ZeroFactor
  material.blendDstAlpha = T.OneFactor
}

export function miniature(renderer: T.WebGLRenderer, scene?: T.Scene) {
  scene?.traverse((object) => {
    const material = (object as T.Mesh).material
    if (Array.isArray(material)) material.forEach(keepSurfaceMask)
    else if (material) keepSurfaceMask(material)
  })
  const size = new T.Vector2(),
    lens = new T.Vector3(),
    toLight = new T.Matrix4()
  const gl = renderer.getContext() as WebGL2RenderingContext
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const supported: Int32Array =
    gl.getInternalformatParameter(gl.RENDERBUFFER, hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES) ?? new Int32Array()
  const samples = Math.min(4, supported[0] ?? 0, renderer.capabilities.maxSamples)
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const target = new T.WebGLRenderTarget(1, 1, {
    type,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples,
  })
  // Only this offscreen image uses alpha as a material mask. The
  // composition pass always writes an opaque image to the canvas.
  target.texture.userData.furMask = true
  const cast = new T.WebGLRenderTarget(768, 768, {
    depthTexture: new T.DepthTexture(768, 768, T.UnsignedIntType),
  })
  const frame = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false, colorSpace: T.SRGBColorSpace })
  let history = frame(),
    current = frame()
  const previous = new T.Matrix4(),
    projection = new T.Matrix4(),
    inverse = new T.Matrix4()
  const lastEye = new T.Vector3(Infinity, 0, 0)
  const uniforms = {
    history: { value: history.texture },
    moving: { value: false },
    toPrevious: { value: new T.Matrix4() },
    worldHeight: { value: new T.Vector4() },
    imageMap: { value: target.texture },
    depthMap: { value: target.depthTexture },
    castDepth: { value: cast.depthTexture },
    toLight: { value: toLight },
    movingShadow: { value: false },
    size: { value: size },
    lens: { value: lens },
  }
  const finish = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: composition,
    depthTest: false,
    depthWrite: false,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), finish)
  const display = new T.Mesh(
    quad.geometry,
    new T.ShaderMaterial({
      vertexShader,
      uniforms: { resolved: { value: current.texture } },
      fragmentShader: `
      varying vec2 v;
      uniform sampler2D resolved;
      void main() {
        gl_FragColor = vec4(texture2D(resolved,v).rgb,1.);
        #include <colorspace_fragment>
      }
    `,
      depthTest: false,
      depthWrite: false,
    }),
  )
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const light = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 54)
  const shadowMaterial = new T.MeshDepthMaterial({ side: T.DoubleSide })
  light.layers.set(castLayer)
  const centre = new T.Vector3()
  return {
    render(world: T.Scene, view: T.PerspectiveCamera, shadowDistance: number, sun: T.DirectionalLight) {
      renderer.getDrawingBufferSize(size)
      // On a dense display 1.5² × 2 already gives more than four
      // coverage samples per CSS pixel. Use the actual capped pixel
      // ratio and change attachments only when resizing the target.
      if (target.width !== size.x || target.height !== size.y) {
        target.samples = renderer.getPixelRatio() >= 1.5 && supported.includes(2) ? Math.min(2, samples) : samples
        target.setSize(size.x, size.y)
      }
      lens.set(view.near, view.far, size.y * view.projectionMatrix.elements[5] * 0.34)
      renderer.setRenderTarget(target)
      renderer.render(world, view)
      view.getWorldDirection(centre).multiplyScalar(Math.min(8, shadowDistance)).add(view.position)
      centre.y = 0
      uniforms.movingShadow.value =
        view.position.y < 23 &&
        world.children.some(
          (o) =>
            o.visible &&
            (o.userData.classmate || o.userData.drivable) &&
            o.position.distanceToSquared(centre) < 182,
        )
      if (uniforms.movingShadow.value) {
        light.position.subVectors(sun.position, sun.target.position).setLength(26).add(centre)
        light.lookAt(centre)
        const old = world.overrideMaterial,
          sky = world.background
        world.overrideMaterial = shadowMaterial
        world.background = null
        renderer.setRenderTarget(cast)
        renderer.render(world, light)
        world.overrideMaterial = old
        world.background = sky
        toLight
          .multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
          .multiply(view.matrixWorld)
          .multiply(view.projectionMatrixInverse)
      }
      projection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
      inverse.multiplyMatrices(view.matrixWorld, view.projectionMatrixInverse)
      const m = inverse.elements
      uniforms.worldHeight.value.set(m[1], m[5], m[9], m[13])
      // Do not reuse a different framing after a resize or campus jump.
      uniforms.moving.value =
        history.width === size.x &&
        history.height === size.y &&
        lastEye.distanceToSquared(view.position) < 8 * 8 &&
        !projection.equals(previous)
      lastEye.copy(view.position)
      uniforms.toPrevious.value.multiplyMatrices(previous, inverse)
      previous.copy(projection)
      current.setSize(size.x, size.y)
      uniforms.history.value = history.texture
      renderer.setRenderTarget(current)
      renderer.render(quad, ortho)
      renderer.setRenderTarget(null)
      display.material.uniforms.resolved.value = current.texture
      renderer.render(display, ortho)
      const saved = history
      history = current
      current = saved
    },
    dispose() {
      for (const resource of [
        target,
        cast,
        finish,
        shadowMaterial,
        quad.geometry,
        current,
        history,
        display.material,
      ])
        resource.dispose()
    },
  }
}
