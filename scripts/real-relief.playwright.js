// Geometry checks use actual intersections. A flat mesh with a normal
// texture can look dimensional at noon and still fail every section here.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { roadMargin, streetHeight } = await import('/src/binhai3d/roads.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const photo = await loadScene(false)
    const model = new Model(true, photo.windows)
    try {
      buildAxis(model)
      ground(model)
      model.finish()
      const scene = model.scene
      const sun = new T.DirectionalLight(),
        sky = new T.HemisphereLight()
      photo.apply(scene, new T.Mesh(), sun, sky, model.blocks)
      scene.updateMatrixWorld(true)
      function obj(name) {
        const o = scene.getObjectByName(name)
        if (!o?.isMesh || !o.receiveShadow) throw Error('Missing ' + name)
        return o
      }
      const tiles = obj('library-clay'),
        terrain = obj('campus-terrain'),
        kerbs = obj('cut-kerbs'),
        paving = obj('library-pavers')
      for (const o of [tiles, kerbs, paving])
        if (!o.castShadow || !o.material.normalMap || !o.material.isMeshStandardMaterial)
          throw Error('Incomplete PBR ' + o.name)
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
      function y(mesh, x, z) {
        ray.ray.origin.set(x, 40, z)
        const hit = ray.intersectObject(mesh, false)[0]
        if (!hit) throw Error('Open surface ' + [mesh.name, x, z])
        return hit.point.y
      }
      const row = 11.95 / 36,
        col = 26 / 96
      for (const side of [-1, 1])
        for (const pitch of [-1, 1]) {
          const x = side * 29 + pitch * (11.95 - 7 * row)
          const z = -78 + col * 12
          const nose = y(tiles, x - 0.002 * pitch, z) - y(tiles, x + 0.002 * pitch, z)
          const flute = y(tiles, x, z + 0.5 * col) - y(tiles, x, z + 0.001)
          if (nose < 0.036 || nose > 0.055 || flute < 0.055 || flute > 0.075)
            throw Error('Tile profile ' + [nose, flute])
        }
      const matrix = new T.Matrix4()
      for (let k = 0; k < kerbs.count; k++) {
        kerbs.getMatrixAt(k, matrix)
        const [x, , z] = matrix.elements.slice(12)
        if (Math.abs(roadMargin(x, z) - 0.144) > 0.006) throw Error('Kerb in carriageway ' + [x, z])
      }
      const profile = []
      for (const d of [0.2, 0.83, 1.65, 2.49]) {
        const z = -86 - d
        profile.push(y(terrain, -24, z) - streetHeight(-24, z))
      }
      if (profile[0] > -0.018 || profile[1] > -0.006 || profile[3] > -0.006 || Math.abs(profile[2]) > 0.012)
        throw Error('Road profile ' + profile)
      const kerb = y(kerbs, -24.5, -85.86)
      const apron = y(paving, -24 * 0.444, -85.497)
      if (kerb < 0.1 || apron < 0.07) throw Error('Kerb or bond ' + [kerb, apron])
      const renderer = new T.WebGLRenderer({ antialias: true }),
        errors = []
      const camera = new T.PerspectiveCamera(44, 1, 0.18, 260)
      renderer.setSize(180, 180)
      renderer.debug.onShaderError = (gl, program, v, f) =>
        errors.push(gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f))
      try {
        for (const o of scene.children)
          o.visible = [tiles, terrain, kerbs, paving].includes(o) || o.userData.surface === 'rolled-roof'
        scene.add(sun, sky, sun.target)
        sun.position.copy(photo.sunOffset)
        for (const [eye, focus] of [
          [
            [-36, 32, -82],
            [-29, 20, -70],
          ],
          [
            [-26, 1.35, -88],
            [-23, 0, -86],
          ],
        ]) {
          camera.position.set(...eye)
          camera.lookAt(...focus)
          renderer.render(scene, camera)
          if (errors.length || renderer.getContext().getError() !== 0)
            throw Error('Surface shader ' + errors.join(' '))
        }
      } finally {
        renderer.dispose()
      }
      return { pitches: tiles.count, kerbs: kerbs.count, blocks: paving.count, profile, kerb, apron }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
