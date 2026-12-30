import * as T from 'three'

// The orthographic campus sun uses r180 RGBA-packed depth. In its working
// range (> 1/8), float32 precision leaves the low byte at multiples of 64.
// Reserve 78..92 for leaf coverage, keeping all 24 high bits. Even over
// the 910 m frustum the depth error is less than 0.055 millimetres.
export function markLeafDepth(source: string, foliage = 'true') {
  return source.replace(
    'gl_FragColor = packDepthToRGBA( fragCoordZ );',
    `$&
    if (${foliage} && fragCoordZ>.125 && fragCoordZ<1.)
      gl_FragColor.a=(78.+14.*smoothstep(.37,1.,diffuseColor.a))/255.;`,
  )
}

export const leafTag = `
  float isLeaf(vec4 sampleDepth){
    return step(.125,sampleDepth.r)*step(abs(sampleDepth.a*255.-85.),7.5);
  }
`

// Project the primary wind direction from sprays.ts onto the sun's
// orthographic basis. The displacement is relative to the *cached* map.
// A fresh map (and reduced motion) must have exactly zero displacement.
export function shadowWind(sun: T.Vector3) {
  const right = new T.Vector3(sun.z, 0, -sun.x).normalize()
  const up = new T.Vector3().crossVectors(sun, right).normalize()
  const bend = new T.Vector3(0.007, 0, 0.003)
  const uniform = { value: new T.Vector4(0, 0, bend.dot(right), bend.dot(up)) }
  let reference = 0
  return {
    uniform,
    update(seconds: number, refresh: boolean) {
      const phase = seconds * 1.78
      if (refresh) reference = phase
      uniform.value.x = Math.sin(phase) - Math.sin(reference)
      uniform.value.y = Math.cos(phase) - Math.cos(reference)
    },
  }
}
