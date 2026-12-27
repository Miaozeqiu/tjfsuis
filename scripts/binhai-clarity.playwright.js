// Exercise the actual WebGL programs in either Vite or a production preview.
// This also catches a preview-only override missing from the main build.
;async (page) => {
  const tour = await page.context().browser().newPage({ reducedMotion: 'reduce' })
  try {
    await tour.addInitScript(() => {
      const api = WebGL2RenderingContext.prototype
      const getUniform = api.getActiveUniform
      const seen = new Set()
      window.campusUniforms = seen
      api.getActiveUniform = function (program, index) {
        const uniform = getUniform.call(this, program, index)
        if (uniform) seen.add(uniform.name)
        return uniform
      }
    })
    const check = async (campus, mode) => {
      const uniforms = await tour.evaluate(async () => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        return Array.from(window.campusUniforms)
      })
      if (!uniforms.includes('projectionMatrix')) throw Error('No campus rendering observed')
      for (const name of ['nearGround', 'midGround', 'farGround'])
        if (!uniforms.includes(name)) throw Error(campus + ' missing ground detail ' + name)
      if (campus === 'binhai' && !uniforms.includes('castDepth')) throw Error('Missing cast shadows')
      for (const name of ['fogDensity', 'fogNear', 'softMap']) {
        if (uniforms.includes(name)) throw Error(campus + ' ' + mode + ' enabled ' + name)
      }
    }
    for (const [campus, at] of [['binhai', '网球馆'], ['machangdao', '钟楼']]) {
      await tour.goto(new URL('/game/3d?map=' + campus + '&at=' + at + '&mode=walk', page.url()).href)
      await tour.locator('.tour.cartoon:not(:has(.loading)) .menu-toggle').waitFor()
      await check(campus, campus === 'binhai' ? 'companion' : 'walk')
      await tour.keyboard.press('c')
      if (campus === 'binhai') {
        await tour.locator('.tour:not(.driving) .tricks').waitFor({ state: 'attached' })
        continue
      }
      await tour.locator('.tour.driving .meter').waitFor()
      await check(campus, 'drive')
    }
    return { campuses: 2, walking: true, driving: true, shadows: true }
  } finally {
    await tour.close()
  }
}
