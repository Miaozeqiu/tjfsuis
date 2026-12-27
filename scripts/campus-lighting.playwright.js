// Inspect the actual pixel framebuffer. A precipitation overlay used to
// erase the lit window colours before night shading on both campuses.
;async (page) => {
  const out = []
  for (const [campus, where] of [
    ['machangdao', '北疆博物院'],
    ['binhai', '滨海图书馆'],
  ]) {
    await page.goto(new URL(page.url()).origin + '/game?map=' + campus + '&at=' + encodeURIComponent(where), {
      waitUntil: 'domcontentloaded',
    })
    await page.locator('.guide-btn').waitFor()
    const stats = await page.evaluate(async () => {
      const g = window.__tjfsu
      g.setSeason('winter')
      const canvas = document.querySelector('canvas.screen')
      const c = canvas.getContext('2d')
      const sample = async (t, weather) => {
        g.setTime(t)
        g.setWeather(weather)
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))),
        )
        const a = c.getImageData(0, 0, canvas.width, canvas.height).data
        let warm = 0,
          lum = 0
        for (let k = 0; k < a.length; k += 4) {
          const r = a[k],
            g = a[k + 1],
            b = a[k + 2]
          if (r > 184 && g > 104 && r - b > 66 && g - b > 19) warm++
          lum += r + g * 2 + b
        }
        return { warm, lum: Math.round(lum / a.length) }
      }
      const day = await sample(1200, 'sun')
      const night = await sample(2400, 'sun')
      const snow = await sample(2400, 'snow')
      const rain = await sample(2400, 'rain')
      const clear = await sample(1200, 'sun')
      return { day, night, snow, rain, clear }
    })
    const { day, night, snow, rain, clear } = stats
    if (
      night.warm < 500 ||
      snow.warm < night.warm * 0.5 ||
      rain.warm < night.warm * 0.47 ||
      night.lum >= day.lum * 0.8 ||
      Math.abs(day.lum - clear.lum) > 2
    )
      throw Error(campus + ' ' + JSON.stringify(stats))
    out.push({ campus, ...stats })
  }
  return out
}
