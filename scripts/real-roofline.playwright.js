// Playwright CLI run-code against the local /game page.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { Paths, places } = await import('/src/binhai3d/routes.ts')
    const { viewpoint } = await import('/src/real3d/viewpoints.ts')
    const photo = await (await import('/src/real3d/index.ts')).loadScene(false)
    const model = new Model(true, photo.windows)
    try {
      buildAxis(model)
      const paths = new Paths(model, ground(model))
      for (const s of [-1, 1]) {
        for (let x = 37; x <= 43; x++) {
          if (!paths.free(s * x, -4) || paths.free(s * x, 4)) throw Error('Wing return ' + s * x)
        }
        if (paths.free(s * 33, -4)) throw Error('Tower wall')
      }
      const dishes = model.scene.getObjectByName('main-roof-reflectors')
      if (!dishes?.isInstancedMesh || dishes.count !== 5 || !dishes.material.isMeshStandardMaterial)
        throw Error('Reflectors')
      const p = new T.Vector3(),
        matrix = new T.Matrix4(),
        vertices = dishes.geometry.getAttribute('position')
      let samples = 0
      for (let i = 0; i < dishes.count; i++) {
        dishes.getMatrixAt(i, matrix)
        const bounds = new T.Box3()
        for (let j = 0; j < vertices.count; j++) {
          p.fromBufferAttribute(vertices, j).applyMatrix4(matrix)
          if (Math.abs(p.x) < 22.75 && p.z < 1.55) throw Error('Room penetration ' + i)
          if (p.y < 38.2 || p.z > 7.72 || Math.abs(p.x) > 33.51) throw Error('Deck boundary ' + i)
          bounds.expandByPoint(p)
          samples++
        }
        if (bounds.max.z - bounds.min.z < 0.5) throw Error('Flat dish')
      }
      const target = places.find((v) => v.name === '主楼')
      const project = (key, points) => {
        const v = viewpoint(false, target, key)
        const cam = new T.PerspectiveCamera(v.fov ?? 44, 16 / 9, 0.18, 3800)
        const t = (v.tilt * Math.PI) / 180,
          a = (v.angle * Math.PI) / 180,
          r = v.distance * Math.cos(t)
        cam.position.set(
          v.at[0] + Math.sin(a) * r,
          v.elevation + v.distance * Math.sin(t),
          v.at[1] + Math.cos(a) * r,
        )
        cam.rotation.set(-t, a, 0, 'YXZ')
        cam.updateMatrixWorld()
        let sum = 0
        for (const [x, y, z, u, w] of points) {
          p.set(x, y, z).project(cam)
          sum += ((1 + p.x) * 640 - u) ** 2 + ((1 - p.y) * 360 - w) ** 2
        }
        return Math.sqrt(sum / (points.length * 2))
      }
      const front = project('aerial', [
        [-29, 24.45, -78, 515, 50],
        [29, 24.45, -78, 822, 55],
        [-35.45, 37.97, 9.46, 399, 200],
        [35.45, 37.97, 9.46, 1014, 204],
        [-44.45, 23.37, 29.46, 293, 390],
        [44.45, 23.37, 29.46, 1125, 393],
        [-34, 26.96, 29.29, 390, 355],
        [34, 26.96, 29.29, 1031, 359],
        [-44, 0, 29, 339, 547],
        [44, 0, 29, 1051, 548],
      ])
      const oblique = project('A30', [
        [-35.46, 37.85, 9.46, 417, 342],
        [35.46, 37.85, 9.46, 1109, 246],
        [-44.46, 23.25, 29.46, 396, 613],
        [-23.55, 23.25, 29.46, 640, 567],
        [-34, 26.9, 29.3, 515, 514],
        [0, 44.55, 10.96, 803, 218],
      ])
      if (front > 10 || oblique > 18) throw Error('Flight projection ' + [front, oblique])
      if (viewpoint(true, target, 'aerial') !== target || target.fov !== undefined)
        throw Error('Leaked focal length')
      return { samples, front, oblique }
    } finally {
      model.dispose()
      photo.dispose()
    }
  })
