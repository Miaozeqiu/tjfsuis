import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { plates } from './vehiclePlates'
import { coachwork } from './coachwork'
import { streetHeight } from '../binhai3d/roads'
import { axle, track, wheelRadius } from './roadWheel'
import { groundContact } from './contact'

function campusFaces(maps: Record<string, T.Texture>) {
  return Object.fromEntries(['south', 'north', 'east', 'west'].map((k) => [k, { value: maps[k] }]))
}
const reflectCourt = `
  uniform sampler2D south,north,east,west;
  vec3 reflectCourt(vec3 r, float blur) {
    vec2 p=.5+vec2(-r.x*sign(r.z)/3.,r.y*.5)/max(.001,abs(r.z));
    vec2 q=.5+vec2(r.z*sign(r.x)/3.,r.y*.5)/max(.001,abs(r.x));
    vec3 a=r.z>0.?texture2D(south,p,blur).rgb:texture2D(north,p,blur).rgb;
    vec3 b=r.x>0.?texture2D(east,q,blur).rgb:texture2D(west,q,blur).rgb;
    vec3 wall=mix(a,b,smoothstep(-.17,.17,abs(r.x)-abs(r.z)));
    return mix(vec3(.097,.106,.13),wall,smoothstep(-.43,-.12,r.y));
  }
`

// The front and rear screens use the same campus panoramas as building
// windows. Use world-space reflections so turning past a parked vehicle
// changes the apparent skyline. The dashboard is actual geometry.
function windscreens(maps: Record<string, T.Texture>) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { ...campusFaces(maps), sky: { value: maps.sky } },
    vertexShader: `
      attribute float gloss;
      varying float optic;
      varying vec3 world, local, facing;
      void main(){
        optic=1.-step(.1,gloss);
        mat4 model=modelMatrix;
        #ifdef USE_INSTANCING
          model=model*instanceMatrix;
        #endif
        vec3 scales=vec3(length(model[0].xyz),length(model[1].xyz),length(model[2].xyz));
        facing=normalize(mat3(model)*(normal/(scales*scales)));
        local=position;
        world=(model*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader: `
      ${reflectCourt}
      uniform sampler2D sky;
      varying float optic;
      varying vec3 world, local, facing;
      void main(){
        if(!gl_FrontFacing){
          if (optic>.5) discard;
          gl_FragColor=vec4(.014,.02,.028,.69);
        }else{
          vec3 V=normalize(cameraPosition-world);
          vec3 N=normalize(facing);
          float f=pow(1.-clamp(dot(N,V),0.,1.),4.);
          vec3 r=reflect(-V,N);
          vec3 env=texture2D(sky,vec2(.5+atan(r.z,r.x)*.159155,.5+asin(clamp(r.y,-1.,1.))*.31831)).rgb;
          vec3 reflection=mix(reflectCourt(r,.4),env/(.68+env),smoothstep(.34,.69,r.y));
          float top=smoothstep(1.31,1.428,local.y);
          float side=smoothstep(.63,.78,abs(local.x));
          float rear=1.-smoothstep(-1.15,-.71,local.z);
          float heat=abs(fract(local.y*26.)-.5);
          float wire=rear*(1.-smoothstep(.017,.036+fwidth(local.y)*13.,heat))*(1.-smoothstep(.005,.018,fwidth(local.y)));
          vec3 tint=vec3(.017,.034,.04)+reflection*vec3(.189,.223,.26)*(.7+1.8*f);
          tint=mix(tint,vec3(.008,.018,.024),.41*top);
          gl_FragColor=vec4(mix(tint,vec3(.17,.088,.042),.46*wire),min(.965,.801+.091*side+.102*rear+.14*top+.5*f));
          // The clear lens over a lamp shares the glass batch, but
          // transmits the reflectors and has no cabin tint or heater.
          if (optic>.5) gl_FragColor=vec4(reflection*vec3(.57,.68,.82),.136+.29*f);
        }
        #include <colorspace_fragment>
      }
    `,
  })
}

// Coat, rubber and metal share one indexed batch. A negative roughness
// selects the per-car paint only on the stamped bodywork and mirror caps.
function carFinish(maps: Record<string, T.Texture>, paint = '#185475') {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.31,
    metalness: 0.32,
    envMapIntensity: 1.23,
  })
  mat.customProgramCacheKey = () => 'campus-road-vehicle'
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, campusFaces(maps))
    shader.uniforms.paint = { value: new T.Color(paint) }
    shader.vertexShader =
      'attribute float gloss; varying float coating; uniform vec3 paint;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
        #include <color_vertex>
        coating=gloss;
        vColor.rgb=color.rgb;
        if(gloss<0.){
          #ifdef USE_INSTANCING_COLOR
            vColor.rgb*=instanceColor;
          #else
            vColor.rgb*=paint;
          #endif
        }
      `,
      )
    shader.fragmentShader =
      reflectCourt +
      'varying float coating;\n' +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor=abs(coating);',
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\n metalnessFactor=coating>.59?.024:coating<0.?.38:.32;',
        )
        .replace(
          '#include <opaque_fragment>',
          `
          // Thin clear coat. The campus is sharp at grazing angles and
          // gradually transfers to the existing sky reflection on the hood.
          if (coating < 0.) {
            vec3 eyeDir=normalize(vViewPosition);
            vec3 r=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
            float grazing=pow(1.-clamp(dot(eyeDir,normal),0.,1.),3.);
            float weight=(.049+.165*grazing)*(1.-smoothstep(.29,.61,r.y));
            vec3 skyline=reflectCourt(r,1.74);
            outgoingLight=mix(outgoingLight,skyline*vec3(.804,.854,.92),weight);
          } else if (coating < .08) {
            vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            outgoingLight=mix(outgoingLight,reflectCourt(r,.45)*vec3(.76,.83,.9),.82);
          }
          #include <opaque_fragment>
        `,
        )
  }
  return mat
}

