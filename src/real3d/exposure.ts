import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

// One fragment reduces the existing HDR pyramid. Sample equal screen areas,
// downweight the sky and meter in stops so a window or a specular glint
// cannot set the exposure for the whole scene. Never include the viewmodel.
const fragmentShader = `
  uniform sampler2D image, depth, previous;
  uniform float level, skyDepth, elapsed;
  uniform bool cut, street;
  void main(){
    vec2 meter=vec2(0.);
    for(int y=0;y<8;y++) for(int x=0;x<12;x++){
      vec2 uv=(vec2(x,y)+.5)/vec2(12.,8.);
      vec2 p=uv*2.-1.;
      float weight=1.-.42*dot(p,p);
      float d=textureLod(depth,uv,0.).r;
      weight*=d>skyDepth?.18:1.;
      vec3 light=textureLod(image,uv,level).rgb;
      float lum=dot(light,vec3(.2126,.7152,.0722));
      float ev=log2(max(.005,lum));
      if(street){
        // Estimate the 13-stop log average in the existing image pyramid.
        // No CPU readback or exposure feedback from the foreground layer.
        meter+=vec2(clamp(ev,-8.,5.),1.);
      }else meter+=vec2(clamp(ev,-7.,2.),1.)*weight;
    }
    // Preserve the difference between the courtyard and the interior.
    float shift=log2(.18)-meter.x/meter.y;
    float goal=street?clamp(shift,-.2,.225):clamp(shift*.34,-.19,.32);
    vec2 last=texelFetch(previous,ivec2(0),0).rg;
    float start=cut?goal:mix(last.x,last.y,elapsed);
    gl_FragColor=vec4(start,goal,0.,1.);
  }
`

export function exposureMeter(image: T.Texture, depth: T.DepthTexture) {
  const makeTarget = () => new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  const buffers = [makeTarget(), makeTarget()]
  const exposure = { value: null as T.Texture | null }
  const elapsed = { value: 1 }
  const uniforms = {
    image: { value: image },
    depth: { value: depth },
    previous: exposure,
    level: { value: 0 },
    skyDepth: { value: 1 },
    cut: { value: true },
    street: { value: false },
    elapsed,
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader,
  })
  const quad = new FullScreenQuad(material)
  const world = new T.Matrix4(), lens = new T.Matrix4(), eye = new T.Vector3()
  let frame = 0, adapting = false, age = 0, changed = false
  return {
    uniforms: { exposure, elapsed },
    invalidate(street: boolean) {
      uniforms.street.value = street
      changed = true
    },
    measure(
      renderer: T.WebGLRenderer,
      camera: T.PerspectiveCamera,
      size: T.Vector2,
      source?: T.WebGLRenderTarget,
    ) {
      if (
        !changed &&
        exposure.value &&
        world.equals(camera.matrixWorld) &&
        lens.equals(camera.projectionMatrix)
      )
        return
      const cut = changed || !exposure.value || eye.distanceToSquared(camera.position) > 36
      changed = false
      world.copy(camera.matrixWorld)
      lens.copy(camera.projectionMatrix)
      eye.copy(camera.position)
      uniforms.image.value = source?.texture ?? image
      uniforms.depth.value = source?.depthTexture ?? depth
      uniforms.cut.value = cut
      uniforms.level.value = Math.max(0, Math.log2(Math.min(size.x / 12, size.y / 8)) - 0.7)
      uniforms.skyDepth.value = (1 - camera.near / (camera.far * 0.78)) / (1 - camera.near / camera.far)
      const next = buffers[frame]
      renderer.setRenderTarget(next)
      quad.render(renderer)
      exposure.value = next.texture
      frame ^= 1
      age = 0
      adapting = !cut
      elapsed.value = cut ? 1 : 0
    },
    // Drive adaptation from the tour clock. Repeated shadow and reflection
    // passes at the same instant must not advance time or alter brightness.
    advance(dt: number) {
      if (!adapting || dt <= 0) return false
      age += dt
      adapting = age < 0.65
      elapsed.value = adapting ? 1 - Math.exp(-7.8 * age) : 1
      return true
    },
    dispose() {
      for (const target of buffers) target.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
