// Read the production sun term on a level receiver. Compare the same
// square of ground while the eye turns, zooms and moves the light volume.
;async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { applySky } = await import('/src/real3d/irradiance.ts')
    const { canopyTexture, readCanopy } = await import('/src/real3d/canopyAtlas.ts')
    const { shadowWind } = await import('/src/real3d/treeShade.ts')
    const { sunBounds } = await import('/src/real3d/sunBounds.ts')
    const photo = await loadScene(false)
    // Every existing path/kerb test must come from the cross-engine
    // survey. Unseen points in a future layout can still be measured.
    const plan = photo.windows.plantingPlan
    photo.windows.plantingPlan = () => {
      const sample = plan()
      const missed = () => { throw Error('Unexpected Canvas planting test') }
      if (sample('grass', 0.3125, -0.03125, () => 'new') !== 'new') throw Error('Missing survey fallback')
      return (layer, x, z) => sample(layer, x, z, missed)
    }
    const canvas = document.body.appendChild(document.createElement('canvas'))
    canvas.style.cssText = 'width:640px;height:360px'
    const render = photo.render, apply = photo.apply
    let renderer, world, eye, lighting
    photo.render = (r, scene, camera) => { renderer = r; world = scene; eye = camera }
    photo.apply = function (...args) { return lighting = apply.apply(this, args) }
    const game = start(canvas, document.createElement('canvas'), { paused: true, pins: [] }, true, undefined, photo, {
      place: photo.places.find(p => p.name === '阅新广场'), mode: 'walk', preset: null,
    })
    const sun = world.children.find(o => o.isDirectionalLight)
    const gl = renderer.getContext(), raw = renderer.render, submit = renderer.renderBufferDirect
    const errors = []
    renderer.debug.onShaderError = (gl, program, vs, fs) => errors.push(gl.getShaderInfoLog(vs) + gl.getShaderInfoLog(fs))
    const size = 384, target = new T.WebGLRenderTarget(size, size)
    const plate = new T.Scene(), material = new T.MeshStandardMaterial()
    const plane = new T.Mesh(new T.PlaneGeometry(33, 33), material)
    plane.receiveShadow = true
    plane.rotation.x = -Math.PI / 2
    plate.add(plane)
    plate.children.push(sun, sun.target)
    const lens = new T.OrthographicCamera(-16, 16, 16, -16, .1, 200)
    lens.up.set(0, 0, -1)
    const shader = { ...T.ShaderLib.standard, uniforms: T.UniformsUtils.clone(T.ShaderLib.standard.uniforms) }
    world.getObjectByName('campus-terrain').material.onBeforeCompile(shader, renderer)
    const outer = shader.uniforms.outerShade.value, bounds = sunBounds(outer)
    const normal = !photo.budget, rate = normal ? 4 : 2
    const other = canopyTexture(lighting.horizon, lighting.forest, photo.sunOffset)
    try {
      const page = await readCanopy(new AbortController().signal, normal)
      if (!page || page.density === rate || other.install({ ...page, key: page.key ^ 1 }) ||
        other.map.format !== T.RedFormat || !other.install(page) || other.install(page))
        throw Error('Canopy fallback / late install')
      world.updateMatrixWorld(true)
      if (!normal) await render.call(photo, renderer, world, eye)
      const dim = sun.shadow.mapSize.x / (sun.shadow.camera.right - sun.shadow.camera.left)
      const footprint = { value: new T.Vector2(dim, sun.shadow.camera.far - sun.shadow.camera.near) }
      const wind = shadowWind(photo.sunOffset)
      applySky(material, lighting.volume, true, outer, footprint, undefined, false, { wind: wind.uniform }, bounds)
      const shade = material.onBeforeCompile, isolate = { value: 0 }
      material.onBeforeCompile = function (shader, r) {
        shade.call(this, shader, r)
        shader.uniforms.isolate = isolate
        shader.fragmentShader = 'uniform float isolate; float result=1.;\n' + shader.fragmentShader
          .replace('return nearWeight;', 'return isolate==0.?nearWeight:step(0.,isolate);')
          .replace('return nearSun;', 'return result=nearSun;')
          .replace('return mix(farSun,nearSun,nearWeight);', 'return result=mix(farSun,nearSun,nearWeight);')
          .replace('#include <colorspace_fragment>', 'gl_FragColor=vec4(vec3(result),1.);')
      }
      // Keep the library grove, omit the opaque buildings from the test.
      world.traverse(o => {
        if (o.isMesh && !/^(bark-|foliage-|library-(tree|limbs|leaves|sun)$)/.test(o.name)) o.castShadow = false
      })
      let trees, triangles, passes, library
      renderer.render = function (scene, camera) {
        if (scene === world && camera.isArrayCamera) passes++
        if (scene.isMesh || camera.isArrayCamera) return raw.call(this, scene, camera)
      }
      renderer.renderBufferDirect = function (camera, scene, geo, mat, o, group) {
        if (camera.isOrthographicCamera && o.castShadow && /^(bark-|foliage-)/.test(o.name)) {
          if (!o.name.includes('-sun-')) throw Error('View-dependent tree caster ' + o.name)
          if (o.name.startsWith('bark-')) trees += o.count
          triangles += geo.index.count * o.count / 3
        }
        if (camera.isOrthographicCamera && o.castShadow && /^library-(tree|limbs|leaves|sun)$/.test(o.name))
          library += Math.min(geo.index.count, geo.drawRange.count) * (o.isInstancedMesh ? o.count : 1) / 3
        return submit.call(this, camera, scene, geo, mat, o, group)
      }
      const { right, up } = outer.userData.canopy
      function cast(x, z, dx = 0, dz = 0, turn = false) {
        eye.position.set(x + dx, 1.8, z + dz)
        eye.rotation.set(.06, turn ? Math.PI : 0, 0, 'YXZ')
        eye.fov = turn ? 17 : 75
        eye.updateProjectionMatrix()
        eye.updateMatrixWorld()
        sun.target.position.set(x + dx, 0, z + dz)
        for (const axis of [right, up]) {
          const offset = sun.target.position.dot(axis)
          sun.target.position.addScaledVector(axis, Math.round(offset * dim) / dim - offset)
        }
        sun.position.copy(sun.target.position).add(photo.sunOffset)
        bounds.reset()
        passes = trees = triangles = library = 0
        renderer.shadowMap.needsUpdate = true
        render.call(photo, renderer, world, eye)
        render.call(photo, renderer, world, eye)
        if (passes !== 1 || !trees || triangles > 2356 * trees || renderer.shadowMap.needsUpdate)
          throw Error('Tree sun budget ' + [passes, trees, triangles])
        plane.position.set(x, 0, z)
        lens.position.set(x, 22, z)
        lens.lookAt(plane.position)
      }
      function sample(which = 0) {
        isolate.value = which
        const pixels = new Uint8Array(4 * size * size)
        renderer.setRenderTarget(target)
        raw.call(renderer, plate, lens)
        renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
        renderer.setRenderTarget(null)
        if (errors.length || gl.getError() || gl.isContextLost()) throw Error('Shadow readback ' + errors)
        return pixels
      }
      function overlap(a, b) {
        let same = 0, either = 0
        for (let k = 0; k < a.length; k += 4) {
          if (a[k] < 155 && b[k] < 155) same++
          if (a[k] < 155 || b[k] < 155) either++
        }
        if (either < .06 * size * size || either > .81 * size * size) throw Error('Empty or opaque shadow')
        return +(same / either).toFixed(4)
      }
      function equal(a, b, label) {
        if (a.some((value, k) => value !== b[k])) throw Error(label)
      }
      function refresh() {
        const query = gl.getParameter, copy = gl.copyTexSubImage2D
        const previous = renderer.getRenderTarget()
        let copies = 0, queries = 0
        gl.getParameter = function (name) {
          if (name === gl.UNPACK_ROW_LENGTH) queries++
          return query.call(this, name)
        }
        gl.copyTexSubImage2D = function (...args) {
          if (args[2] || args[3] || args[6] !== 384 || args[7] !== 384) throw Error('Bounds outside reserved area')
          copies++
          return copy.apply(this, args)
        }
        try {
          if (!bounds.update(renderer, sun) || bounds.update(renderer, sun)) throw Error('Bounds refresh')
          if (queries || copies !== 1 || renderer.getRenderTarget() !== previous)
            throw Error('Unexpected bounds transfer ' + [queries, copies])
        } finally {
          gl.getParameter = query
          gl.copyTexSubImage2D = copy
        }
      }
      const results = []
      for (const [x, z] of [[-37, 54], [-18, -162], [-114, -46], [30, 121], [35, 65], [-2, -189]]) {
        cast(x, z)
        const near = sample(1), far = sample(-1), count = triangles
        if (outer.userData.canopy.rate.value !== rate) throw Error('Missing canopy data')
        refresh()
        equal(near, sample(1), 'Changed near visibility with sun bounds')
        equal(far, sample(-1), 'Distant pages overwritten by sun bounds')
        cast(x, z, 0, 0, true)
        equal(near, sample(1), 'Moving the lens changed the tree shadow')
        cast(x, z, 36, 32)
        const recentered = overlap(near, sample(1))
        cast(x, z, 121)
        const coverage = overlap(near, sample())
        if (coverage < (normal ? .84 : .74) || recentered < (normal ? .96 : .85))
          throw Error('Shadow shape ' + [x, z, coverage, recentered])
        results.push({ x, z, count, coverage, recentered })
      }
      // Compare the two cached pairs with the full, windless caster
      // meshes, including their interaction with the main tree pass.
      const stamp = world.getObjectByName('library-sun')
      const libraryResults = []
      for (const [x, z] of [[-48, -93], [27, -93]]) {
        stamp.castShadow = false
        cast(x, z)
        const full = library, reference = sample(1)
        stamp.castShadow = true
        cast(x, z)
        const depth = sample(1), coverage = overlap(reference, depth)
        if (library !== 4 || full < 500000 || coverage < (normal ? .993 : .96) || stamp.visible)
          throw Error('Library shadow ' + [full, library, coverage])
        bounds.update(renderer, sun)
        cast(x, z, 0, 0, true)
        equal(depth, sample(1), 'Library data overwritten by shadow bounds')
        libraryResults.push({ x, z, full, cached: library, coverage })
      }
      return { rate, results, libraryResults }
    } finally {
      renderer.render = raw
      renderer.renderBufferDirect = submit
      bounds.dispose()
      other.map.dispose()
      plane.geometry.dispose()
      material.dispose()
      target.dispose()
      game.dispose()
      canvas.remove()
    }
  })
}
