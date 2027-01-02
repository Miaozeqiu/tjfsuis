import * as T from 'three'
import { localCaster } from '../online/localCaster'
import type { MobileBudget } from './mobile'

// Only skin and equipment opt in. Nameplates, muzzle flashes and contact AO
// stay out of the light camera, including after the weapon leaves the hand.
export const casterLayer = 12
export const casterMaterial = () =>
  new T.MeshDepthMaterial({
    side: T.BackSide,
    blending: T.NoBlending,
    colorWrite: false,
  })

export const playerOcclusion = `
  uniform highp sampler2DShadow playerLight, bodyLight;
  uniform mat4 eyeToPlayers, eyeToBody;
  // Texel radii for the roster and the local body. Zero disables a map.
  uniform vec2 playerKernel, lensShift;
  uniform float playerRange;
  uniform bool staticShadow;
  float casterCoverage(highp sampler2DShadow map,vec3 p,float kernel) {
    vec2 bounds=min(p.xy,1.-p.xy);
    float edge=min(bounds.x,bounds.y);
    if(edge<=0.||p.z<0.||p.z>1.)return 0.;
    // Four rotated hardware PCF taps. Render exit depths so a fabric
    // surface does not shadow itself at grazing angles.
    vec2 a=kernel*vec2(.82,.36);
    vec2 b=vec2(a.y,-a.x);
    p.z-=.00011;
    float t=texture(map,p+vec3(a,0.))+texture(map,p-vec3(a,0.))
           +texture(map,p+vec3(b,0.))+texture(map,p-vec3(b,0.));
    if(t>3.99)return 0.;
    return (1.-t*.25)*smoothstep(0.,.067,edge);
  }
  vec3 shadePlayer(vec3 c, float z){
    if(z>=playerRange)return c;
    vec3 viewPos=vec3((st-.5-lensShift)*size/focal,-1.)*z;
    float weight=0.;
    if(playerKernel.x>0.) {
      vec3 p=(eyeToPlayers*vec4(viewPos,1.)).xyz;
      weight=casterCoverage(playerLight,p,playerKernel.x)*(1.-smoothstep(playerRange*.76,playerRange,z));
    }
    if(playerKernel.y>0. && z<6.) {
      vec3 p=(eyeToBody*vec4(viewPos,1.)).xyz;
      float nearShade=casterCoverage(bodyLight,p,playerKernel.y)*(1.-smoothstep(4.56,6.,z));
      // Two casters can block the same light but cannot darken it twice.
      weight=max(weight,nearShade);
    }
    if(weight<=0.)return c;
    if(staticShadow){
      // A building or tree already intercepting the sun should not
      // receive another layer of black from a player underneath it.
      vec3 s=(eyeToShadow*vec4(viewPos,1.)).xyz;
      float stored=unpackRGBAToDepth(texture2D(shadowDepth,s.xy));
      weight*=1.-smoothstep(.000055,.00021,s.z-stored);
    }
    return c*(1.-vec3(.63,.56,.46)*weight);
  }
`

