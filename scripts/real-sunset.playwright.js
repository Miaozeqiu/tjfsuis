// GPU checks for both colour paths, optical depth and the two shadow scales.
;async (page) =>
  page.evaluate(async () => {
    const { raster, bakeHorizon, bakeSky, applySky } = await import('/src/real3d/irradiance.ts')
    const { daylightPass } = await import('/src/real3d/daylight.ts')
    // Use the same Three constructors as the material hooks under Vite.
    const engine = performance.getEntriesByType('resource').find((e) => /\/three\.js(\?|$)/.test(e.name))
    const T = await import(engine.name)
    const blocks = [{ x: -12, z: -100, w: 4, d: 16, h: 10 }]
    const direction = new T.Vector3(-100, 25, 0)
    const field = raster(blocks, [])
    const shade = bakeHorizon(field, direction),
      volume = bakeSky(blocks, [], direction, field)
    const { data, width, height } = shade.image
    const sample = (x, z) => data[Math.floor(height / 2 + 156 + z) * width + width / 2 + x] * 0.25
    if (Math.abs(sample(0, 0) - 7.25) > 0.26 || sample(34, 0) || sample(-16, 0) || sample(0, -12))
      throw Error('Sun intercept')
    const r = new T.WebGLRenderer()
    document.body.append(r.domElement)
    const gl = r.getContext(),
      errors = []
    r.debug.onShaderError = (g, p, v, f) =>
      errors.push(g.getProgramInfoLog(p), g.getShaderInfoLog(v), g.getShaderInfoLog(f))
    const scene = new T.Scene(),
      fog = new T.FogExp2(0xffffff, 0.009)
    scene.fog = fog
    const cam = new T.PerspectiveCamera(44, 2, 0.18, 3800)
    const { facadeRange } = await import('/src/real3d/openings.ts')
    const reach = facadeRange(cam, 720)
    if (reach < 260 || reach > 270 || facadeRange(cam, 240) !== 126 || facadeRange(cam, 1440) !== 310)
      throw Error('Screen detail range')
    const sun = new T.DirectionalLight(0xffffff, 5)
    sun.target.position.z = -100
    sun.position.copy(direction).add(sun.target.position)
    scene.add(sun, sun.target)
    const plate = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.MeshBasicMaterial({ color: 0x303030 }))
    scene.add(plate)
    const pixel = () => {
      const a = new Uint8Array(4)
      gl.readPixels(
        gl.drawingBufferWidth >> 1,
        gl.drawingBufferHeight >> 1,
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        a,
      )
      if (errors.length || gl.getError()) throw Error('GPU ' + errors.join(' '))
      return [...a].slice(0, 3)
    }
    const results = []
    for (const w of [730, 369]) {
      r.setSize(w, 175)
      const pass = daylightPass(true)
      const take = (z, h = 2, angle = 0) => {
        cam.position.set(0, h, 0)
        cam.rotation.y = angle
        plate.position.copy(cam.position).addScaledVector(cam.getWorldDirection(new T.Vector3()), z)
        plate.quaternion.copy(cam.quaternion)
        pass.draw(r, scene, cam, sun)
        if (fog.density !== 0.009 || scene.fog !== fog || r.getRenderTarget() !== null)
          throw Error('Pass state')
        return pixel()
      }
      const near = take(4),
        mid = take(220),
        far = take(950),
        high = take(950, 320),
        west = take(950, 2, Math.PI / 2)
      if (
        mid[0] - near[0] > 19 ||
        far[0] < mid[0] + 25 ||
        far[0] < high[0] + 24 ||
        west[0] < far[0] + 15 ||
        west[0] - west[2] < 20
      )
        throw Error(JSON.stringify({ near, mid, far, high, west }))
      r.setSize(179, 157)
      if (Math.abs(near[0] - take(4)[0]) > 2) throw Error('Resize')
      pass.dispose()
      results.push({ w, near, mid, far, high, west })
    }
    plate.material.dispose()
    plate.material = new T.MeshLambertMaterial()
    applySky(plate.material, volume, true, shade)
    plate.receiveShadow = true
    plate.position.set(0, 0, 0)
    plate.rotation.set(-Math.PI / 2, 0, 0)
    scene.fog = null
    r.shadowMap.enabled = true
    sun.castShadow = true
    sun.shadow.camera.near = 0.2
    sun.shadow.camera.far = 220
    sun.shadow.camera.updateProjectionMatrix()
    const ground = (x, z) => {
      cam.position.set(x, 10, z - 100)
      cam.rotation.set(-Math.PI / 2, 0, 0)
      r.render(scene, cam)
      return pixel()[0]
    }
    const near = ground(0, 0),
      far = ground(0, 7),
      clear = ground(0, 28)
    if (!(near > 100 && clear > 100 && far < clear * 0.55)) throw Error('Outer shadow ' + [near, far, clear])
    // Only the outer field has a caster here. Follow a receiver through
    // the light camera edge and check for a continuous, monotone blend.
    const fade = Array.from({ length: 11 }, (_, i) => ground(0, 4 + i / 10))
    if (
      fade[0] < near - 4 ||
      Math.abs(fade[10] - far) > 5 ||
      fade.some((v, i) => i && (v - fade[i - 1] > 3 || fade[i - 1] - v > 42))
    )
      throw Error('Shadow blend ' + fade.join(','))
    plate.geometry.dispose()
    plate.material.dispose()
    sun.shadow.dispose()
    shade.dispose()
    volume.dispose()
    r.domElement.remove()
    r.dispose()
    return { results, near, far, clear, fade }
  })
