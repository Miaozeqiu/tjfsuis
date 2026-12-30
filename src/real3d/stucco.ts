import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// A painted elevation in local metres (+Z out). The reveal, the face and
// the side walls are a single solid cut from the same outline. Keep the
// finish continuous across steps in depth, with no brick or tile courses.
export function stucco(repair?: T.Vector4) {
  const parts: T.BufferGeometry[] = []
  function add(shape: T.Shape, front: number, thickness: number, paint: string) {
    const g = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 14 })
    g.translate(0, 0, front - thickness)
    const { position: p, normal: n, uv } = g.attributes
    const c = new T.Color(paint)
    const colors = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
    for (let i = 0; i < p.count; i++) {
      const u = Math.abs(n.getX(i)) > 0.6 ? p.getZ(i) : p.getX(i)
      const v = Math.abs(n.getY(i)) > 0.6 ? p.getZ(i) : p.getY(i)
      uv.setXY(i, u / 2.75, v / 2.75)
      const edge = Math.abs(n.getZ(i)) > 0.6 ? 1 : 0.78
      const bounce = 0.64 + 0.36 * T.MathUtils.smoothstep(p.getY(i), 0, 1.3)
      colors.setXYZ(i, c.r * edge * bounce, c.g * edge * bounce, c.b * edge * bounce)
    }
    g.setAttribute('color', colors)
    parts.push(g)
  }
  function rectangle(left: number, bottom: number, right: number, top: number) {
    return new T.Shape()
      .moveTo(left, bottom)
      .lineTo(right, bottom)
      .lineTo(right, top)
      .lineTo(left, top)
      .closePath()
  }
  function finish(
    scene: T.Scene,
    maps: Record<string, T.Texture>,
    name: string,
    x: number,
    z: number,
    yaw: number,
  ) {
    const geometry = mergeGeometries(parts)
    geometry.rotateY(yaw).translate(x, 0, z)
    for (const part of parts) part.dispose()
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      envMapIntensity: 0.35,
      normalMap: maps.trimNormal,
      normalScale: new T.Vector2(0.16, 0.16),
    })
    material.customProgramCacheKey = () => (repair ? 'painted-render-worn' : 'painted-render')
    material.onBeforeCompile = (shader) => {
      shader.uniforms.limewash = { value: maps.render }
      if (repair) shader.uniforms.repair = { value: repair }
      shader.fragmentShader =
        'uniform sampler2D limewash;\n' +
        (repair ? '#define REPAINTED\nuniform vec4 repair;\n' : '') +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec2 weather=texture2D(limewash,vNormalMapUv*vec2(.63,.23)).rg;
        float fine=texture2D(limewash,vNormalMapUv*1.8).g;
        vec2 metres=vNormalMapUv*2.75;
        float streaks=texture2D(limewash,vNormalMapUv*vec2(2.44,.33)).r;
        float chalk=.87+.35*weather.r+.15*streaks+.11*fine;
        diffuseColor.rgb*=chalk;
        #ifdef REPAINTED
          // A fresh patch above the expansion joints and small, broken
          // edges where the red coat lifts off the older mineral base.
          vec2 panel=metres-repair.xy;
          float lip=panel.y+.95*(weather.r-.2)+.32*(fine-.24)+.66*(streaks-.22);
          float rightEdge=repair.z-panel.x+.33*(weather.g-.25);
          float newCoat=step(0.,panel.x)*smoothstep(0.,.054,rightEdge)*
            smoothstep(0.,.047,lip)*step(panel.y,repair.w);
          float faded=smoothstep(.25,.36,weather.r+.16*streaks);
          float chips=smoothstep(.346,.401,fine+.12*streaks)*faded;
          float soften=1.-smoothstep(.05,.19,length(fwidth(metres)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.67,.52),.112*newCoat+.38*chips*soften);
        #endif
        `,
        )
    }
    const mesh = new T.Mesh(geometry, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  return { add, rectangle, finish }
}
