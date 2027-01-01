import * as T from 'three'

// Cache only an unchanged lens, before lighting adaptation or the hand
// pass. Keep depth at the same sample positions as colour. A new actor
// can then walk behind the original railings, walls and trees.
export function fieldLayer(mipmaps = true, shared?: T.WebGLRenderTarget) {
  const front = shared ?? new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    colorSpace: T.LinearSRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    minFilter: mipmaps ? T.LinearMipmapLinearFilter : T.LinearFilter,
    generateMipmaps: mipmaps,
  })
  const colour = { value: null as T.Texture | null }
  const depth = { value: null as T.Texture | null }
  const material = new T.ShaderMaterial({
    uniforms: { colour, depth },
    depthFunc: T.AlwaysDepth,
    blending: T.NoBlending,
    vertexShader: 'void main() { gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `
      uniform sampler2D colour, depth;
      void main(){
        ivec2 pixel=ivec2(gl_FragCoord.xy);
        gl_FragColor=texelFetch(colour,pixel,0);
        gl_FragDepth=texelFetch(depth,pixel,0).x;
      }
    `,
  })
  const surface = new T.BufferGeometry()
  surface.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const background = new T.Mesh(surface, material)
  background.frustumCulled = false
  background.renderOrder = -Infinity
  const stage = new T.Scene()
  stage.add(background)
  const view = new T.Matrix4(), projection = new T.Matrix4()
  const lights: T.Object3D[] = []
  let last = -Infinity
  return {
    invalidate() { last = -Infinity },
    reusable(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, now: number, period: number) {
      const canvas = renderer.domElement
      return !renderer.shadowMap.needsUpdate && now >= last && now - last < period &&
        canvas.width === front.width && canvas.height === front.height &&
        view.equals(camera.matrixWorldInverse) && projection.equals(camera.projectionMatrix)
    },
    capture(renderer: T.WebGLRenderer, world: T.Scene, camera: T.PerspectiveCamera, actors: T.Group,
      frame: T.WebGLRenderTarget, now: number) {
      last = -Infinity
      const visible = actors.visible
      // Only level zero is copied. Resolve the HDR pyramid just once,
      // after the actors have been drawn into the foreground target.
      const mipmaps = frame.texture.generateMipmaps
      try {
        actors.visible = false
        frame.texture.generateMipmaps = false
        renderer.render(world, camera)
      } finally {
        frame.texture.generateMipmaps = mipmaps
        actors.visible = visible
      }
      view.copy(camera.matrixWorldInverse)
      projection.copy(camera.projectionMatrix)
      lights.length = 0
      for (const light of world.children) if ((light as T.Light).isLight) lights.push(light)
      if (!shared) front.setSize(frame.width, frame.height)
      colour.value = frame.texture
      depth.value = frame.depthTexture
      last = now
    },
    draw(renderer: T.WebGLRenderer, world: T.Scene, camera: T.PerspectiveCamera, actors: T.Group) {
      stage.environment = world.environment
      stage.environmentRotation.copy(world.environmentRotation)
      stage.environmentIntensity = world.environmentIntensity
      stage.fog = world.fog
      // A transient draw list. Parent transforms and animation bindings
      // stay with the original scene. Never retain a disconnected player.
      stage.children.push(...lights)
      stage.children.push(actors)
      try {
        renderer.setRenderTarget(front)
        renderer.render(stage, camera)
      } finally {
        stage.children.length = 1
      }
      return front
    },
    dispose() {
      if (!shared) front.dispose()
      surface.dispose()
      material.dispose()
    },
  }
}
