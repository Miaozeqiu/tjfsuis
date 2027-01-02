// Run against Vite. Check lazy loading and actual Vue/Three scene transitions.
;async (page) => {
  const errors = []
  const assets = new Set()
  const binhaiTrees = [
    'branchlets-v1.png',
    'leaf-veins-v1.png',
    'leaf-frames-v1.png',
    'binhai-grove-v1.bin',
    'bark_platanus_arm.jpg',
    'bark_platanus_disp.jpg',
    'jacaranda_tree_trunk_arm.jpg',
    'jacaranda_tree_branches_diff.jpg',
    'jacaranda_tree_branches_nor_gl.jpg',
    'jacaranda_tree_branches_arm.jpg',
    'jacaranda_tree_leaves_nor_gl.jpg',
    'jacaranda_tree_leaves_arm.jpg',
  ]
  const capture = (message) => {
    if (message.type() === 'error') errors.push(message.text())
  }
  const fail = (error) => errors.push(error.message)
  const observe = (response) => {
    const path = new URL(response.url()).pathname
    if (path.startsWith('/game/real/')) {
      if (!response.ok() && response.status() !== 304) errors.push(path)
      assets.add(path.split('/').pop())
    }
  }
  page.on('console', capture)
  page.on('pageerror', fail)
  page.on('response', observe)
  try {
    await page.setViewportSize({ width: 824, height: 570 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const ready = async (real, campus) => {
      const scene = page.locator(real ? '.tour.real' : '.tour:not(.real)')
      await scene.locator('canvas.viewport[aria-label="' + campus + '校区三维漫游"]').waitFor()
      await scene.locator('.loading').waitFor({ state: 'hidden', timeout: 90000 })
      await scene.locator('.map-caption strong', { hasText: '校车站' }).waitFor({ state: 'attached' })
      if (await scene.locator('.dock a.shuttle').count()) throw Error('Unexpected campus link')
      if (!real) {
        await page.keyboard.press('Escape')
        const menu = scene.getByRole('dialog', { name: '漫游菜单' })
        await menu.locator('header p').filter({ hasText: campus }).waitFor()
        await menu.getByRole('button', { name: '切换伙伴' }).waitFor()
        return
      }
      await scene.locator('.brand h1').filter({ hasText: campus }).waitFor()
      await scene.getByRole('button', { name: '漫游菜单' }).waitFor()
      await scene.locator('.mode .active').filter({ hasText: '步行' }).waitFor()
    }
    await page.goto(new URL('/game/3d?map=binhai&at=校车站&mode=walk', page.url()).href)
    await ready(false, '滨海')
    if (assets.size) throw Error('Classic scene downloaded photo assets')
    const cover = await page.getByRole('button', { name: '天外实景', exact: true }).locator('img')
      .evaluate(async (image) => { await image.decode(); return image.currentSrc })
    await page.getByRole('button', { name: '天外实景', exact: true }).click()
    await ready(true, '滨海')
    if (assets.has('M36.jpg') || assets.has('machangdao-light-v1.bin')) throw Error('Unexpected city assets')
    // The public build draws these prints locally.
    for (const name of ['P36.jpg', 'P41.jpg', 'G05.jpg', 'G06.jpg']) {
      if (assets.has(name)) throw Error('Unexpected photograph request ' + name)
    }
    for (const file of [
      'campus-trees.glb',
      'binhai-sky-v1.bin',
      'binhai-rooms-v1.webp',
      'ash.png',
      ...binhaiTrees,
      'binhai-branches.webp',
      'binhai-facades.webp',
      'A18.png',
      'B06.png',
      'B08.png',
      'B05.png',
      'red_brick_03.jpg',
      'kloppenheim_06.hdr',
      'asphalt_02.jpg',
      'brick-color.jpg',
      'brick-normal.jpg',
      'trim-normal.jpg',
      'brick-arm.jpg',
      'brick-height.jpg',
      'court-north.jpg',
      'court-east.jpg',
      'court-south.jpg',
      'court-west.jpg',
    ]) {
      if (!assets.has(file)) throw Error('Missing texture ' + file)
    }
    await page.locator('.mode button').filter({ hasText: '驾驶' }).click()
    await page.locator('.tour.real.driving').waitFor()
    await page.keyboard.press('Escape')
    const photoMenu = page.getByRole('dialog', { name: '漫游菜单' })
    const campus = photoMenu.locator('[aria-current="page"]').filter({ hasText: '天外实景' })
    const main = await campus.locator('img').evaluate(async (image) => { await image.decode(); return image.currentSrc })
    if (!main || main !== cover) throw Error('Real scene cover did not follow the campus')
    await photoMenu.getByRole('button', { name: '猛兽派对', exact: true }).click()
    await page.locator('.tour.cartoon:not(.driving) .tricks').waitFor({ state: 'attached', timeout: 90000 })
    if (errors.length) throw Error(errors.join('\n'))
    return { campusTextures: assets.size, shuttle: false, switchedBack: true }
  } finally {
    page.off('response', observe)
    page.off('console', capture)
    page.off('pageerror', fail)
  }
}
