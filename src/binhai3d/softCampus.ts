import { meadowTexture, meadowPaint, pitchPaint } from './meadow'
import { lightCampus } from './daylight'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// Solid colours do not use UV seams. Index each profile once, keeping
// vertices split wherever the normals differ. Each batch owns its copy.
function solid(make: () => T.BufferGeometry) {
  let profile: T.BufferGeometry | undefined
  return () => {
    if (!profile) {
      const unit = make()
      unit.deleteAttribute('uv')
      profile = mergeVertices(new T.BufferGeometry().copy(unit))
    }
    return profile.clone()
  }
}

const fullBevel = solid(() => new RoundedBoxGeometry(1, 1, 1, 2, 0.2))
const lightBevel = solid(() => new RoundedBoxGeometry(1, 1, 1, 1, 0.2))
const plain = solid(() => new T.BoxGeometry())
let bevelProfiles: T.BufferGeometry | undefined
export function mouldedBox() {
  if (!bevelProfiles) {
    const near = fullBevel()
    bevelProfiles = mergeGeometries([near, lightBevel(), plain()])
    bevelProfiles.setDrawRange(0, near.index!.count)
  }
  return bevelProfiles.clone()
}

// One draw per 64 m block. Keep the three profiles in one buffer so
// moving the camera never rebuilds instance matrices or changes materials.
function bevelDetail(mesh: T.InstancedMesh) {
  const geometry = mesh.geometry
  const full = geometry.drawRange.count
  const far = 36 // six flat sides
  const light = geometry.index!.count - full - far
  // Capture the unculled bounds, before the chase camera compacts instances.
  mesh.computeBoundingBox()
  const bounds = mesh.boundingBox!
  const size = new T.Vector2()
  const eye = new T.Vector3()
  const select = (renderer: T.WebGLRenderer, _scene: T.Scene, camera: T.Camera) => {
    if (!(camera instanceof T.PerspectiveCamera)) return
    // The bevels differ by less than 9 mm on the widest stone edge.
    // Keep a subpixel hysteresis band across both passes.
    const pixels = (renderer.getDrawingBufferSize(size).y * camera.projectionMatrix.elements[5]) / 2
    eye.setFromMatrixPosition(camera.matrixWorld)
    const distance = bounds.distanceToPoint(eye)
    // Beyond this distance even the widest chamfer is about a pixel.
    // Both the straight profile and its shadow keep the outside dimensions.
    const wasFlat = geometry.drawRange.start === full + light
    const wasFull = geometry.drawRange.start === 0
    if (distance > pixels * (wasFlat ? 0.101 : 0.119)) geometry.setDrawRange(full + light, far)
    else if (distance < pixels * (wasFull ? 0.015 : 0.012)) geometry.setDrawRange(0, full)
    else geometry.setDrawRange(full, light)
  }
  mesh.onBeforeRender = select
  mesh.onBeforeShadow = select
}
export const smallGlobe = solid(() => new T.IcosahedronGeometry(1, 1))
export const largeGlobe = solid(() => new T.IcosahedronGeometry(1, 5))

// Keep the bevel circular in metres, even on a very long lintel. All
// instances share the same transform in the colour and depth passes.
function bevel(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <begin_vertex>',
      `
    vec3 dims = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    float radius = min(.115,.135*min(dims.x,min(dims.y,dims.z)));
    bool squareCorner=all(equal(abs(position),vec3(.5)));
    vec3 transformed = squareCorner ? position : sign(position)*(.5-radius/dims)+normal*radius/dims;
  `,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `
    #include <beginnormal_vertex>
    objectNormal *= vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  `,
    )
}

// One continuous, very faint grain in world units. Use only the luminance
// variation of the lawn swatch, leaving the slab colour and real shadows intact.
function shadePaving(mat: T.MeshLambertMaterial, meadow: T.Texture) {
  mat.color.setRGB(0.74, 0.77, 0.824)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lawnPaint = { value: meadow }
    const coords = 'varying vec2 stoneUv;\n'
    shader.vertexShader =
      coords + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        stoneUv=position.xz/12.;
      `)
    shader.fragmentShader =
      coords + 'uniform sampler2D lawnPaint;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float broad=texture2D(lawnPaint,stoneUv).g-.458;
        float fleck=texture2D(lawnPaint,mat2(.83,.56,-.56,.83)*stoneUv*6.1).r-.31;
        float nearStone=1.-smoothstep(8.,41.,length(vViewPosition));
        diffuseColor.rgb*=1.+.24*broad+.136*fleck*nearStone;
        // Subtle sky on a grazing limestone face, without lifting its shadow.
        float rake=pow(1.-abs(dot(normalize(vViewPosition),viewMatrix[1].xyz)),4.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.6,.645),.063*rake);
      `)
  }
}

