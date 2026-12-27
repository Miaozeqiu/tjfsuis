// Vite only. Exercise the same glass, masonry, camera and resolve as the
// promenade. Moving less than 1/50 pixel should not repaint a window.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { campusNear } = await import('/src/binhai3d/chase.ts')
    const { miniature } = await import('/src/binhai3d/portrait.ts')
    const model = new Model(true, undefined, true)
    model.wall(-8, -260, 0, 96, 33, 0.11, 'residence', '#bd6f50', 18, 7)
    model.finish()
    const scene = model.scene
    scene.background = new T.Color('#bcdafa')
    const sun = new T.DirectionalLight('#fff7ea', 3.6)
    sun.position.set(2, 1, 3)
    scene.add(sun, new T.HemisphereLight('#bedaff', '#ffebdb', 1.7))
    const renderer = new T.WebGLRenderer()
    const width = 640,
      height = 288
    renderer.setSize(width, height)
    const gl = renderer.getContext()
    const lens = new T.PerspectiveCamera(25, width / height, 0.18, 620)
    const resolve = miniature(renderer, scene)
    const render = (x, offset = 0) => {
      lens.position.set(x, 2.8, 22)
      lens.lookAt(x - 8, 16, -260)
      lens.setViewOffset(width, height, offset, 0, width, height)
      lens.near = campusNear(lens, 13, 0)
      lens.updateProjectionMatrix()
      resolve.render(scene, lens, 13, sun)
      const bytes = new Uint8Array(width * height * 4)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      if (gl.getError() !== gl.NO_ERROR) throw Error('Facade render failed')
      return bytes
    }
    try {
      const start = render(0)
      let previous = start,
        peak = 0,
        panes = 0
      for (let i = 0; i < start.length; i += 4) if (start[i] < 130 && start[i + 2] > start[i] + 9) panes++
      if (panes < 2000) throw Error('Glass hidden ' + panes)
      for (let i = 1; i <= 12; i++) {
        const now = render(i * 0.0007)
        let jumps = 0
        for (let j = 0; j < now.length; j += 4) if (Math.abs(now[j] - previous[j]) > 32) jumps++
        peak = Math.max(jumps, peak)
        previous = now
      }
      if (peak > 32) throw Error('Distant panes jumped ' + peak)
      // Newly uncovered background must be identical on the first frame
      // and after settling. Also exercise history replacement on resize.
      const moved = render(0, 21)
      const still = render(0, 21)
      const solids = scene.children.filter((o) => o.isMesh && o.visible)
      for (const obj of solids) obj.visible = false
      const sky = render(0, 21)
      for (const obj of solids) obj.visible = true
      const difference = (a, b, i) =>
        Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]))
      let trails = 0,
        exposed = 0
      for (let j = 0; j < still.length; j += 4) {
        if (difference(still, sky, j) > 1 || difference(previous, sky, j) < 30) continue
        exposed++
        if (difference(still, moved, j) > 2) trails++
      }
      if (trails || exposed < 200) throw Error('Reveal check ' + JSON.stringify({ trails, exposed }))
      renderer.setSize(768, 342)
      render(0, 3)
      lens.position.set(0, 0.42, 3)
      lens.lookAt(0, 0, 2)
      const low = campusNear(lens, 5, 0)
      if (low > 0.32 || low < 0.18 || campusNear(lens, 0.9, 0) > 0.18) throw Error('Near-plane intrusion')
      return { panes, peak, trails, exposed, low }
    } finally {
      resolve.dispose()
      model.dispose()
      renderer.dispose()
    }
  })