export function parkedCars(maps: Record<string, T.Texture>) {
  type Car = { matrix: T.Matrix4; color: T.Color; utility: boolean }
  const cells = new Map<string, Car[]>()
  const models = new Map<boolean, ReturnType<typeof coachwork>>()
  type Block = {
    mesh: T.InstancedMesh
    trim: T.InstancedMesh
    model: ReturnType<typeof coachwork>
    cars: Car[]
    box: T.Box3
  }
  const blocks: Block[] = []
  const previous = new T.Vector3(Infinity, Infinity, Infinity),
    pos = new T.Vector3()
  function add(x: number, z: number, paint: string, yaw: number) {
    const utility = Math.sin(9.8 * x + z) > 0.12
    const key = Math.floor(x / 46) + ':' + Math.floor(z / 46) + (utility ? '-cross' : '-sedan')
    const list = cells.get(key) ?? []
    const matrix = new T.Matrix4().makeRotationY(yaw)
    matrix
      .scale(new T.Vector3(0.983 + 0.016 * Math.cos(z + 2 * x), 1, 0.974 + 0.019 * Math.sin(x - z)))
      .setPosition(x, streetHeight(x, z), z)
    list.push({ matrix, color: new T.Color(paint), utility })
    cells.set(key, list)
  }
  function finish(scene: T.Scene) {
    if (!cells.size) return
    const screens = windscreens(maps)
    const mat = carFinish(maps)
    const contact: T.Matrix4[] = []
    for (const [key, cars] of cells) {
      const utility = cars[0].utility
      const model = models.get(utility) ?? coachwork(utility)
      models.set(utility, model)
      contact.push(...cars.map((c) => c.matrix))
      const parts = [model.body, model.detail, model.windows]
      const [mesh, trim] = parts.map((geometry, i) => {
        const mesh = new T.InstancedMesh(geometry, i === 2 ? screens : mat, cars.length)
        cars.forEach(({ matrix, color }, k) => {
          mesh.setMatrixAt(k, matrix)
          if (i !== 2) mesh.setColorAt(k, color)
        })
        mesh.name = 'parked-' + ['body-', 'trim-', 'glass-'][i] + key
        mesh.receiveShadow = i !== 2
        mesh.castShadow = i === 0
        mesh.computeBoundingSphere()
        scene.add(mesh)
        return mesh
      })
      trim.instanceMatrix.setUsage(T.DynamicDrawUsage)
      trim.instanceColor!.setUsage(T.DynamicDrawUsage)
      blocks.push({ mesh, trim, model, cars, box: new T.Box3().setFromObject(mesh) })
    }
    groundContact(scene, 'vehicle-contact', contact, 3.5, 6.3, [
      [0, 0, 0.57, 1.76, 0.373, 0.64],
      [0, 0, 0.415, 1.528, 0.57, 0.53],
      [track, axle, 0.094, 0.107, 0.113, 0.87],
      [-track, axle, 0.094, 0.107, 0.113, 0.87],
      [track, -axle, 0.094, 0.107, 0.113, 0.87],
      [-track, -axle, 0.094, 0.107, 0.113, 0.87],
    ])
    plates(scene, [...cells.values()].flat(), 2)
    cells.clear()
  }
  return {
    add,
    finish,
    drive: (body: T.Group) => travelCar(body, maps),
    update(camera: T.Camera) {
      if (previous.distanceToSquared(camera.position) < 0.49) return
      previous.copy(camera.position)
      for (const { mesh, trim, model, cars, box } of blocks) {
        const d = box.distanceToPoint(previous)
        mesh.geometry = d > (mesh.geometry === model.body ? 51 : 46) ? model.far! : model.body
        trim.count = 0
        if (d < 36) {
          for (const car of cars) {
            if (pos.setFromMatrixPosition(car.matrix).distanceToSquared(previous) > 34 * 34) continue
            trim.setMatrixAt(trim.count, car.matrix)
            trim.setColorAt(trim.count++, car.color)
          }
        }
        trim.visible = trim.count > 0
        if (!trim.visible) continue
        trim.instanceMatrix.needsUpdate = true
        trim.instanceColor!.needsUpdate = true
      }
    },
    dispose() {
      // One of the two sets of wheel buffers may not be in the scene.
      for (const { body, far } of models.values()) {
        body.dispose()
        far?.dispose()
      }
      models.clear()
    },
  }
}

