import * as T from 'three'
import { jetsPlan } from '../campus/binhaiPlan'
import { fountainLevel } from './roads'

// Low bubbling circle on the outside, a crown of taller streams in the middle.
// Use the original inlaid nozzles, leaving open lanes across the dry plaza.
export function squareJets(scene: T.Scene) {
  const { half, rows, z } = jetsPlan
  const step = (half * 2) / rows
  const origins: number[] = []
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < rows; j++) {
      const a = i - (rows - 1) * 0.5,
        b = j - (rows - 1) * 0.5
      const r = a * a + b * b
      if (![0, 5, 18, 20].includes(r)) continue
      origins.push(a * step, b * step, r === 0 ? 3.44 : r === 5 ? 1.96 : 0.87, Math.atan2(a, b))
    }
  const time = { value: 0.16 }
  // All streams and droplets are indexed together, using one draw. The
  // translucent spray thins out within arm's reach of a walking camera.
  const xyz: number[] = [],
    data: number[] = [],
    index: number[] = []
  const section = (n: number, rings: number, mode: number) => {
    const start = xyz.length / 3
    for (let j = 0; j <= rings; j++) {
      const t = j / rings
      for (let i = 0; i < n; i++) {
        const angle = (i / n) * Math.PI * 2
        const v = start + j * n + i,
          w = start + j * n + ((i + 1) % n)
        xyz.push(Math.cos(angle), t, Math.sin(angle))
        data.push(mode)
        if (j) index.push(v - n, v, w - n, w - n, v, w)
      }
    }
  }
  section(10, 16, 0)
  for (let i = 1; i <= 8; i++) section(6, 5, i)
  section(24, 1, -1)
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('piece', new T.Float32BufferAttribute(data, 1))
  geo.setAttribute('origin', new T.InstancedBufferAttribute(new Float32Array(origins), 4))
  geo.instanceCount = origins.length / 4
  geo.setIndex(index)
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 9)
  const mat = new T.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      uniform float time;
      attribute float piece;
      attribute vec4 origin;
      varying vec3 tint;
      varying float alpha;
      void main(){
        float t=position.y;
        float phase=3.4*time+origin.w*3.+origin.z;
        float h=origin.z*(.74+.255*sin(phase));
        float flow=sin(19.*t-12.*time+2.*origin.w);
        vec3 p=vec3(origin.x,0.,origin.y);
        vec2 axis=position.xz;
        if(piece<-.5){
          float pulse=fract(.91*time+origin.z);
          p.xz+=axis*(.12+.36*pulse+.056*t);
          p.y=.024;
          tint=vec3(.74,.955,1.16);
          alpha=.49*(1.-pulse);
        }else if(piece<.5){
          float r=(.045+.012*flow+.073*pow(t,7.))*(.69+.23*origin.z);
          p.xz+=axis*r+t*t*vec2(.073,.017);
          p.y=h*t;
          tint=mix(vec3(.085,.62,.895),vec3(1.16,1.29,1.45),.28+.52*t+.18*flow);
          float gloss=pow(max(.0,dot(axis,vec2(.8,.6))),7.);
          tint+=vec3(gloss*.78);
          alpha=.43+.21*t;
        }else{
          float angle=piece*2.4+origin.w;
          float rt=fract(time*1.45+piece*.387+origin.w);
          float size=(.039+.020*sin(piece*4.))*(1.-rt*rt);
          p.xz+=.075+vec2(sin(angle),cos(angle))*(.065+.39*rt)+size*axis*sin(3.14159*t);
          p.y=h*(.948+.63*rt-1.577*rt*rt)-size*cos(3.14159*t);
          tint=vec3(.84,1.23,1.36);
          alpha=.8;
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        alpha*=smoothstep(.64,2.7,length(eye.xyz))*(1.-smoothstep(98.,160.,length(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec3 tint;varying float alpha;
      void main(){gl_FragColor=vec4(tint,alpha);}
    `,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'plaza-jets'
  mesh.position.set(0, fountainLevel + 0.015, z)
  scene.add(mesh)
  const frustum = new T.Frustum()
  const matrix = new T.Matrix4()
  return (dt: number, camera: T.Camera) => {
    time.value += dt
    if (camera.position.distanceToSquared(mesh.position) > 168 * 168) return false
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    return frustum.intersectsObject(mesh)
  }
}
