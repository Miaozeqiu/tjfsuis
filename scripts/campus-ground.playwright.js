// Run with Playwright against Vite. Check source paint at metre coordinates
// independently of the season, exposure, character and camera orientation.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { ground } = await import('/src/binhai3d/ground.ts')
    const { hardcourt, bayX } = await import('/src/campus/sports.ts')
    const { track } = await import('/src/campus/binhaiPlan.ts')
    const { ground: cityGround } = await import('/src/machang3d/surface.ts')
    const { X, Z } = await import('/src/machang3d/projection.ts')
    const { athletics, oval } = await import('/src/machang3d/stadium.ts')
    const check = (ok, message) => { if (!ok) throw Error(message) }
    const run = (city) => {
      const m = new Model(true, undefined, true)
      if (city) cityGround(m, (c) => athletics(m, c))
      else ground(m)
      m.finish()
      const renderer = {
        capabilities: { maxTextureSize: 4096 },
        domElement: { clientWidth: city ? 390 : 1350, clientHeight: 840 },
      }
      const detail = m.groundPlan.bind(m.scene, renderer)
      try {
        const terrain = m.scene.getObjectByName(city ? 'machang-ground' : 'campus-terrain')
        const trackName = city ? 'machang-track' : 'runningTrack'
        const field = m.scene.children.find(o => o.userData.surface === trackName)
        const uniforms = mesh => {
          const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <map_fragment>' }
          mesh.material.onBeforeCompile(shader, renderer)
          return shader.uniforms
        }
        const u = uniforms(terrain)
        const turf = uniforms(field)
        const map = u.nearGround.value
        const centre = u.nearWindow.value
        const image = map.image
        const scale = image.width * centre.z
        check(scale >= (city ? 64 : 96), 'Not enough texels per metre')
        const sheets = ['nearGround', 'midGround', 'farGround'].map(key => {
          const sheet = u[key].value
          check(sheet === turf[key].value, 'Track has a separate ' + key)
          check(sheet.image.width <= (city ? 1024 : 2048), 'Oversized ' + key)
          return sheet
        })
        const row = (x, z, vertical = false) => {
          const px = Math.floor((x - centre.x) * scale + image.width / 2)
          const pz = Math.floor((z - centre.y) * scale + image.height / 2)
          const r = Math.round(scale * 0.35)
          const rect = vertical ? [px, pz - r, 1, 2 * r] : [px - r, pz, 2 * r, 1]
          const { data } = image.getContext('2d').getImageData(...rect)
          return data.filter((_, i) => i % 4 === 1)
        }
        const count = (values) => values.filter(v => v > 190).length
        const x = city ? X(120.5) : bayX(6)
        const z = city ? Z(73.5) + 0.0715 : hardcourt.z + hardcourt.stripes[4] + 2.2
        const initialObjects = m.scene.children.length
        const versions = sheets.map(sheet => sheet.version)
        detail.update(x, z, 240)
        check(sheets.every((sheet, i) => sheet.version === versions[i]), 'Overview repainted local tiles')
        detail.update(x, z, 4)
        check(sheets.every((sheet, i) => sheet.version > versions[i]), 'Missing detail after descent')
        const stripe = row(x, z, city)
        const width = count(stripe) / scale
        check(width > 0.08 && width < 0.17, 'Parking paint width ' + width)
        const revision = map.version
        detail.update(x + 0.01, z, 4)
        check(map.version === revision, 'Stationary ground was rebuilt')
        detail.update(x + 4, z, 4)
        check(map.version > revision, 'Ground failed to follow viewer')
        const overlap = row(x, z, city)
        check(stripe.every((v, i) => Math.abs(v - overlap[i]) <= 2), 'Paint shifted at sheet edge')
        if (!city) {
          detail.update(-49.97, -19.34, 4)
          const cover = row(-49.97, -19.34)
          check(Math.max(...cover) - Math.min(...cover) > 46, 'Missing iron rim')
        }
        const laneX = city ? X(59) + oval.rx - oval.lane : track.x + track.r - track.laneWidth
        const laneZ = city ? Z(76.5) : track.z
        detail.update(laneX, laneZ, 4)
        const laneWidth = count(row(laneX, laneZ)) / scale
        check(laneWidth > 0.08 && laneWidth < 0.19, 'Lost lane marking')
        detail.update(600, 500, 4)
        const verge = row(600, 500)
        check(verge.every(v => v === 174), 'Recycled paint beyond the plan')
        check(initialObjects === m.scene.children.length, 'Panning duplicated objects')
        return { scale, width, laneWidth }
      } finally {
        detail.dispose()
        m.dispose()
      }
    }
    return { binhai: run(false), machang: run(true) }
  })
