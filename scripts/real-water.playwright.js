// Exercise both water modes against the local Vite server.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { addWater } = await import('/src/binhai3d/water.ts')
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(44, 16 / 9, 0.18, 3800)
    const result = {}
    for (const real of [true, false]) {
      const water = addWater(scene, real)
      const mesh = scene.getObjectByName('campus-water')
      const reflect = (x, y, z, tx, tz) => {
        camera.position.set(x, y, z)
        camera.lookAt(tx, 0, tz)
        water.update(camera)
        return mesh.visible ? mesh.material.uniforms.clarity.value : 0
      }
      const shore = reflect(-142, 2, -118, -156, -97)
      const aerial = reflect(-224, 144, -263, -124, -83)
      const reservoir = reflect(-710, 155, -260, -710, -200)
      const overview = reflect(-122, 380, -80, -122, -81)
      if (shore !== 1 || reservoir || overview || aerial !== Number(real))
        throw Error(JSON.stringify({ real, shore, aerial, reservoir, overview }))
      result[real ? 'real' : 'classic'] = { shore, aerial, reservoir, overview }
      // P02. The unusable corner of the lake's bounding box is close
      // to this view. The actual visible shore is beyond mirror range.
      camera.position.set(-0.40986, 3.43034, 91.55028)
      camera.rotation.set(0.124651, -0.002251, 0, 'YXZ')
      camera.fov = 42.708
      camera.updateProjectionMatrix()
      water.update(camera)
      if (mesh.material.uniforms.clarity.value !== 0) throw Error('Off-screen shore triggered a mirror')
      camera.fov = 44
      camera.updateProjectionMatrix()

      const renderer = new T.WebGLRenderer()
      try {
        renderer.setSize(320, 180)
        let reflections = 0
        const render = renderer.render
        renderer.render = function (s, c) {
          if (c === mesh.camera) reflections++
          return render.call(this, s, c)
        }
        const draw = (count, pending, lightChanged = false) => {
          water.update(camera, lightChanged)
          renderer.render(scene, camera)
          if (reflections !== count || water.pending !== pending)
            throw Error('Lake redraw ' + JSON.stringify({ reflections, count, pending: water.pending }))
        }
        if (real) reflect(-224, 144, -263, -124, -83)
        else reflect(-180.1, 2.42, 33.88, -178, 7)
        draw(1, false)
        const matrix = mesh.material.uniforms.textureMatrix.value
        const old = matrix.clone()
        camera.position.x += real ? 0.045 : 0.006
        camera.fov += 0.001
        camera.updateProjectionMatrix()
        draw(1, true)
        camera.rotation.y += 0.0002
        draw(1, true)
        if (!matrix.equals(old)) throw Error('Projection drift on a reused reflection')
        draw(2, false)
        if (matrix.equals(old)) throw Error('Stationary frame not resolved')
        draw(2, false)
        camera.rotation.y -= 0.08
        draw(3, false)
        reflect(-142, 2, -118, -156, -97)
        draw(4, false)
        camera.position.x += 0.045
        draw(5, false)
        draw(6, false, true)
        draw(6, false)
        const gl = renderer.getContext()
        if (gl.getError() || gl.isContextLost()) throw Error('Lake reflection WebGL error')
      } finally {
        renderer.dispose()
      }
      water.dispose()
      scene.remove(mesh)
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    return result
  })
