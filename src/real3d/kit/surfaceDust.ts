import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

// Hold one centre depth sample per shot on the GPU. A world-space puff
// stays on the surface when the player turns, without traversing all the
// campus meshes or synchronously reading pixels back to the CPU.
export function surfaceDust(plane: T.PlaneGeometry, atlas: T.Texture, count: number) {
  const snapshots = new T.WebGLRenderTarget(count, 1, {
    depthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  snapshots.scissorTest = true
  const depth = { value: null as T.Texture | null }
  // Dust is rasterised at display resolution. Sample the current campus
  // depth using its own jitter, including when motion stops mid-impact.
  const viewport = new T.Vector2()
  const screen = { value: new T.Vector4() }
  const capture = new T.ShaderMaterial({
    uniforms: { depth, screen },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader: `
      #include <packing>
      uniform sampler2D depth;
      uniform vec4 screen;
      void main(){ gl_FragColor = packDepthToRGBA(texture2D(depth,vec2(.5)+screen.zw).x); }
    `,
  })
  const copy = new FullScreenQuad(capture)
  const origins = Array.from({ length: count }, () => new T.Vector4(0, 0, 0, -1))
  const directions = origins.map(() => new T.Vector4())
  const ranges = new Float32Array(count)
  const matrix = new T.Matrix4(),
    lens = new T.Vector4()
  const material = new T.ShaderMaterial({
    defines: { COUNT: count },
    uniforms: {
      depth,
      screen,
      snapshots: { value: snapshots.texture },
      atlas: { value: atlas },
      origins: { value: origins },
      directions: { value: directions },
      ranges: { value: ranges },
      worldToClip: { value: matrix },
      lens: { value: lens },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      #include <packing>
      uniform sampler2D snapshots;
      uniform vec4 origins[COUNT], directions[COUNT], lens;
      uniform float ranges[COUNT];
      uniform mat4 worldToClip;
      varying vec2 q;
      varying float age, eyeZ, seed;
      void main(){
        int i = gl_InstanceID;
        age = origins[i].w;
        seed = directions[i].w;
        q = position.xy * 2.;
        float d = unpackRGBAToDepth(texelFetch(snapshots,ivec2(i,0),0));
        float z = -perspectiveDepthToViewZ(d,lens.x,lens.y);
        vec4 p = worldToClip * vec4(origins[i].xyz + z * directions[i].xyz,1.);
        eyeZ = p.w;
        if (age<0. || age>=1. || z>ranges[i] || p.w<.25) {
          gl_Position = vec4(2.,2.,2.,1.);
          return;
        }
        float diameter = min(.074*z,.11 + min(1.55,.035*z)) * (1.+1.35*sqrt(age));
        p.xy += (position.xy + vec2((seed-.5)*age*.24,.26*age))*diameter*lens.zw;
        // Behind the hands in their separate, short depth range.
        gl_Position = vec4(p.xy,p.w*.99999,p.w);
      }
    `,
    fragmentShader: `
      #include <packing>
      uniform vec4 lens;
      uniform sampler2D depth, atlas;
      uniform vec4 screen;
      varying vec2 q;
      varying float age, eyeZ, seed;
      void main(){
        float d = texture2D(depth,gl_FragCoord.xy/screen.xy+screen.zw).x;
        float surface = -perspectiveDepthToViewZ(d,lens.x,lens.y);
        if (surface < eyeZ - max(.12,.07*eyeZ)) discard;
        float i = floor(8.*age) + (seed>.5 ? 16. : 24.);
        vec2 tile = (vec2(mod(i,4.),12.-floor(i/4.)) + .5*q + .5)/vec2(4.,13.);
        vec4 tex = texture2D(atlas,tile);
        float dust = tex.a * .81 * (1.-age);
        float glint = exp(-19.*dot(q,q)-19.*age);
        for(int k=0;k<5;k++){
          float a = seed*6.28 + float(k)*2.4;
          vec2 v = vec2(cos(a),sin(a));
          vec2 s = q + vec2(0.,age*age);
          s -= v * clamp(dot(s,v),.06+age*1.55,.25+age*1.7);
          glint += (1.-smoothstep(.012,.067,length(s))) * (1.-smoothstep(.04,.32,age));
        }
        vec3 color = mix(vec3(.22,.2,.17),vec3(.92,.83,.68),tex.r);
        gl_FragColor = vec4(mix(color,vec3(1.,.87,.57),min(1.,glint)),min(1.,dust+glint));
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new T.InstancedMesh(plane, material, count)
  mesh.name = 'surface-dust'
  mesh.frustumCulled = mesh.visible = false
  const direction = new T.Vector3()
  return {
    mesh,
    compile(renderer: T.WebGLRenderer, camera: T.Camera) {
      // The one-pixel depth copy runs as a fullscreen pass without lights.
      renderer.compile(new T.Mesh(plane, capture), camera)
    },
    bindDepth(renderer: T.WebGLRenderer, texture: T.Texture, shift?: T.Vector2) {
      renderer.getDrawingBufferSize(viewport)
      screen.value.set(viewport.x, viewport.y, shift?.x ?? 0, shift?.y ?? 0)
      depth.value = texture
    },
    record(
      renderer: T.WebGLRenderer,
      world: T.PerspectiveCamera,
      index: number,
      seed: number,
      range = 115,
    ) {
      // An impact on a bridge still raises dust. A clear ray through to
      // the water is handled by the surface ripple and spray pass instead.
      ranges[index] = Math.min(range, world.userData.waterDistance ?? range)
      world.getWorldDirection(direction)
      directions[index]!.set(direction.x, direction.y, direction.z, seed)
      origins[index]!.set(world.position.x, world.position.y, world.position.z, 0)
      snapshots.viewport.set(index, 0, 1, 1)
      snapshots.scissor.copy(snapshots.viewport)
      const target = renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(snapshots)
        copy.render(renderer)
      } finally {
        renderer.setRenderTarget(target)
      }
    },
    age(index: number, fraction: number) {
      origins[index]!.w = fraction
    },
    update(world: T.PerspectiveCamera) {
      mesh.visible = origins.some(p => p.w >= 0 && p.w < 1)
      matrix.multiplyMatrices(world.projectionMatrix, world.matrixWorldInverse)
      const m = world.projectionMatrix.elements
      lens.set(world.near, world.far, m[0], m[5])
    },
    dispose() {
      mesh.dispose()
      material.dispose()
      capture.dispose()
      copy.dispose()
      snapshots.dispose()
    },
  }
}
