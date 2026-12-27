// Use an independent Vite page. Optionally save the full UI for visual review.
;async (p, capture = false) => {
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const t = Date.now()
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.goto(new URL('/game/3d?map=binhai&at=网球馆&mode=walk&scene=real&view=inside', p.url()).href)
  await p.locator('.tour.real .brand h1').filter({ hasText: '滨海' }).waitFor()
  await p.locator('.tour.real .loading').waitFor({ state: 'hidden', timeout: 90000 })
  await p.locator('.tour.real .mode .active').filter({ hasText: '步行' }).waitFor()
  console.log('direct', Date.now() - t, 'ms')
  if (capture) await p.screenshot({ path: 'nxDirect.jpg', quality: 94 })
  const visit = p.locator('.dock .shuttle')
  await visit.filter({ hasText: '回到西门' }).click()
  await visit.filter({ hasText: '进入球馆' }).waitFor()
  await p.setViewportSize({ width: 375, height: 780 })
  if (capture) await p.screenshot({ path: 'nxWest.jpg', quality: 91 })
  await visit.click()
  await visit.filter({ hasText: '回到西门' }).waitFor()
  if (capture) await p.screenshot({ path: 'nxMobile.jpg', quality: 91 })
  if (
    await p.locator('.dock').evaluate((e) => e.scrollWidth > e.clientWidth || e.getBoundingClientRect().x < 0)
  )
    throw Error('Indoor mobile layout')
  await p.locator('.tour.real .mode button').filter({ hasText: '驾驶' }).click()
  await p.locator('.tour.real.driving').waitFor()
  if (capture) await p.screenshot({ path: 'nxDrive.jpg', quality: 90 })
  await p.locator('.tour.real .mode button').filter({ hasText: '步行' }).click()
  await visit.filter({ hasText: '进入球馆' }).waitFor()
  console.log('west and back', Date.now() - t, 'ms')
  if (errors.length) throw Error(errors.join(' '))
  return { elapsed: Date.now() - t }
}
