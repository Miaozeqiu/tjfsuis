import * as T from 'three'
import { canopyLayout } from './canopyAtlas'

// In the fixed sun basis the two library pairs fit in two disjoint 24 m
// squares. Offsets along the sun ray keep all depths within +/- 16 m.
// The offline bake checks the four borders and the depth range.
export const libraryViews = [[31, 50, -70], [85, 23, -25]] as const
export const patchSize = 24
export const patchRate = (width: number) => width === 1152 ? 24 : 10

export function librarySun(scene: T.Scene, map: T.DataTexture, sun: T.Vector3) {
  const { right, up, rate } = map.userData.canopy
  const axis = sun.clone().normalize()
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  for (const [i, [x, y, d]] of libraryViews.entries()) {
    for (const v of [0, 1]) for (const u of [0, 1]) {
      const p = axis.clone().multiplyScalar(d)
        .addScaledVector(right, x + (u - .5) * patchSize)
        .addScaledVector(up, y + (v - .5) * patchSize)
      positions.push(p.x, p.y, p.z)
      uv.push(u, v + i)
    }
    const j = 4 * i
    indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)

  // Reconstruct the actual light-space depth, including the 15 foliage
  // coverage tags. Opaque buildings, the ground and other trees still
  // compete for the closest fragment in the normal depth test.
  const depth = new T.ShaderMaterial({
    uniforms: { field: { value: map }, sidePixels: { value: 0 }, distanceScale: { value: 0 } },
    vertexShader: `
      varying vec2 location;
      void main(){
        location=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      #include <packing>
      uniform sampler2D field;
      uniform float distanceScale,sidePixels;
      varying vec2 location;
      void main(){
        ivec2 p=ivec2(location*sidePixels)*ivec2(2,1)+ivec2(0,${canopyLayout.table});
        vec2 bytes=vec2(texelFetch(field,p,0).a,texelFetch(field,p+ivec2(1,0),0).a);
        float code=dot(floor(bytes*255.+.5),vec2(1.,256.));
        if(code==0.)discard;
        float tag=floor(code/4096.);
        float z=gl_FragCoord.z-(mod(code,4096.)-2048.)*distanceScale;
        gl_FragDepth=z;
        gl_FragColor=packDepthToRGBA(z);
        if(tag>0.)gl_FragColor.a=(77.+tag)/255.;
      }
    `,
    side: T.DoubleSide, blending: T.NoBlending,
  })
  const stamp = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))
  stamp.customDepthMaterial = depth
  stamp.name = 'library-sun'
  stamp.castShadow = true
  stamp.visible = false
  scene.add(stamp)
  const trees = scene.getObjectsByProperty('name', 'library-tree')
  return {
    project(light: T.DirectionalLight) {
      if (!rate.value || !stamp.castShadow || trees.some(tree => !tree.visible || !tree.castShadow)) return false
      const { far, near } = light.shadow.camera
      depth.uniforms.sidePixels.value = patchSize * patchRate(map.image.width)
      depth.uniforms.distanceScale.value = 1 / ((far - near) * 128)
      for (const tree of trees) tree.visible = false
      stamp.visible = true
      return true
    },
    restore() {
      if (!stamp.visible) return
      stamp.visible = false
      for (const tree of trees) tree.visible = true
    },
  }
}