// Local +Z on a parked car is -Z in the controller. Turn only the body,
// leaving each steering knuckle and rolling axle in the controller frame.
function travelCar(parent: T.Group, maps: Record<string, T.Texture>) {
  const car = coachwork(true, true)
  const shell = new T.Group()
  shell.rotation.y = Math.PI
  parent.add(shell)
  const paint = carFinish(maps, '#1b5667')
  const lights = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.24 })
  const backing = lights.clone()
  function attach(name: string, g: T.BufferGeometry, mat: T.Material) {
    const mesh = new T.Mesh(g, mat)
    mesh.name = name
    mesh.receiveShadow = true
    shell.add(mesh)
    return mesh
  }
  attach('rover-coach', car.body, paint).castShadow = true
  attach('rover-fittings', car.detail, paint)
  attach('rover-glass', car.windows, windscreens(maps))
  attach('stop-lights', car.stop!, lights)
  attach('reverse-lights', car.reverse!, backing)
  plates(shell, [{ utility: true, matrix: new T.Matrix4() }], 1)
  const tyre = new T.Mesh(mergeGeometries([car.wheel, car.fittings]), paint)
  tyre.name = 'road-wheel'
  tyre.receiveShadow = true
  return {
    tyre,
    halfTrack: track,
    halfWheelbase: axle,
    tyreRadius: wheelRadius(true),
    signals(stop: boolean, reverse: boolean) {
      lights.emissive.setRGB(stop ? 3.6 : 0.22, stop ? 0.078 : 0.003, 0.005)
      backing.emissive.setRGB(reverse ? 2.3 : 0, reverse ? 2.2 : 0, reverse ? 2.1 : 0)
    },
  }
}
