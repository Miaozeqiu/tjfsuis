// Compare a porous caster and an opaque one on a single continuous surface.
// Render the same cached map twice. Only foliage may transmit light or sway.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { applySky } = await import('/src/real3d/irradiance.ts')
    const { markLeafDepth, shadowWind } = await import('/src/real3d/treeShade.ts')
    const { readGroveLight } = await import('/src/real3d/groveLight.ts')
    const { primeLighting } = await import('/src/real3d/primeLighting.ts')
    const field = await readGroveLight(new AbortController().signal)
    if (!field || field.image.depth !== 12 || field.colorSpace !== T.NoColorSpace)
      throw Error('Missing grove field')
    const { width, height, data } = field.image
    const at = (x, z, i) => {
      const k = ((i * height + Math.floor((z + 768) / 4)) * width + Math.floor((x + 280) / 2.5)) * 4
      return Array.from(data.subarray(k, k + 4))
    }
    const sky = at(0, 52, 0),
      earth = at(0, 52, 6),
      shade = at(-77, 15, 1),
      top = at(-77, 15, 5)
    if (!(sky[2] > earth[2] && top[2] > shade[2] && shade[1] > 0))
      throw Error(JSON.stringify({ sky, earth, shade, top }))

    const r = new T.WebGLRenderer(),
      scene = new T.Scene()
    const size = 256,
      target = new T.WebGLRenderTarget(size, size)
    const camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 50)
    camera.position.set(0, 12, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    const sun = new T.DirectionalLight(0xffffff, Math.PI * 0.52)
    sun.position.set(0.05, 100, 0)
    sun.castShadow = true
    sun.shadow.mapSize.set(size, size)
    Object.assign(sun.shadow.camera, { near: 1, far: 190, left: -4, right: 4, top: 4, bottom: -4 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -0.000035
    const material = new T.MeshStandardMaterial({ roughness: 1 })
    const floor = new T.Mesh(new T.PlaneGeometry(9, 9), material)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    const wind = shadowWind(new T.Vector3(322, 269, 320))
    const horizon = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)
    horizon.needsUpdate = true
    const volume = new T.Data3DTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, 1)
    volume.needsUpdate = true
    applySky(material, volume, true, horizon, { value: new T.Vector2(size / 8, 189) }, undefined, false, {
      wind: wind.uniform,
    })
    const geo = new T.BoxGeometry(2.7, 0.025, 2.7)
    const mask = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    const leaf = new T.Mesh(geo, mask),
      wall = new T.Mesh(geo, mask)
    leaf.position.set(-2, 7, 0)
    wall.position.set(2, 7, 0)
    leaf.castShadow = wall.castShadow = true
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
    depth.onBeforeCompile = (s) => {
      s.fragmentShader = markLeafDepth(s.fragmentShader)
    }
    leaf.customDepthMaterial = depth
    scene.add(sun, sun.target, floor, leaf, wall)
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFSoftShadowMap
    r.shadowMap.autoUpdate = false
    r.setRenderTarget(target)
    const capture = (time, refresh) => {
      wind.update(time, refresh)
      r.shadowMap.needsUpdate = refresh
      r.render(scene, camera)
      const samples = new Uint8Array(size * size * 4)
      r.readRenderTargetPixels(target, 0, 0, size, size, samples)
      return samples
    }
    try {
      const initial = capture(0, true),
        shifted = capture(1.35, false),
        reset = capture(1.35, true)
      const centre = (x) => initial[(size * 128 + x) * 4]
      const leafLight = centre(64),
        wallLight = centre(192),
        open = centre(128)
      let moving = 0,
        rigid = 0,
        drift = 0
      for (let i = 0; i < initial.length; i += 4) {
        if (Math.abs(initial[i] - shifted[i]) > 1) {
          if ((i / 4) % size < size / 2) moving++
          else rigid++
        }
        if (initial[i] !== reset[i]) drift++
      }
      const result = { sky, earth, shade, top, leafLight, wallLight, open, moving, rigid, drift }
      if (
        !(
          open > 140 &&
          leafLight > wallLight + 3 &&
          open > leafLight + 100 &&
          moving > 12 &&
          !rigid &&
          !drift
        )
      )
        throw Error('Grove shadows ' + JSON.stringify(result))
      // A hidden close-up and two common shadow variants enter the view
      // together. They must use the links submitted with the correct fog
      // and colour space at startup, including the depth-only pass.
      floor.visible = leaf.visible = wall.visible = false
      const fog = new T.FogExp2('#d9e4fa', 0.01)
      scene.fog = fog
      const tip = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ side: T.DoubleSide }), 1)
      tip.setColorAt(0, new T.Color())
      const roof = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ side: T.DoubleSide }), 1)
      roof.setColorAt(0, new T.Color())
      const brick = new T.Mesh(geo, new T.MeshStandardMaterial({ side: T.DoubleSide, map: horizon }))
      roof.castShadow = brick.castShadow = true
      tip.visible = roof.visible = brick.visible = false
      scene.add(tip, roof, brick)
      r.compile(roof, camera, scene)
      r.compile(brick, camera, scene)
      const count = () => r.info.programs.length
      const before = count()
      const albedo = new T.DataTexture(new Uint8Array([140, 85, 27, 255]), 1, 1)
      albedo.needsUpdate = true
      const initialTextures = r.info.memory.textures
      const release = primeLighting(r, scene, camera, undefined, [albedo])
      try {
        if (r.info.memory.textures !== initialTextures + 1) throw Error('Missing texture warmup')
        const ready = count()
        if (ready === before || scene.fog !== fog || r.getRenderTarget() !== target || tip.visible)
          throw Error('Light program preparation changed the scene or linked no variants')
        tip.visible = roof.visible = brick.visible = true
        capture(0, true)
        if (count() !== ready) throw Error('Late surface or shadow program')
        return { ...result, prepared: ready - before }
      } finally {
        release()
        albedo.dispose()
        for (const mesh of [tip, roof, brick]) {
          mesh.material.dispose()
          mesh.dispose?.()
        }
      }
    } finally {
      for (const part of [
        depth,
        mask,
        geo,
        material,
        floor.geometry,
        volume,
        horizon,
        field,
        sun.shadow,
        target,
        r,
      ])
        part.dispose()
    }
  })
