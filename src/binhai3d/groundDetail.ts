import * as T from 'three'

type Paint = CanvasRenderingContext2D
type Stroke = (c: Paint) => void

// The mini-map, route grid and vegetation need the whole site. Keep their
// original atlas and retain just its paint operations, not the model-building
// calls or the random stream. Replaying a crop must never add a car or tree.
export class GroundPlan {
  private readonly strokes: Stroke[] = []

  record(atlas: Paint): Paint {
    const list = this.strokes
    const methods = new Map<PropertyKey, unknown>()
    return new Proxy(atlas, {
      get(target, key) {
        if (methods.has(key)) return methods.get(key)
        const method = Reflect.get(target, key)
        if (typeof method !== 'function') return method
        if (/^(create|get|is|measure)/.test(String(key))) return method.bind(target)
        const wrapped = (...args: unknown[]) => {
          list.push((c) => Reflect.apply(method, c, args))
          return Reflect.apply(method, target, args)
        }
        methods.set(key, wrapped)
        return wrapped
      },
      set(target, key, value) {
        list.push((c) => Reflect.set(c, key, value))
        return Reflect.set(target, key, value)
      },
    })
  }

  // The same sheet is sampled by the terrain and raised athletics surface.
  // Both are authored directly in metres, so paint follows slopes and shadows
  // without a second polygon sitting above the ground.
  bind(scene: T.Scene, renderer: T.WebGLRenderer) {
    const { clientWidth, clientHeight } = renderer.domElement
    const small = Math.min(clientWidth, clientHeight) < 540 || clientWidth < 720
    const limit = Math.min(renderer.capabilities.maxTextureSize, small ? 1024 : 2048)
    const near = this.sheet(16, limit)
    const mid = this.sheet(56, Math.min(limit, 1792))
    const far = this.sheet(128, Math.min(limit, 1536))
    const focus = new T.Vector2()
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return
      if (obj.name !== 'campus-terrain' && obj.name !== 'machang-ground' &&
          !['runningTrack', 'machang-track'].includes(obj.userData.surface)) return
      const mat: T.MeshLambertMaterial = obj.material
      const base = mat.onBeforeCompile, key = mat.customProgramCacheKey()
      mat.customProgramCacheKey = () => key + ':ground-detail'
      mat.onBeforeCompile = (shader, gl) => {
        base.call(mat, shader, gl)
        Object.assign(shader.uniforms, {
          nearGround: { value: near.map },
          midGround: { value: mid.map },
          farGround: { value: far.map },
          nearWindow: { value: near.window },
          midWindow: { value: mid.window },
          farWindow: { value: far.window },
          groundFocus: { value: focus },
        })
        const varying = 'varying vec2 groundPoint;\n'
        shader.vertexShader = varying + shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n groundPoint = position.xz;',
        )
        // A sheet can lag the focus by 15% of its span on either axis.
        // Finish each fade inside the remaining 35%, even on a diagonal.
        shader.fragmentShader = varying + `
          uniform sampler2D nearGround, midGround, farGround;
          uniform vec3 nearWindow, midWindow, farWindow;
          uniform vec2 groundFocus;
          float gritAt(vec2 point) {
            vec2 ij = floor(point);
            return fract(52.982*fract(dot(ij,vec2(.06711,.00584))))-.5;
          }
          vec3 groundInk(sampler2D sheet, vec3 box, vec2 dx, vec2 dy) {
            return textureGrad(sheet,(groundPoint-box.xy)*box.z+.5,dx*box.z,dy*box.z).rgb;
          }
          float coverageOnPlan(vec3 box, float radius) {
            return 1.-smoothstep(.25,.344,radius*box.z);
          }
        ` + shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float rangeOnPlan = length(groundPoint - groundFocus);
          float eyeRange = length(vViewPosition);
          vec2 groundDx = dFdx(groundPoint), groundDy = dFdy(groundPoint);
          float outer = coverageOnPlan(farWindow,rangeOnPlan)*(1.-smoothstep(87.,166.,eyeRange));
          float middle = coverageOnPlan(midWindow,rangeOnPlan)*(1.-smoothstep(46.,78.,eyeRange));
          float inner = coverageOnPlan(nearWindow,rangeOnPlan)*(1.-smoothstep(16.,29.,eyeRange));
          if (outer>0. && middle<1.)
            diffuseColor.rgb=mix(diffuseColor.rgb,groundInk(farGround,farWindow,groundDx,groundDy),outer);
          if (middle>0. && inner<1.)
            diffuseColor.rgb=mix(diffuseColor.rgb,groundInk(midGround,midWindow,groundDx,groundDy),middle);
          if (inner>0.)
            diffuseColor.rgb=mix(diffuseColor.rgb,groundInk(nearGround,nearWindow,groundDx,groundDy),inner);
          vec2 groundPixel = abs(groundDx)+abs(groundDy);
          float spot = max(groundPixel.x,groundPixel.y);
          float fine = gritAt(groundPoint*106.)*(1.-smoothstep(.006,.018,spot));
          float coarse = gritAt(groundPoint*31.)*(1.-smoothstep(.014,.052,spot));
          diffuseColor.rgb *= 1.+outer*(.072*fine+.045*coarse);
          `,
        )
      }
    })
    return {
      update(x: number, z: number, height: number) {
        focus.set(x, z)
        // The entire layer has faded at this altitude, even allowing a
        // metre for the raised track. No uploads while panning the overview.
        if (height < 167) far.move(x, z)
        if (height < 79) mid.move(x, z)
        if (height < 30) near.move(x, z)
      },
      dispose() {
        for (const { map } of [near, mid, far]) {
          map.dispose()
          map.image.width = map.image.height = 0
        }
      },
    }
  }

  private sheet(span: number, size: number) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const c = canvas.getContext('2d', { alpha: false })!
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.flipY = false
    map.anisotropy = 4
    const scale = size / span
    const window = new T.Vector3(0, 0, 1 / span)
    const step = span / 4
    let ready = false
    const move = (x: number, z: number) => {
      // Hysteresis keeps a resting character at a grid line from toggling
      // windows. The overlap stays on exactly the same world-space texels.
      if (ready && Math.max(Math.abs(window.x - x), Math.abs(window.y - z)) < span * 0.15) return
      window.set(Math.round(x / step) * step, Math.round(z / step) * step, 1 / span)
      // The city verge runs past the finite plan. Reusing a sheet there
      // must not bring any paint from the previous neighbourhood with it.
      c.fillStyle = '#96ae6f'
      c.fillRect(0, 0, size, size)
      c.save()
      c.setTransform(scale, 0, 0, scale, size / 2 - scale * window.x, size / 2 - scale * window.y)
      c.beginPath()
      for (const stroke of this.strokes) stroke(c)
      c.restore()
      map.needsUpdate = true
      ready = true
    }
    return { map, window, move }
  }
}
