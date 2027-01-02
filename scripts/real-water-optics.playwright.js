// Keep the probe and clock still. Only the opaque geometry, or a water
// event, changes between frames. This catches sampling the previous frame,
// sampling the active target, and ripples drawn on top of a solid object.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { addWater } = await import('/src/binhai3d/water.ts')
    const { waterContacts } = await import('/src/binhai3d/waterContacts.ts')
    const { detailedStones } = await import('/src/campus/boyu.ts')
    // A ray going east meets the platform or the masonry. Its opposite
    // should remain open on the platform side. Check the wrap at 0° too.
    const contact = waterContacts(2)
    const reach = (row, angle) => (contact.limits.image.data[128 * row + angle] * 3.2) / 255
    try {
      const stone = detailedStones[0]
      if (
        contact.trace(0, -156, -97, 1) ||
        contact.trace(0, -150, -117, 1) ||
        contact.trace(0, -159, -12, 1) ||
        contact.trace(0, -143.7, -40, 1) ||
        contact.trace(0, stone.x, stone.z, 1)
      )
        throw Error('Hit inside a deck, pier or step')
      if (!contact.trace(0, -163.7, -97, 1) || !contact.trace(1, -141.5, -40, 1))
        throw Error('Open water beside the platforms')
      if (
        Math.abs(reach(0, 0) - 0.7) > 0.08 ||
        Math.abs(reach(0, 127) - 0.7) > 0.08 ||
        reach(0, 64) < 3.1 ||
        Math.abs(reach(1, 0) - 1.98) > 0.08
      )
        throw Error('Water collision distances ' + [reach(0, 0), reach(0, 127), reach(0, 64), reach(1, 0)])
    } finally {
      contact.limits.dispose()
    }
    const renderer = new T.WebGLRenderer()
    const gl = renderer.getContext()
    const scene = new T.Scene()
    scene.background = new T.Color(0x303532)
    const water = addWater(scene, true)
    const surface = scene.getObjectByName('campus-water')
    const uniforms = surface.material.uniforms
    const camera = new T.PerspectiveCamera(51, 1.5, 0.18, 620)
    camera.position.set(-142, 1.81, -25)
    camera.lookAt(-142, 0.048, -31)
    const box = (w, h, d, y, z, color) => {
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color }))
      mesh.position.set(-142, y, z)
      scene.add(mesh)
      return mesh
    }
    const bed = box(62, 0.2, 44, -0.48, -34, 0x837867)
    const wall = box(9, 3.8, 0.5, 1.75, -36, 0xf10603)
    const rail = box(0.53, 2.1, 0.24, 0.79, -28, 0x32638d)
    rail.visible = false
    const target = new T.WebGLRenderTarget(360, 240, {
      depthTexture: new T.DepthTexture(360, 240, T.UnsignedIntType),
      samples: Math.min(gl.getParameter(gl.MAX_SAMPLES), 4),
    })
    const frame = () => {
      renderer.setSize(target.width, target.height)
      water.update(camera)
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      if (renderer.getRenderTarget() !== target || !uniforms.traceSteps.value) throw Error('Water capture')
      const pixels = new Uint8Array(target.width * target.height * 4)
      renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels)
      const code = gl.getError()
      if (code || gl.isContextLost()) throw Error('Water WebGL ' + code)
      return pixels
    }
    // From the bottom edge, well below the lowest possible wall pixel.
    const diff = (a, b, rows = target.height) => {
      let changed = 0
      for (let i = 0; i < target.width * rows * 4; i += 4)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6)
          changed++
      return changed
    }
    const effects = water.effects
    const hit = (x = 0) => effects.impact(camera, new T.Vector2(x, 0), 0.95)
    try {
      const base = frame()
      wall.material.color.set(0x0705fa)
      const blue = frame()
      const reflection = diff(base, blue, 125)
      bed.material.color.set(0x1b8d3f)
      const green = frame()
      const refraction = diff(blue, green, 80)
      if (reflection < 130 || refraction < 3000) throw Error(JSON.stringify({ reflection, refraction }))
      // Flatten only the irradiance channel. The surface normal and phase
      // must stay identical. A deep floor should not receive the pattern.
      const field = uniforms.windField.value
      const data = field.image.data
      const saved = data.slice()
      const height = bed.position.y
      for (let i = 3; i < data.length; i += 4) data[i] = 56
      field.needsUpdate = true
      const caustics = diff(green, frame(), 80)
      bed.position.y = -3.45
      const deep = frame()
      data.set(saved)
      field.needsUpdate = true
      const deepCaustics = diff(deep, frame(), 80)
      bed.position.y = height
      if (caustics < 800 || deepCaustics || diff(green, frame()))
        throw Error(JSON.stringify({ caustics, deepCaustics }))
      if (effects.impact(camera, new T.Vector2(0, 0.96)) || !hit()) throw Error('Miss or water hit')
      effects.advance(0.15)
      const splash = diff(green, frame())
      if (splash < 100 || !effects.active || !uniforms.disturbed.value) throw Error('Splash ' + splash)
      if (!hit(-0.14) || !hit(0.16)) throw Error('Multiple impacts')
      effects.advance(0.41)
      const ripples = diff(green, frame())
      effects.advance(2.3)
      const settled = diff(green, frame())
      if (ripples < 200 || settled || effects.active || uniforms.disturbed.value)
        throw Error(JSON.stringify({ ripples, settled }))
      rail.visible = true
      const blocked = frame()
      if (!hit()) throw Error('Expected water behind rail')
      effects.advance(0.24)
      const throughRail = diff(blocked, frame())
      rail.visible = false
      effects.advance(0.23)
      const ghost = diff(green, frame())
      if (throughRail || ghost) throw Error(JSON.stringify({ throughRail, ghost }))
      effects.advance(3)
      renderer.setRenderTarget(null)
      target.setSize(270, 180)
      const small = frame()
      bed.material.color.set(0xf99954)
      if (diff(small, frame(), 52) < 600) throw Error('Stale opaque buffer after resize')
      // Poison the undrawn band with two different colours. Neither may
      // enter the newly drawn region via a refracted or reflected ray.
      const cropped = colour => {
        target.scissorTest = false
        bed.material.color.set(colour)
        frame()
        target.scissorTest = true
        target.scissor.set(26, 17, 218, 146)
        bed.material.color.set(0x918e69)
        return frame()
      }
      const red = cropped(0xff0000), cyan = cropped(0x00ffff)
      let changed = 0
      for (let y = 17; y < 163; y++)
        for (let x = 26; x < 244; x++) {
          const i = 4 * (y * target.width + x)
          if (Math.abs(red[i] - cyan[i]) + Math.abs(red[i+1] - cyan[i+1]) + Math.abs(red[i+2] - cyan[i+2]) > 6)
            changed++
        }
      if (changed || diff(red, cyan, 17) < 1000) throw Error('Stale pixels in cropped water ' + changed)
      target.scissorTest = false
      frame()
      if (!uniforms.waterRegion.value.equals(new T.Vector4(0, 0, 1, 1))) throw Error('Leaked water region')
      return { reflection, refraction, caustics, deepCaustics, splash, ripples, settled, throughRail, ghost }
    } finally {
      renderer.setRenderTarget(null)
      water.dispose()
      target.dispose()
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
      })
      renderer.dispose()
    }
  })