export function soften(scene: T.Scene, sun: T.DirectionalLight, fill: T.HemisphereLight, day: boolean) {
  const rim = new T.DirectionalLight()
  lightCampus(day, sun, fill, rim)
  scene.add(rim)
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  depth.onBeforeCompile = bevel
  const meadow = meadowTexture()
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || obj.userData.grove) return
    const mat = obj.material
    if (!(mat instanceof T.MeshLambertMaterial) || mat.transparent || mat.alphaTest) return
    const key: string = obj.userData.surface ?? ''
    if (key === 'cedar') {
      mat.bumpMap = mat.map
      mat.bumpScale = 0.009
      return
    }
    if (key === 'terracotta' || key === 'slate' || key === 'clay-bricks') {
      // The kiln texture's red channel follows the rolled tile and
      // mortar recesses, so relief stays registered at every UV scale.
      mat.bumpMap = mat.map
      mat.bumpScale = key === 'clay-bricks' ? 0.016 : 0.049
      return
    }
    const rounded = key.startsWith('mould')
    const leaves = key.startsWith('leaves:')
    // The street shader owns the height of every verge. Ground-level
    // contact darkening belongs on the objects resting on it.
    if (obj.name === 'machang-ground' || obj.name === 'clock-court-water') return
    const ground = obj.name === 'campus-terrain'
    const track = key === 'runningTrack' || key === 'machang-track'
    if (['forecourt', 'squarePavers', 'fountain', 'dorm-court', 'apron', 'class-pavers'].includes(key))
      return shadePaving(mat, meadow)
    const roof = key === 'roof'
    if (rounded) {
      obj.customDepthMaterial = depth
      if (obj instanceof T.InstancedMesh) bevelDetail(obj)
    }
    const base = mat.onBeforeCompile
    const id = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => id + ':soft:' + [rounded, leaves, ground, roof, track].join()
    mat.onBeforeCompile = (shader, renderer) => {
      base.call(mat, shader, renderer)
      if (rounded) bevel(shader)
      if (ground || track) {
        shader.uniforms.lawnPaint = { value: meadow }
        shader.fragmentShader = 'uniform sampler2D lawnPaint;\n' + shader.fragmentShader
      }
      shader.vertexShader =
        'varying float softHeight;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        #ifdef USE_INSTANCING
          softHeight=(modelMatrix*instanceMatrix*vec4(transformed,1.)).y;
        #else
          softHeight=(modelMatrix*vec4(transformed,1.)).y;
        #endif
      `,
        )
      shader.fragmentShader =
        'varying float softHeight;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
        #include <color_fragment>
        vec3 albedo=diffuseColor.rgb;
        ${
          ground
            ? meadowPaint
            : roof
              ? 'albedo=mix(vec3(.30,.083,.065),vec3(.62,.198,.137),smoothstep(.03,.66,albedo.r));'
              : `
          float warm=smoothstep(.035,.22,albedo.r-albedo.g)*(1.-smoothstep(.28,.63,albedo.g));
          float green=smoothstep(.012,.12,albedo.g-max(albedo.r,albedo.b));
          albedo=mix(albedo,albedo*vec3(.96,.99,1.04)+vec3(.021,.014,.018),warm*.64);
          albedo=mix(albedo,albedo*vec3(.9,1.14,1.07)+vec3(.012,.048,.031),green*.55);
        `
        }
        ${track ? pitchPaint : ''}
        diffuseColor.rgb=albedo;
      `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
        float upFacing=dot(normal,viewMatrix[1].xyz);
        float edgeLight=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
        float foot=smoothstep(.0,1.65,softHeight);
        ${
          ground
            ? ''
            : `
          outgoingLight*=mix(vec3(.75,.70,.72),vec3(1.),foot);
          outgoingLight+=vec3(1.,.84,.63)*edgeLight*max(.0,upFacing+.27)*${leaves ? '.145' : '.043'};
          outgoingLight+=diffuseColor.rgb*vec3(.06,.075,.14)*(1.-upFacing)*.55;
        `
        }
        #include <opaque_fragment>
      `,
          )
    }
  })
  return meadow
}
