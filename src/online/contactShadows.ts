import * as T from 'three'

// A standing player has one soft patch. Switch to contact points on the
// limbs and torso during a fall, still using one draw for the whole body.
export function contactShadows(width: number, depth: number) {
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 v;
      varying float strength;
      void main(){
        v = uv-.5;
        strength = instanceColor.r;
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 v;
      varying float strength;
      void main(){gl_FragColor=vec4(.025,.023,.03,strength*exp(-17.*dot(v,v)));}
    `,
  })
  return {
    create() {
      // 15 physical bones and up to two separately dropped items.
      const mesh = new T.InstancedMesh(geometry, material, 17)
      mesh.count = 1
      mesh.frustumCulled = false
      mesh.setMatrixAt(0, new T.Matrix4().makeScale(width, 1, depth))
      mesh.setColorAt(0, new T.Color().setScalar(.48))
      return mesh
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
