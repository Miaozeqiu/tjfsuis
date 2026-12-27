import * as T from 'three'
import { irradiance, probeShader } from '../irradiance'
import { movingAtlas, reflectionAtlas } from '../lightAtlas'
import { hallIrradiance } from '../gymLight'

export type CampusLight = {
  sun: T.DirectionalLight
  fill: T.HemisphereLight
  sky: T.Texture
  environmentIntensity: number
  volume: T.IUniform<T.Data3DTexture>
  hall?: T.Data3DTexture
}

// Test campus geometry only against the direct key. The rig's own shadow
// map handles self-shadow; neither shadow should black out a sky reflection.
const direct = `
  float courtyard;
  {
    vec3 hit=(sunSpace*vec4(-vViewPosition*.01,1.)).xyz;
    vec2 grid=hit.xy/shadowStep-.5;
    vec2 f=fract(grid);
    vec2 uv=(floor(grid)+.5)*shadowStep;
    vec4 stored=vec4(
      unpackRGBAToDepth(texture2D(buildingDepth,uv)),
      unpackRGBAToDepth(texture2D(buildingDepth,uv+vec2(shadowStep.x,0.))),
      unpackRGBAToDepth(texture2D(buildingDepth,uv+vec2(0.,shadowStep.y))),
      unpackRGBAToDepth(texture2D(buildingDepth,uv+shadowStep))
    );
    vec4 through=step(vec4(hit.z-.000045),stored);
    vec2 lightPair=mix(through.xz,through.yw,f.x);
    courtyard=mix(lightPair.x,lightPair.y,f.y);
  }
  #ifdef CAMPUS_HALL
    vec3 pointInHall=campusEye-eyeRotation*vViewPosition*.01;
    vec3 edgeInHall=vec3(33.,8.,23.)-abs(pointInHall-vec3(75.,8.,-126.));
    float insideHall=smoothstep(-.45,.55,min(min(edgeInHall.x,edgeInHall.z),edgeInHall.y));
    courtyard*=1.-insideHall;
  #endif
  ${T.ShaderChunk.lights_fragment_begin.replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    '$& directLight.color *= courtyard;',
  )}
`

// Blend over the doorway, keeping the window contribution directional as
// the player turns. Both the ceiling and equipment query the same light grid.
const interior = `
  if(insideHall>0.){
    vec4 lamps;
    vec3 hallN=normalize(eyeRotation*normal);
    vec3 lightInHall=hallIrradiance(pointInHall,hallN,lamps);
    vec3 reflection=hallReflection(pointInHall,hallN,normalize(eyeRotation*vViewPosition),material.roughness);
    reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,material.diffuseColor*lightInHall,insideHall);
    reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,
      material.specularColor*reflection,insideHall);
  }
`

export function exteriorLight(scene: T.Scene, light: CampusLight, eyeRotation: T.Matrix3) {
  const { shadow } = light.sun
  const uniforms = {
    sunSpace: { value: new T.Matrix4() },
    shadowStep: { value: new T.Vector2() },
    buildingDepth: { value: null as T.Texture | null },
    skyVolume: light.volume,
    campusEye: { value: new T.Vector3() },
    eyeRotation: { value: eyeRotation },
    gymLight: { value: light.hall },
  }
  const materials = new Set<T.MeshStandardMaterial>()
  scene.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m instanceof T.MeshStandardMaterial) materials.add(m)
    }
  })
  const binhai = !!light.hall
  const indirect = irradiance(binhai, true, true) + (binhai ? interior : '')
  const header = `
    uniform mat4 sunSpace;
    uniform mat3 eyeRotation;
    uniform vec3 campusEye;
    uniform vec2 shadowStep;
    uniform sampler2D buildingDepth;
    ${probeShader}
    ${movingAtlas}
    ${reflectionAtlas(binhai)}
    ${binhai ? '#define CAMPUS_HALL\n' + hallIrradiance : ''}
  `
  for (const material of materials) {
    const amend = material.onBeforeCompile
    const cache = material.customProgramCacheKey()
    material.customProgramCacheKey = () => cache + '-campus-rig-' + binhai
    material.onBeforeCompile = function (shader, renderer) {
      amend.call(this, shader, renderer)
      Object.assign(shader.uniforms, uniforms)
      shader.fragmentShader = header + shader.fragmentShader
        .replace('#include <lights_fragment_begin>', direct)
        .replace('#include <lights_fragment_end>', indirect)
    }
  }
  return (camera: T.Camera) => {
    eyeRotation.setFromMatrix4(camera.matrixWorld)
    uniforms.campusEye.value.setFromMatrixPosition(camera.matrixWorld)
    uniforms.buildingDepth.value = shadow.map?.texture ?? null
    uniforms.sunSpace.value.multiplyMatrices(shadow.matrix, camera.matrixWorld)
    uniforms.shadowStep.value.set(1 / shadow.mapSize.x, 1 / shadow.mapSize.y)
    if (!shadow.map) uniforms.sunSpace.value.makeTranslation(0, 0, -8)
  }
}
