// Run against the Vite development server. Inspect actual instance streams
// without wind or lighting, so an orderly row cannot hide in moving grass.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { grassField } = await import('/src/vegetation/field.ts')
    const { createWind } = await import('/src/vegetation/wind.ts')
    const view = new T.PerspectiveCamera(55, 1, 0.05, 100)
    view.up.set(0, 0, -1)
    const wind = createWind()
    const results = []
    for (const campus of [true, false])
      for (const compact of [false, true]) {
        const world = new T.Scene()
        const field = grassField(world, wind, { campus, compact, height: () => 0.34, ground: () => 0 })
        function roots(y) {
          view.position.set(0, y, 0)
          view.lookAt(0, 0, 0)
          view.updateMatrixWorld()
          field.update(view)
          const spots = new Set()
          for (const mesh of world.children) {
            if (!mesh.visible) continue
            const g = mesh.geometry
            const root = g.getAttribute('root')
            for (let i = 0; i < g.instanceCount; i++) {
              const x = root.getX(i),
                z = root.getZ(i)
              if (Math.abs(x) < 1.8 && Math.abs(z) < 1.8) spots.add(x + ',' + z)
            }
          }
          return spots
        }
        const far = roots(24),
          near = roots(5)
        if (far.size < 250 || near.size < far.size * 2 || ![...far].every((p) => near.has(p)))
          throw Error('Existing roots changed when approaching a cell')
        field.invalidate()
        const repeated = roots(5)
        if (repeated.size !== near.size || ![...near].every((p) => repeated.has(p)))
          throw Error('Grass moved after rebuilding the field')
        // Parallel rows produce a strong Fourier peak normal to the rows.
        // Test the sparsest layer in four neighbouring cells, on both sides of zero.
        const cells = [[], [], [], []]
        for (const p of far) {
          const [x, z] = p.split(',').map(Number)
          cells[+(x < 0) + 2 * (z < 0)].push([x, z])
        }
        let peak = 0
        for (const points of cells) {
          for (let k = -20; k <= 20; k++)
            for (let l = 0; l <= 20; l++) {
              if (k === 0 && l === 0) continue
              let c = 0,
                s = 0
              for (const [x, z] of points) {
                const theta = (2 * Math.PI * (k * x + l * z)) / 1.8
                c += Math.cos(theta)
                s += Math.sin(theta)
              }
              peak = Math.max(peak, (c * c + s * s) / points.length)
            }
        }
        if (peak > 25) throw Error('Grass appears in rows (peak ' + peak.toFixed(1) + ')')
        results.push({ campus, compact, far: far.size, near: near.size, peak: +peak.toFixed(1) })
        field.dispose()
      }
    wind.dispose()
    return results
  })
