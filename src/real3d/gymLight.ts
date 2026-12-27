import * as T from 'three'
import atlas from './atlas.json'

export type GymMaps = Record<string, T.Texture>
export const archHeight = (u: number) => 10.12 + 5.55 * (1 - (u / 23) ** 2)
export const lampRows = [50.9, 67.9, 84.9, 101.9]
export const lamps = Array.from({ length: 17 }, (_, i) => 2.3 * (i - 8))

// P24: a bank of downlights along each crossbeam. Integrate their cone lobes
// and the two high-window strips onto a local grid once, in linear light.
// Channels hold downlight, reflected uplight, east and west daylight.
export function hallLight() {
  const nx = 35,
    ny = 11,
    nz = 25
  const pixels = new Uint8Array(nx * ny * nz * 4)
  for (let k = 0; k < nz; k++) {
    const z = -23 + (46 * k) / (nz - 1)
    for (let j = 0; j < ny; j++) {
      const y = (16 * j) / (ny - 1)
      for (let i = 0; i < nx; i++) {
        const x = 42 + (66 * i) / (nx - 1)
        let direct = 0,
          bounce = 0
        for (const row of lampRows)
          for (const u of lamps) {
            const dy = archHeight(u) - 1.6 - y,
              r2 = (row - x) ** 2 + (u - z) ** 2 + dy * dy + 3
            if (dy > 0) direct += (19 * ((dy * dy) / r2) ** 3) / r2
            bounce += 0.86 / (r2 + 4)
          }
        const strip = (dx: number) =>
          Math.exp(-dx / 13) *
          Math.exp(-((y - 8) ** 2) / 92) *
          (0.28 + 0.72 * Math.min(1, Math.max(0, (18 + dx * 0.6 - Math.abs(z)) / 5)))
        const index = ((k * ny + j) * nx + i) * 4
        pixels.set(
          [
            Math.min(255, 85 * direct),
            Math.min(255, 260 * bounce),
            255 * strip(108 - x),
            255 * strip(x - 42),
          ],
          index,
        )
      }
    }
  }
  const map = new T.Data3DTexture(pixels, nx, ny, nz)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Share the same coefficients and normal orientation between the room and
// moving objects. Clamp the probe grid to texel centres at the walls.
export const hallIrradiance = `
  uniform highp sampler3D gymLight;
  vec3 hallIrradiance(vec3 point,vec3 n,out vec4 lamps){
    vec3 grid=clamp((point-vec3(42.,0.,-149.))/vec3(66.,16.,46.),0.,1.);
    lamps=textureLod(gymLight,(grid*vec3(34.,10.,24.)+.5)/vec3(35.,11.,25.),0.);
    float ceiling=lamps.r*(.48+.99*max(0.,n.y))+.49*lamps.g;
    float windowLight=dot(lamps.ba,.37+.73*max(vec2(n.x,-n.x),vec2(0.)));
    return vec3(.29,.315,.355)+vec3(1.,.958,.85)*ceiling*1.12+vec3(.81,.97,1.19)*windowLight;
  }

  // Project reflections onto the actual window walls and the four lamp
  // rows. Rough surfaces see wider sources with lower peak radiance.
  vec3 hallReflection(vec3 point,vec3 n,vec3 toEye,float rough){
    vec3 ray=reflect(-toEye,n);
    vec3 p=point-vec3(75.,7.,-126.);
    vec3 wall=vec3(32.5,7.,22.7);
    vec3 reach=max(wall-sign(ray)*p,vec3(0.))/max(abs(ray),vec3(.001));
    vec3 hit=p+ray*min(reach.x,min(reach.y,reach.z));
    float width=.5+rough*rough*13.;
    float windowEdge=min(abs(hit.x)-32.,min(2.8-abs(hit.y-.92),19.28-abs(hit.z)));
    float panels=smoothstep(-width,width,windowEdge)*smoothstep(2.,5.,abs(hit.z));
    float row=abs(mod(hit.x-1.4,17.)-8.5);
    float lamps=smoothstep(5.,7.,hit.y)*(1.-smoothstep(.0,width,row));
    return vec3(.12,.13,.135)+(.9-.68*rough)*
      (vec3(.79,.95,1.19)*panels+vec3(1.32,1.21,1.07)*lamps);
  }
`

// Frosted panes transmit a broad lobe of the aligned campus sky. Keeping
// the frame falloff separate avoids treating the entire window as an LED.
export function highWindows(sky: T.Texture) {
  return new T.ShaderMaterial({
    uniforms: { panorama: { value: sky } },
    vertexShader: `
      varying vec3 world, tint;
      varying vec2 pane;
      void main(){
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        world=p.xyz;
        pane=uv;
        tint=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader: `
      uniform sampler2D panorama;
      varying vec3 world, tint;
      varying vec2 pane;
      void main(){
        vec3 ray=normalize(world-cameraPosition);
        vec2 at=vec2(.5+atan(ray.z,ray.x)*.159155,.5+asin(clamp(ray.y,-1.,1.))*.31831);
        vec3 sky=texture2D(panorama,at).rgb;
        float y=dot(sky,vec3(.2126,.7152,.0722));
        vec2 edge=min(pane,1.-pane);
        float frame=.68+.32*smoothstep(0.,.094,min(edge.x,edge.y));
        vec3 transmitted=.42+sky/(.78+.57*y);
        transmitted*=.77+.39*smoothstep(4.8,10.7,world.y);
        gl_FragColor=vec4(tint*frame*transmitted,1.);
        #include <colorspace_fragment>
      }
    `,
  })
}

export function indoor(light: T.Data3DTexture, maps: GymMaps, floor = false) {
  const mat = new T.MeshStandardMaterial({ roughness: floor ? 0.69 : 0.8, envMapIntensity: 0.04 })
  mat.customProgramCacheKey = () => 'court-light-' + floor
  mat.onBeforeCompile = (shader) => {
    const [x, y, w, h] = atlas.tennisPaint
    shader.uniforms.wornPaint = { value: maps.facades }
    shader.uniforms.gymLight = { value: light }
    shader.uniforms.paintGrain = { value: maps.render }
    shader.fragmentShader =
      hallIrradiance + 'uniform sampler2D paintGrain,wornPaint;\n' +
      shader.fragmentShader.replace(
        '#include <aomap_fragment>',
        `
    #include <aomap_fragment>
    vec3 gymPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 gymN=normalize(normal*mat3(viewMatrix));
    vec4 irradianceGym;
    vec3 lightSum=hallIrradiance(gymPoint,gymN,irradianceGym);
    vec3 interiorEdges=vec3(32.9,7.9,22.9)-abs(gymPoint-vec3(75.,8.,-126.));
    float edge=min(interiorEdges.x,interiorEdges.z);
    float contact=mix(.87,1.,smoothstep(.08,1.8,edge)) * mix(.77,1.,smoothstep(.12,1.5,gymPoint.y));
    vec2 localWall=vec2(abs(gymN.x)>.5?gymPoint.z:gymPoint.x,gymPoint.y);
    vec2 gritAt=abs(gymN.y)>.5?gymPoint.xz:localWall;
    float grit=texture2D(paintGrain,gritAt*.72).r;
    // P24: worn green paint is confined to the lower east wall.
    if(gymPoint.x>107.55&&abs(gymN.x)>.95&&gymPoint.y<4.79&&gymPoint.y>.35){
      vec2 q=(gymPoint.zy-vec2(-123.7,2.64))/vec2(2.55,2.89);
      vec2 px=vec2(${x}.,${y}.)+vec2(${w}.,${h}.)*clamp(vec2(.5+q.x,.5-q.y),0.,1.);
      vec3 worn=textureLod(wornPaint,vec2(px.x/1536.,1.-px.y/1024.),0.).rgb;
      float flake=smoothstep(.14,.46,worn.g)*(1.-smoothstep(.37,.5,max(abs(q.x),abs(q.y))));
      diffuseColor.rgb=mix(diffuseColor.rgb,worn,.91*flake);
    }
    // Light reflected from the high windows along the ribbed soffit.
    float panel=smoothstep(10.,12.,gymPoint.y);
    float beam=abs(fract((gymPoint.x-75.)/6.46+.5)-.5);
    float glint=pow(clamp(abs(gymN.y),0.,1.),4.)*smoothstep(.045,.12,beam);
    lightSum*=1.-.34*panel;
    lightSum+=vec3(.63,.72,.82)*panel*glint*irradianceGym.b*smoothstep(90.,105.,gymPoint.x);
    lightSum+=vec3(.19,.18,.14)*irradianceGym.b*(1.-smoothstep(7.,11.,gymPoint.y));
    // Keep outdoor sky probes and sunlight from leaking through the solid envelope.
    reflectedLight.directDiffuse=vec3(0.);
    reflectedLight.directSpecular=vec3(0.);
    reflectedLight.indirectSpecular=material.specularColor*
      hallReflection(gymPoint,gymN,normalize(cameraPosition-gymPoint),material.roughness)*contact;
    reflectedLight.indirectDiffuse=diffuseColor.rgb*lightSum*(.86+grit*.44)*${floor ? 'mix(.61,1.,smoothstep(.18,3.,edge))' : 'contact'};
    `,
      )
  }
  return mat
}

// The shallow housing hides the emitting face at grazing angles.
// A depth-tested halo covers the remaining lens scatter around a bright diode.
// The grid above supplies the actual diffuse illumination.
export function halos() {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
 varying vec2 ray;
 varying float power;
 void main(){
  ray=uv*2.-1.;
  vec4 view=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
  power=smoothstep(.025,.32,view.y/max(length(view.xyz),.01));
  view.xy+=position.xy*(2.+max(0.,-view.z)*.024);
  view.z+=.26;
  gl_Position=projectionMatrix*view;
 }`,
    fragmentShader: `
 varying vec2 ray;
 varying float power;
 void main(){
  float r=dot(ray,ray);
  float glow=.112*exp(-5.7*r)+1.7*exp(-51.*r);
  gl_FragColor=vec4(1.,.914,.77,glow*power);
 }`,
  })
  const lights = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, lamps.length * lampRows.length)
  let i = 0
  for (const x of lampRows)
    for (const u of lamps) {
      lights.setMatrixAt(i++, new T.Matrix4().makeTranslation(x, archHeight(u) - 1.68, u - 126))
    }
  lights.name = 'tennis-halation'
  return lights
}
