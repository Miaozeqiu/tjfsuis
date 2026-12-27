// Run against Vite. Exercise the same batches as the tour, including the
// material patches, then inspect two colours of the same flower in isolation.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { atmosphere } = await import('/src/binhai3d/scenery.ts')
    const { closeView } = await import('/src/binhai3d/closeView.ts')
    const { floweringTrees } = await import('/src/campus/binFlowers.ts')
    const { lotusBed } = await import('/src/campus/lotus.ts')

    function checkShape(g, name) {
      const { position, normal, color, pigment } = g.attributes
      if (!g.index || g.index.count % 3 || !position.count) throw Error('Missing faces on ' + name)
      for (const attr of [position, normal, color, pigment]) {
        if (attr.count !== position.count || !attr.array.every(Number.isFinite))
          throw Error('Invalid vertex data on ' + name)
      }
      const a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3()
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(a.fromBufferAttribute(normal, i).length() - 1) > 0.001)
          throw Error('Invalid normal on ' + name + ' at ' + i)
      }
      for (let i = 0; i < g.index.count; i += 3) {
        a.fromBufferAttribute(position, g.index.getX(i))
        b.fromBufferAttribute(position, g.index.getX(i + 1))
        c.fromBufferAttribute(position, g.index.getX(i + 2))
        if (!(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-20))
          throw Error('Degenerate triangle on ' + name + ' at ' + i / 3)
      }
    }

    function checkPigment(source) {
      const mesh = new T.InstancedMesh(source.geometry, source.material, 2)
      const scene = new T.Scene()
      const renderer = new T.WebGLRenderer()
      try {
        renderer.setSize(256, 128, false)
        const camera = new T.OrthographicCamera(-2.2, 2.2, 1.1, -1.1, 0.1, 6)
        camera.position.y = 3
        camera.up.set(0, 0, -1)
        camera.lookAt(0, 0, 0)
        mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(-1.1, 0, 0))
        mesh.setMatrixAt(1, new T.Matrix4().makeTranslation(1.1, 0, 0))
        mesh.setColorAt(0, new T.Color('#ff3052'))
        mesh.setColorAt(1, new T.Color('#fff6dc'))
        scene.add(mesh, new T.AmbientLight(0xffffff, Math.PI))
        renderer.render(scene, camera)
        const gl = renderer.getContext()
        const pixels = new Uint8Array(256 * 128 * 4)
        gl.readPixels(0, 0, 256, 128, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        if (gl.getError()) throw Error('Flower draw failed')
        let petals = 0
        for (let y = 0; y < 128; y++)
          for (let x = 0; x < 128; x++) {
            const i = (y * 256 + x) * 4
            const j = i + 128 * 4
            if (Math.hypot(x - 64, y - 64) < 9) {
              if (
                pixels[i] < 200 ||
                pixels[i + 1] < 145 ||
                pixels[i + 2] > 170 ||
                Math.abs(pixels[i + 1] - pixels[j + 1]) > 2
              )
                throw Error('Petal tint reached pollen')
            } else if (pixels[j + 1] - pixels[i + 1] > 95) petals++
          }
        if (petals < 2500) throw Error('Missing petal colour variation')
      } finally {
        mesh.dispose()
        renderer.dispose()
      }
    }

    function checkCulling(scene) {
      const detail = closeView(scene)
      const camera = new T.PerspectiveCamera(38, 16 / 9, 0.1, 30)
      camera.position.set(8.65, 1.59, 69.38)
      camera.lookAt(7.44, 1.03, 67)
      const beds = scene.children.filter((o) => o.name === 'grove-bloom-flowers')
      const originals = beds.map((m) => [m.count, m.instanceMatrix.array, m.instanceColor.array])
      const count = () => beds.reduce((n, m) => n + (m.visible ? m.count : 0), 0)
      const total = count()
      try {
        detail.cull(camera, undefined, 'flowers')
        if (!count() || count() >= total) throw Error('Window and planter culling')
      } finally {
        detail.restore()
      }
      beds.forEach((m, i) => {
        const [size, matrices, colours] = originals[i]
        if (
          !m.visible ||
          m.count !== size ||
          m.instanceMatrix.array !== matrices ||
          m.instanceColor.array !== colours
        )
          throw Error('Incomplete flower batch after camera change')
      })
    }

    function survey(summer) {
      const model = new Model(summer, undefined, true)
      try {
        buildAxis(model)
        buildings(model)
        garden(model, ground(model))
        model.finish()
        const { scene } = model
        atmosphere(scene, summer)
        const shapes = new Set()
        const counts = {}
        const orchard = []
        const matrix = new T.Matrix4()
        let triangles = 0
        for (const mesh of scene.children) {
          const { geometry, name } = mesh
          if (!geometry?.hasAttribute('pigment')) continue
          if (!mesh.isInstancedMesh || !mesh.instanceColor || !mesh.userData.grove || !mesh.userData.flower)
            throw Error('Unbatched flower on ' + name)
          if (!shapes.has(geometry)) checkShape(geometry, name)
          shapes.add(geometry)
          counts[name] = (counts[name] ?? 0) + mesh.count
          triangles += (mesh.count * geometry.index.count) / 3
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix)
            if (!(matrix.determinant() > 0)) throw Error('Invalid placement of ' + name)
            if (/^grove-(round|wide)-flowers$/.test(name)) {
              orchard.push([matrix.elements[12], matrix.elements[14]].join())
            }
          }
        }
        const expected = summer ? floweringTrees.map(([x, z]) => [x, z].join()) : []
        if (orchard.sort().join('|') !== expected.sort().join('|')) throw Error('Flowering tree locations')
        const lotus = scene.getObjectByName('lotus-flowers')
        if (lotus.count !== (summer ? lotusBed().filter((p) => p.bloom).length : 0))
          throw Error('Lotus season')
        const seeds = scene.getObjectByName('teaching-sunflowers')
        if (
          !seeds.count ||
          seeds.count !== counts['grove-stalk-flowers'] ||
          seeds.geometry.attributes.pigment.array.some((x) => x > 0) !== summer
        )
          throw Error('Sunflower season')
        if (!!counts['grove-rose-flowers'] !== summer) throw Error('Rose season')
        for (const kind of ['bloom', 'foliage', 'daisies', 'tulip']) {
          if (!counts['grove-' + kind + '-flowers']) throw Error('Missing ' + kind)
        }
        // Check the entire campus, before camera culling or shadow passes.
        if (shapes.size > 12 || triangles > 1800000) throw Error('Flower geometry budget')
        if (summer) {
          checkCulling(scene)
          checkPigment(scene.getObjectByName('grove-bloom-flowers'))
        }
        return { shapes: shapes.size, trees: orchard.length, triangles, counts }
      } finally {
        model.dispose()
      }
    }
    return { summer: survey(true), autumn: survey(false) }
  })
