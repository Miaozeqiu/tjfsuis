// Exercise the actual artwork, font requests and layout in a Vite or production tour.
;async (page) => {
  const viewport = page.viewportSize()
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  })
  const sizes = [[1440, 882], [844, 390], [390, 844], [320, 568]]
  try {
    for (const campus of ['binhai', 'machangdao']) {
      const url = new URL('/game/3d?map=' + campus, page.url())
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.tour.cartoon:not(:has(.loading)) .viewport').waitFor()
      // The inscription is consumed once by the world canvas. Resizing may
      // replace the stylesheet's FontFace objects after that texture is baked.
      await page.evaluate(() => {
        for (const family of ['Campus Atlas SC', 'Campus Inscription SC']) {
          if (![...document.fonts].some((face) => face.family.includes(family) && face.status === 'loaded'))
            throw Error('Missing font ' + family)
        }
      })
      await page.keyboard.press('m')
      const sheet = page.locator('dialog[open] .sheet')
      await sheet.locator('.label').first().waitFor()
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await settle()
        await sheet.evaluate((el, campus) => {
          if (document.activeElement.matches('input')) throw Error('Map opened the keyboard')
          if (!getComputedStyle(el.querySelector('.label')).fontFamily.includes('Campus Atlas SC'))
            throw Error('Wrong map face')
          const markers = el.querySelectorAll('.label.compact')
          if (markers.length !== (campus === 'binhai' ? 18 : 6)) throw Error('Missing residence numbers')
          const controls = el.querySelectorAll('.label, .credit, .scale, .legend, .zoom, .north')
          const visible = [...controls].filter((item) => item.offsetWidth)
          for (const [i, item] of visible.entries()) {
            const a = item.getBoundingClientRect()
            for (const other of visible.slice(i + 1)) {
              const b = other.getBoundingClientRect()
              if (Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 &&
                  Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1)
                throw Error('Overlapping map items ' + item.innerText + ' / ' + other.innerText)
            }
          }
        }, campus)
      }
      // Narrow phones previously lost the selection when the photo link wrapped.
      const search = sheet.getByRole('searchbox')
      for (const place of campus === 'binhai'
        ? ['一号教学楼', '图书馆北侧停车区']
        : ['行政楼东侧停车区', '钟楼前喷泉门']) {
        await search.fill(place)
        await search.press('Enter')
        await settle()
        const active = sheet.locator('.label[aria-pressed="true"]')
        if (await active.count() !== 1 || await active.getAttribute('aria-label') !== place)
          throw Error('Lost selection for ' + place)
      }
    }
    return { campuses: 2, sizes: sizes.length, selection: true }
  } finally {
    if (viewport) await page.setViewportSize(viewport)
  }
}
