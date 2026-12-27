// Start from the shortcut, then actually follow the route to its last frame.
;async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return page.evaluate(async () => {
    const { start } = await import('/src/binhai3d/tour.ts')
    const { city } = await import('/src/machang3d/index.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const photo = await loadScene(true)
    const state = { pins: [], paused: false }
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:820px;height:460px;position:fixed;inset:0'
    document.body.append(canvas)
    let game
    const next = () => new Promise((done) => requestAnimationFrame(done))
    try {
      game = start(canvas, document.createElement('canvas'), state, true, city, photo)
      const tower = city.places.find((p) => p.name === '钟楼')
      const distance = ([x, z], [a, b]) => Math.hypot(x - a, z - b)
      game.stand(tower)
      await next()
      const from = [...game.plan().position]
      if (state.label !== tower.name || distance(from, tower.stand) < 12) throw Error('Clock walking view')
      const path = game.plan().preview(tower)
      if (!path.length || path.length > 34) throw Error('Detour to stairs ' + path.length)
      game.navigate(tower)
      if (!state.auto) throw Error('Missing route to stairs')
      let last = from,
        maxStep = 0,
        frames = 0
      const stopAt = performance.now() + 16000
      while (state.auto && performance.now() < stopAt) {
        await next()
        const pos = game.plan().position
        maxStep = Math.max(maxStep, distance(pos, last))
        last = [...pos]
        frames++
      }
      if (state.auto || distance(last, tower.stand) > 0.01 || maxStep > 1.73 || state.label !== tower.name)
        throw Error('Unexpected arrival ' + JSON.stringify({ from, last, maxStep, frames }))
      return { from, arrival: last, waypoints: path.length, frames, maxStep }
    } finally {
      if (game) game.dispose()
      else photo.dispose()
      canvas.remove()
    }
  })
}
