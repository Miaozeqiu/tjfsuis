import * as T from 'three'
import { leafCards, type Habit } from './crown'
import { crownMaterial, bark } from './trees'
import type { Wind } from './wind'

// Capture our actual cutout geometry once. The opaque pass then needs two
// triangles per distant tree, independently of the number of branch cards.
export function treePortrait(
  renderer: T.WebGLRenderer,
  atlas: T.Texture,
  wind: Wind,
  habit: Habit = 'garden',
  trunk?: T.BufferGeometry,
  top = false,
) {
  const target = new T.WebGLRenderTarget(384, 384, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const studio = new T.Scene(),
    lens = new T.OrthographicCamera(-4.6, 4.6, 4.6, -4.6, 0.1, 40)
  if (top) {
    lens.position.set(0, 18, 0)
    lens.rotation.x = -Math.PI / 2
  } else lens.position.set(0, 4.14, 15)
  const leaves = new T.Mesh(leafCards(habit), crownMaterial(atlas, wind))
  const wood = new T.Mesh(trunk ?? bark(), new T.MeshLambertMaterial({ vertexColors: true }))
  studio.add(leaves, wood, new T.HemisphereLight(0xffe4be, 0x96617a, 2.1))
  const oldTarget = renderer.getRenderTarget(),
    oldColor = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha()
  const shadows = renderer.shadowMap.enabled
  try {
    renderer.shadowMap.enabled = false
    renderer.setRenderTarget(target)
    renderer.setClearColor(0, 0)
    renderer.clear()
    renderer.render(studio, lens)
  } finally {
    renderer.shadowMap.enabled = shadows
    renderer.setClearColor(oldColor, alpha)
    renderer.setRenderTarget(oldTarget)
    leaves.geometry.dispose()
    if (!trunk) wood.geometry.dispose()
    leaves.material.dispose()
    wood.material.dispose()
  }
  return target
}

export function distantMaterial(texture: T.Texture, campus = false, canopy?: T.Texture) {
  const mat = new T.MeshBasicMaterial({ map: texture, alphaTest: 0.36, side: T.DoubleSide })
  mat.customProgramCacheKey = () => (canopy ? 'horizon-canopy' : campus ? 'horizon-campus' : 'horizon-hill')
  mat.onBeforeCompile = (shader) => {
    // At map height the tree must sit over its planting site. Move the
    // portrait centre from screen up to world up as we reveal the top.
    const project = canopy
      ? `float overhead=smoothstep(.61,.91,viewMatrix[1].z);
         vec3 up=mix(vec3(0.,1.,0.),modelViewMatrix[1].xyz,overhead);
         mvPosition.xyz+=up*(4.14*span.y);
         mvPosition.xy+=(position.xy-vec2(0.,4.14))*span;`
      : 'mvPosition.xy+=position.xy*span;'
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
      vec2 span=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      ${project}
      gl_Position=projectionMatrix*mvPosition;
    `,
    )
    if (canopy) {
      shader.uniforms.canopyMap = { value: canopy }
      shader.fragmentShader = 'uniform sampler2D canopyMap;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>',
        `float overhead=smoothstep(.61,.91,viewMatrix[1].z);
         vec4 sampledDiffuseColor=mix(texture2D(map,vMapUv),texture2D(canopyMap,vMapUv),overhead);
         diffuseColor*=sampledDiffuseColor;`,
      )
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      outgoingLight/=max(.38,sampledDiffuseColor.a);
      ${
        campus
          ? `
        #ifdef USE_COLOR
          // Preserve seasonal and orchard tint instead of multiplying a
          // green-only photograph into the pink and amber colour channels.
          vec3 photo=sampledDiffuseColor.rgb/max(.38,sampledDiffuseColor.a);
          float isLeaf=smoothstep(.005,.075,photo.g-photo.r*.6);
          float seasonal=1.-smoothstep(-.03,.069,vColor.g-vColor.r);
          vec3 orchard=vColor.rgb*(vec3(.235,.242,.33)+photo.g*vec3(1.53,1.48,1.35));
          vec3 plain=photo*vec3(.64,.54,.601)+vColor.rgb*vec3(.227,.155,.094)*(.32+photo.g);
          outgoingLight=mix(photo,mix(plain,orchard,seasonal),isLeaf)+vec3(.014,.028,.021);
        #endif
      `
          : 'outgoingLight*=vec3(.75,.83,.84);'
      }
      #include <opaque_fragment>
    `,
    )
  }
  return mat
}