// The local player and the roster use independent sun depth maps.
// Neither invalidates the expensive static campus shadow map.
export function playerShadows(budget?: MobileBudget) {
  const local = localCaster(!!budget?.lite)
  const layer = new T.Group()
  const stage = new T.Scene()
  stage.matrixWorldAutoUpdate = false
  const material = casterMaterial()
  stage.overrideMaterial = material
  const light = new T.OrthographicCamera(-1, 1, 1, -1, 1, 111)
  light.layers.set(casterLayer)
  // WebGL validates every active sampler before running the fragment
  // shader. A null sampler2DShadow can resolve to a colour placeholder
  // before the first rig arrives, even when playerRange is zero.
  const standby = new T.DepthTexture(1, 1, T.UnsignedIntType)
  standby.compareFunction = T.LessEqualCompare
  standby.needsUpdate = true
  const uniforms = {
    eyeToPlayers: { value: new T.Matrix4() },
    eyeToBody: { value: new T.Matrix4() },
    bodyLight: { value: standby },
    playerKernel: { value: new T.Vector2() },
    playerLight: { value: standby },
    playerRange: { value: 0 },
    staticShadow: { value: false },
    lensShift: { value: new T.Vector2() },
  }
  const shift = new T.Matrix4().makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5)
  // The local light can reuse its depth buffer through a new camera pose.
  const bodySpace = new T.Matrix4()
  const eyes = new T.Frustum()
  const lens = new T.Matrix4()
  const direction = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3()
  const centre = new T.Vector3(),
    lead = new T.Vector3(),
    end = new T.Vector3()
  const footprint = new T.Sphere()
  const lastDirection = new T.Vector3()
  let lastVersion = -1
  let body: T.WebGLRenderTarget | undefined
  let team: T.WebGLRenderTarget | undefined

  function shadowTarget(px: number) {
    const depthTexture = new T.DepthTexture(px, px, T.UnsignedIntType)
    depthTexture.minFilter = depthTexture.magFilter = T.LinearFilter
    depthTexture.compareFunction = T.LessEqualCompare
    return new T.WebGLRenderTarget(px, px, { depthTexture, format: T.RedFormat })
  }

  // Snap each orthographic camera separately. Otherwise the body shadow
  // changes scale and filtering as another caster comes into range, even
  // if that player is completely concealed behind a wall or a smoke cloud.
  function paint(renderer: T.WebGLRenderer, target: T.WebGLRenderTarget, diameter: number, space: T.Matrix4) {
    right.set(direction.z, 0, -direction.x).normalize()
    up.crossVectors(direction, right)
    const pitch = diameter / target.width
    for (const axis of [right, up]) {
      const offset = centre.dot(axis)
      centre.addScaledVector(axis, Math.round(offset / pitch) * pitch - offset)
    }
    light.position.copy(centre).addScaledVector(direction, 56)
    light.lookAt(centre)
    light.left = light.bottom = -diameter / 2
    light.top = light.right = diameter / 2
    light.updateProjectionMatrix()
    light.updateMatrixWorld()
    space.copy(shift).multiply(light.projectionMatrix).multiply(light.matrixWorldInverse)
    renderer.setRenderTarget(target)
    renderer.clear(false, true, false)
    renderer.render(stage, light)
  }

  function extent(foot: T.Vector3, own: boolean) {
    const span = 1.94 / Math.max(0.27, direction.y)
    end.set(-direction.x * span, 0, -direction.z * span)
    footprint.center.copy(foot).addScaledVector(end, 0.5)
    footprint.center.y += own ? -0.12 : 0.52
    footprint.radius = end.length() * 0.5 + (own ? 0.65 : 1.55)
    return eyes.intersectsSphere(footprint)
  }

  const reach = budget?.lite ? 14 : budget ? 22 : 33
  const viewer = new T.Vector3()
  function canCast(root: T.Object3D) {
    return root.position.distanceToSquared(viewer) <= reach * reach && extent(root.position, false)
  }

  // The colour and light cameras see different geometry, particularly
  // through a scope. Use the same conservative volume when sampling a
  // pose and submitting it to the sun. No per-player closures or matrices.
  function casters(camera: T.Camera, sun: T.DirectionalLight) {
    direction.subVectors(sun.position, sun.target.position).normalize()
    if (direction.y <= 0.05 || sun.intensity <= 0) return
    eyes.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    viewer.copy(camera.position)
    return canCast
  }

  function draw(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, sun: T.DirectionalLight) {
    uniforms.playerRange.value = 0
    const own = local.root
    if (!own && body) {
      body.dispose()
      body = undefined
      uniforms.bodyLight.value = standby
      lastVersion = -1
    }
    if (!team && !own && !layer.children.length) return
    const casts = casters(camera, sun)
    if (!casts) return
    let hasPlayers = false
    for (const root of layer.children) {
      if (!root.userData.fieldCaster) continue
      hasPlayers = true
      if (root.visible && casts(root)) stage.children.push(root)
    }
    // Keep the team allocation during a turn. Drop it when the room
    // becomes empty, including when the last actor leaves the layer.
    if (!hasPlayers && team) {
      team.dispose()
      team = undefined
      uniforms.playerLight.value = standby
    }
    const crowded = stage.children.length > 0
    const visible = own && extent(own.position, true)
    if (!crowded && !visible) return
    const refresh = visible && (!body || lastVersion !== local.version || !lastDirection.equals(direction))
    const kernel = uniforms.playerKernel.value.set(0, 0)
    if (crowded || refresh) {
      const previous = renderer.getRenderTarget()
      const update = renderer.shadowMap.needsUpdate
      const enabled = renderer.shadowMap.enabled
      const clear = renderer.autoClear
      try {
        renderer.shadowMap.enabled = false
        renderer.autoClear = false
        if (crowded) {
          team ??= shadowTarget(budget?.lite ? 384 : budget ? 640 : 1024)
          camera.getWorldDirection(lead)
          lead.y = 0
          centre.copy(camera.position).addScaledVector(lead, reach * 0.29)
          centre.y -= 0.85
          paint(renderer, team, reach, uniforms.eyeToPlayers.value)
          uniforms.eyeToPlayers.value.multiply(camera.matrixWorld)
          uniforms.playerLight.value = team.depthTexture!
          kernel.x = 0.96 / team.width
        }
        if (refresh) {
          stage.children.length = 0
          stage.children.push(own)
          body ??= shadowTarget(budget ? 192 : 384)
          centre.copy(own.position)
          centre.y += 0.86
          paint(renderer, body, 5.4, bodySpace)
          uniforms.bodyLight.value = body.depthTexture!
          lastVersion = local.version
          lastDirection.copy(direction)
        }
      } finally {
        stage.children.length = 0
        renderer.setRenderTarget(previous)
        renderer.autoClear = clear
        renderer.shadowMap.enabled = enabled
        renderer.shadowMap.needsUpdate = update
      }
    }
    if (visible && body) {
      // A change of lens needs the new eye transform, but no skinning.
      uniforms.eyeToBody.value.multiplyMatrices(bodySpace, camera.matrixWorld)
      kernel.y = 1.46 / body.width
    }
    uniforms.staticShadow.value = !!sun.shadow.map
    uniforms.lensShift.value.set(
      -camera.projectionMatrix.elements[8]! * 0.5,
      -camera.projectionMatrix.elements[9]! * 0.5,
    )
    uniforms.playerRange.value = crowded ? reach : 6
  }
  return {
    draw,
    casters,
    uniforms,
    layer,
    local,
    dispose() {
      local.dispose()
      material.dispose()
      standby.dispose()
      body?.dispose()
      team?.dispose()
    },
  }
}
