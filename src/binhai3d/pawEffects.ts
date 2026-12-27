import * as T from 'three'
import type { rig } from './gait'
import { takeoff, touchdown } from './stridePoses'

type Motion = ReturnType<ReturnType<typeof rig>['query']>
const { sin, cos, PI } = Math

// One instanced batch for dust puffs, kicked-up leaves and four-point
// glints. Particles stay where a paw touched down, even on a fast turn.
export function pawEffects(scene: T.Scene) {
  const capacity = 64
  const geometry = new T.PlaneGeometry(2, 2)
  const params = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
  geometry.setAttribute('particle', params)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 particle;
      varying vec3 info;
      varying vec2 coord;
      void main(){
        info=particle;
        coord=position.xy;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 info;
      varying vec2 coord;
      void main(){
        float t=info.x;
        float k=info.y;
        float variant=info.z;
        float a=1.-smoothstep(.41,1.,t);
        vec3 col;
        if(k<.5){
          float r=length(coord);
          float edge=.18+.19*variant;
          a*=smoothstep(0.,.135,t)*(1.-smoothstep(edge,1.,r))*(.51-.22*t);
          col=mix(vec3(.94,.658,.36),vec3(1.,.917,.716),.46+.45*coord.y);
        }else if(k<1.5){
          vec2 p=coord;
          float vein=.18*(p.y*p.y-.4);
          a*=1.-smoothstep(.388,.431,abs(p.x-vein)+.45*p.y*p.y);
          col=mix(vec3(.245,.51,.065),vec3(.823,.83,.173),variant);
          col*=.8+.2*step(vein,p.x)+.4*(1.-smoothstep(.008,.043,abs(p.x-vein)));
        }else{
          vec2 p=sqrt(abs(coord)*vec2(1.32,1.));
          a*=1.-smoothstep(.91,1.,p.x+p.y);
          col=mix(vec3(2.,.913,.15),vec3(2.,2.,1.36),variant);
        }
        gl_FragColor=vec4(col,a);
      }
    `,
  })
  const batch = new T.InstancedMesh(geometry, mat, capacity)
  batch.name = 'paw-effects'
  batch.frustumCulled = false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.count = 0
  batch.visible = false
  scene.add(batch)
  const pool = Array.from({ length: capacity }, () => ({
    anchor: new T.Vector3(),
    velocity: new T.Vector3(),
    age: 1,
    life: 0,
    radius: 0,
    variant: 0,
    type: 0,
  }))
  const pose = new T.Object3D()
  let next = 0
  function emit(where: T.Vector3, angle: number, type: number, speed: number) {
    const part = pool[next]!
    next = (next + 1) % capacity
    const rnd = Math.random()
    part.type = type
    part.variant = rnd
    part.anchor.copy(where)
    part.age = 0
    part.life = (type === 1 ? 0.43 : type === 2 ? 0.47 : 0.29) + 0.21 * rnd
    part.velocity.set(
      sin(angle) * speed,
      type === 1 ? 1.91 + rnd : type === 2 ? 1.64 + rnd : 0.54 + 0.5 * rnd,
      cos(angle) * speed,
    )
    part.radius = type === 1 ? 0.079 + 0.04 * rnd : type === 2 ? 0.078 + 0.095 * rnd : 0.098 + 0.125 * rnd
  }
  function clear() {
    for (const p of pool) p.life = 0
    batch.visible = false
  }
  const point = new T.Vector3()
  function impact(where: T.Vector3) {
    for (let i = 0; i < 7; ++i) {
      const angle = i * 2 * PI / 7
      emit(where, angle, 2, 2.4 + .6 * Math.random())
      const p = pool[(next + capacity - 1) % capacity]!
      p.life *= .43
      p.velocity.y = .64 + 1.82 * Math.random()
    }
  }
  function greet(root: T.Group, camera: T.Camera) {
    for (let i = 0; i < 7; i++) {
      const angle = (2 * PI * i) / 7
      point
        .set(1.01 * cos(angle), 1.46 + 0.78 * sin(angle), 0.072)
        .applyQuaternion(camera.quaternion)
        .add(root.position)
      emit(point, i, 2, 0.18)
    }
  }
  function ground(root: T.Group, prev: Motion, now: Motion, grass: boolean) {
    const { action, elapsed, run, push } = now
    const landing = action ? touchdown[action] : 0
    const impact = action && prev.elapsed < landing && elapsed >= landing
    const launching = action && prev.elapsed < takeoff && elapsed >= takeoff
    const step = !action && run > 0.35 && push !== 0
    if (!impact && !step && !launching) return
    root.updateMatrixWorld()
    if (step) {
      // Kick up a little dust behind the departing heel, away from
      // the next planted foot. Fade it in as the pad clears the ground.
      const ankle = root.getObjectByName(push > 0 ? 'ankle.L' : 'ankle.R')!
      point.set(0.063 * push, 0, -0.123).applyMatrix4(ankle.matrixWorld)
      point.y = root.position.y + 0.043
      for (let i = 0; i < 3; i++)
        emit(
          point,
          root.rotation.y + PI + (i - 1) * 0.79,
          grass && i === 1 ? 1 : 0,
          0.94 + 0.46 * Math.random(),
        )
    } else {
      const n = impact ? 16 : 8
      for (let i = 0; i < n; i++) {
        const angle = (2 * PI * i) / n + 0.13 * Math.random()
        point.set(0.246 * cos(angle), 0.073, 0.246 * sin(angle)).add(root.position)
        emit(
          point,
          PI / 2 - angle,
          grass && i % 3 === 1 ? 1 : 0,
          (impact ? 2.31 : 1.2) * (0.6 + 0.45 * Math.random()),
        )
      }
    }
  }
  function update(dt: number, camera: T.Camera) {
    let n = 0
    for (const p of pool) {
      p.age += dt
      if (p.age >= p.life) continue
      const t = p.age / p.life
      const leaf = p.type === 1
      pose.position.copy(p.anchor).addScaledVector(p.velocity, p.age)
      pose.position.y -= (leaf ? 4.8 : p.type === 2 ? 1.84 : 0.83) * p.age * p.age
      if (pose.position.y < p.anchor.y - 0.03) continue
      const scale = p.radius * (p.type === 0 ? 0.44 + Math.sin(t * 2.28) : 0.29 + sin(t * PI))
      pose.scale.setScalar(scale)
      pose.quaternion.copy(camera.quaternion)
      pose.rotateZ(p.variant * 1.93 + t * (leaf ? 5.4 : 0.68))
      if (leaf) pose.rotateX(p.variant * 3 + t * 6)
      pose.updateMatrix()
      params.setXYZ(n, t, p.type, p.variant)
      batch.setMatrixAt(n++, pose.matrix)
    }
    const changed = batch.visible || n > 0
    batch.count = n
    batch.visible = !!n
    if (n) {
      batch.instanceMatrix.needsUpdate = true
      params.needsUpdate = true
    }
    return changed
  }
  return { clear, ground, greet, impact, update }
}
