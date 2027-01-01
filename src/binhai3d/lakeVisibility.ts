import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

// The frustum can intersect a whole lake behind a hedge. Measure the
// *resolved* surface instead, including occlusion by the moving leaves.
// Each query returns one bit. Never read pixels or wait for GPU completion.
const columns = 40
const rows = 24

const fragment = /* glsl */ `
  uniform sampler2D sceneDepth, coast;
  uniform mat4 clipToWorld;
  uniform vec2 sampleShift;
  uniform float level;
  void main() {
    ivec2 extent=textureSize(sceneDepth,0);
    vec2 tile=gl_FragCoord.xy-.5;
    int hits=0;
    for(int i=0;i<16;i++){
      vec2 offset=(vec2(i%4,i/4)+.5)*.25;
      ivec2 at=ivec2((tile+offset)*vec2(extent)/vec2(${columns}.,${rows}.));
      vec2 uv=(vec2(at)+.5)/vec2(extent)-sampleShift;
      vec4 world=clipToWorld*vec4(uv*2.-1.,texelFetch(sceneDepth,at,0).r*2.-1.,1.);
      vec3 p=world.xyz/world.w;
      // Both wave components together displace the plane by at most
      // 22 mm. A small margin covers depth quantisation on the far bank.
      if(abs(p.y-level)>.034)continue;
      vec2 shore=p.x< -196.5?(p.xz+vec2(1160.,560.))/vec2(1664.,2304.)
                            :(p.xz+vec2(440.,478.))/vec2(416.,576.);
      if(textureLod(coast,shore,0.).r>=.17)hits++;
    }
    if(hits<3)discard;
    gl_FragColor=vec4(1.);
  }
`

export function lakeVisibility(coast: T.Texture, level: number) {
  const uniforms = {
    sceneDepth: { value: null as T.Texture | null },
    coast: { value: coast },
    level: { value: level },
    sampleShift: { value: new T.Vector2() },
    clipToWorld: { value: new T.Matrix4() },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: fragment,
    depthWrite: false,
    depthTest: false,
    colorWrite: false,
  })
  const quad = new FullScreenQuad(material)
  const target = new T.WebGLRenderTarget(columns, rows, { depthBuffer: false })
  const eye = new T.Vector3(), aim = new T.Quaternion()
  let lens = 0, aspect = 0
  let gl: WebGL2RenderingContext | undefined
  let query: WebGLQuery | null = null
  let pending = false, valid = false
  let misses = 0, age = 0
  return {
    // A rapid turn, scope, jump to another site or stale result must
    // favour the full pass. Two consecutive misses prevent oscillation.
    screened(camera: T.PerspectiveCamera, allowed: boolean) {
      if (!allowed || eye.distanceToSquared(camera.position) > 4 ||
          Math.abs(aim.dot(camera.quaternion)) < 0.998 || aspect !== camera.aspect ||
          Math.abs(lens - camera.fov) > 1 || ++age > 9) {
        valid = false
        misses = 0
      }
      if (pending && gl && query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
        pending = false
        if (valid) misses = gl.getQueryParameter(query, gl.QUERY_RESULT) ? 0 : misses + 1
      }
      return misses >= 2
    },
    submit(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, depth: T.Texture, shift?: T.Vector2) {
      if (pending || (valid && age < (misses ? 2 : 5))) return
      gl ??= renderer.getContext() as WebGL2RenderingContext
      query ??= gl.createQuery()
      if (!query) return
      const previous = renderer.getRenderTarget()
      uniforms.sceneDepth.value = depth
      uniforms.sampleShift.value.set(shift?.x ?? 0, shift?.y ?? 0)
      uniforms.clipToWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
      eye.copy(camera.position)
      aim.copy(camera.quaternion)
      lens = camera.fov
      aspect = camera.aspect
      age = 0
      renderer.setRenderTarget(target)
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, query)
      try {
        quad.render(renderer)
        pending = valid = true
      } finally {
        gl.endQuery(gl.ANY_SAMPLES_PASSED)
        renderer.setRenderTarget(previous)
      }
    },
    dispose() {
      if (query) gl?.deleteQuery(query)
      target.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
