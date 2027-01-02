import * as T from 'three'
import type { Projectile } from '../online/protocol'
import { he, flash, incendiary, burning, type Ground } from './throwPhysics'

// A small periodic 3D density field shared across all active volumes. Sampling
// it along the ray keeps the silhouette stable while circling or entering it.
function noiseVolume() {
  const data = new Uint8Array(32 ** 3)
  let seed = 4521
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  const tex = new T.Data3DTexture(data, 32, 32, 32)
  tex.format = T.RedFormat
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.wrapS = tex.wrapT = tex.wrapR = T.RepeatWrapping
  tex.needsUpdate = true
  return tex
}
const fogVertex = `
varying vec3 world;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  world=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const fogFragment = `
uniform highp sampler3D field;
uniform float clock, radius, fade, floorY;
uniform vec3 centre;
uniform mat4 projectionMatrix;
varying vec3 world;
void main(){
  vec3 from=cameraPosition-centre,dir=normalize(world-cameraPosition);
  float along=-dot(dir,from);
  float chord=along*along+radius*radius-dot(from,from);
  if(chord<=0.)discard;
  float halfLen=sqrt(chord);
  float nearT=max(0.,along-halfLen),farT=along+halfLen;
  if(dir.y<-.0001)farT=min(farT,(floorY-cameraPosition.y)/dir.y);
  float span=farT-nearT;
  if(span<=.0)discard;
  // Test against opaque geometry at the front of the volume even when
  // the back face lies under the floor or the camera is inside the cloud.
  vec3 drift=vec3(.025,-.065,.014)*clock;
  vec3 q=(from+dir*nearT)/radius;
  vec3 stepV=dir*(span/(STEPS*radius));
  q+=stepV*.48;
  float mass=0.,light=0.;
  for(int i=0;i<int(STEPS);i++){
    vec3 moving=q+drift;
    float broad=texture(field,moving*.114).r;
    float n=broad*.52+texture(field,(q-drift*.42)*.30+vec3(.071*broad)).r*.33+texture(field,moving*.88).r*.15;
    float cell=1.-smoothstep(.71,1.,length(q)+(.54-n)*.76);
    float lit=clamp(.50+q.y*.37+q.x*.16+(n-.5)*1.12,.04,1.);
    float opacity=cell*(1.-mass)*min(.96,span*(1.+n*1.9)/STEPS);
    light+=opacity*lit;
    mass+=opacity;
    q+=stepV;
  }
  if(mass*fade<.012)discard;
  float t=nearT+span*(1.-smoothstep(.0,1.,span))*.56;
  vec4 clip=projectionMatrix*viewMatrix*vec4(cameraPosition+dir*max(.04,t),1.);
  gl_FragDepth=clamp(.5+.5*clip.z/clip.w,0.,1.);
  vec3 albedo=mix(vec3(.045,.048,.058),vec3(.52,.527,.54),light/mass);
  vec3 bright=vec3(2.75,.63,.09)*max(0.,1.-clock*5.2);
  gl_FragColor=vec4(albedo*.32+bright,min(1.,mass*1.18)*fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const flameVertex = `
attribute vec4 tuft;
varying vec2 vUv;
varying float phase;
uniform float clock;
void main(){
  phase=tuft.w;
  vUv=uv;
  float sway=sin(phase*43.+clock*7.);
  float high=.78+sin(clock*10.+phase*48.)*.17+phase*.53;
  vec4 p=modelViewMatrix*vec4(tuft.xyz,1.);
  p.xy+=vec2(position.x*(.72+.46*phase)+uv.y*uv.y*(sway*.20+.16),uv.y*high);
  gl_Position=projectionMatrix*p;
}`
const flameFragment = `
uniform highp sampler3D field;
uniform float clock,fade;
varying vec2 vUv;
varying float phase;
void main(){
  vec2 q=vec2(vUv.x-.5,vUv.y);
  vec2 flow=q*vec2(.14,.089)-vec2(.026,.125)*clock;
  float n=texture(field,vec3(flow,phase)).r*.64+texture(field,vec3(flow*2.7,phase)).r*.36;
  float s=abs(q.x+(n-.5)*(.14+q.y*.47));
  float heat=1.-s*1.75-q.y*.94+(n-.5)*.94;
  float a=smoothstep(.08,.27,heat)*smoothstep(0.,.10,q.y)*(1.-smoothstep(.66,1.,q.y))*fade;
  a*=1.-smoothstep(.37,.5,abs(q.x));
  if(a<.005)discard;
  vec3 tint=mix(vec3(1.22,.113,.006),vec3(3.4,1.29,.065),smoothstep(.36,.97,heat));
  tint=mix(vec3(.10,.039,.048),tint,smoothstep(.0,.18,q.y));
  gl_FragColor=vec4(tint,a*.83);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function throwEffects(floor: Ground, light: boolean) {
  const sphere = new T.IcosahedronGeometry(1.035, 3)
  const plane = new T.PlaneGeometry(1, 1)
  const noise = noiseVolume()
  function make(p: Pick<Projectile, 'id' | 'weapon' | 'x' | 'y' | 'z'>) {
    const clock = { value: 0 },
      fade = { value: 1 }
    const common = { clock, fade, field: { value: noise } }
    if (burning(p.weapon)) {
      const radius = p.weapon === incendiary ? 3.1 : 3.6
      const count = light ? 35 : 59
      const geo = new T.InstancedBufferGeometry()
      geo.setIndex(plane.index)
      for (const k of ['position', 'uv']) geo.setAttribute(k, plane.getAttribute(k))
      const seeds = new Float32Array(count * 4)
      for (let i = 0; i < count; i++) {
        const a = i * 2.399963 + p.id,
          r = (radius - 0.43) * Math.sqrt(i / count)
        const x = Math.cos(a) * r,
          z = Math.sin(a) * r
        seeds.set([x, floor(p.x + x, p.z + z) - p.y - 0.025, z, (i * 0.721 + 0.13) % 1], i * 4)
      }
      geo.instanceCount = count
      geo.boundingSphere = new T.Sphere(new T.Vector3(), radius + 1.6)
      geo.setAttribute('tuft', new T.InstancedBufferAttribute(seeds, 4))
      const mat = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: common,
        vertexShader: flameVertex,
        fragmentShader: flameFragment,
      })
      const mesh = new T.Mesh(geo, mat)
      // Scorched contact and glowing patches follow the spread of the fire.
      const base = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: common,
        vertexShader:
          'varying vec2 v; void main(){v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `
          varying vec2 v;uniform highp sampler3D field;uniform float fade,clock;
          void main(){
            float n=texture(field,vec3(v*.63,clock*.2)).r;
            float a=1.-smoothstep(.31,.48,length(v)+n*.058);
            gl_FragColor=vec4(mix(vec3(.056,.025,.02),vec3(1.25,.18,.03),smoothstep(.49,.92,n)),.83*a*fade);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      })
      const contact = new T.Mesh(plane, base)
      contact.rotation.x = -Math.PI / 2
      contact.scale.setScalar(radius * 2.35)
      contact.position.y = floor(p.x, p.z) - p.y + 0.046
      mesh.add(contact)
      contact.renderOrder = 2
      mesh.renderOrder = 3
      return {
        mesh,
        advance(age: number, left: number) {
          clock.value = age
          const rise = Math.min(1, 0.08 + age * 2.3)
          mesh.scale.set(rise, 1, rise)
          fade.value = Math.min(1, left * 2.5, rise * 3)
        },
        dispose() {
          mesh.removeFromParent()
          geo.dispose()
          mat.dispose()
          base.dispose()
        },
      }
    }
    if (p.weapon !== he && p.weapon !== flash) return
    const radius = { value: 1 },
      centre = new T.Vector3(p.x, p.y, p.z)
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      defines: { STEPS: light ? '5.0' : '8.0' },
      uniforms: {
        ...common,
        radius,
        floorY: { value: floor(p.x, p.z) },
        centre: { value: centre },
      },
      vertexShader: fogVertex,
      fragmentShader: fogFragment,
    })
    const mesh = new T.Mesh(sphere, mat)
    mesh.renderOrder = 4
    return {
      mesh,
      advance(age: number, left: number) {
        clock.value = age
        radius.value = 0.42 + 1.9 * (1 - Math.exp(-age * 11))
        centre.y = p.y + 0.21 + age * 1.6
        fade.value = Math.min(1, left * 4) * (p.weapon === flash ? 0.23 : 1)
        mesh.scale.setScalar(radius.value)
        mesh.position.y = centre.y - p.y
      },
      dispose() {
        mesh.removeFromParent()
        mat.dispose()
      },
    }
  }
  return {
    make,
    dispose() {
      noise.dispose()
      sphere.dispose()
      plane.dispose()
    },
  }
}
