// Run with the real terrain painters. Test the full field independently
// of the handful of locations inspected through the game camera.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { shrubLeaves } = await import('/src/real3d/shrub.ts')
    const { lawnCover } = await import('/src/real3d/lawn.ts')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground, left, top } = await import('/src/binhai3d/ground.ts')
    const { garden } = await import('/src/binhai3d/park.ts')
    const { roadMargin } = await import('/src/binhai3d/roads.ts')
    const { height } = await import('/src/machang3d/surface.ts')
    const { track } = await import('/src/campus/binhaiPlan.ts')
    const { sports, hardcourt } = await import('/src/campus/sports.ts')
    const { cityOval } = await import('/src/campus/cityTrack.ts')
    const { coords, unit } = await import('/src/machang3d/projection.ts')
    const result = []
    for (const city of [false, true]) {
      const photo = await loadScene(city)
      const sites = []
      const m = new Model(true, { ...photo.windows, branches: (s, v) => sites.push(...v) })
      if (city) (await import('/src/machang3d/index.ts')).city.build(m)
      else {
        buildAxis(m)
        buildings(m)
        garden(m, ground(m))
      }
      const blank = new T.Texture()
      const maps = { soil: blank, bark: blank, barkNormal: blank, soilNormal: blank }
      m.finish()
      const bushes = shrubLeaves(m.scene, blank)
      const bed = m.scene.getObjectByName('shrub-sprigs')
      bushes(new T.Vector3(...(city ? [58.55, 1.6, -190] : [-25.7, 1.6, 125])))
      const sprigs = bed.count
      if (!sprigs) throw Error('Missing shrub leaves')
      bushes(new T.Vector3(0, 70, 0))
      if (bed.count) throw Error('Distant sprigs')
      const cover = lawnCover(m.scene, maps, sites, m.blocks, city)
      const { width, data } = maps.lawn.image
      const [cx, cz] = coords(cityOval.x, cityOval.y)
      const courts = [...Object.values(sports), { ...hardcourt, cols: 1, rows: 1 }]
      let cells = 0,
        roads = 0,
        fields = 0
      const stride = city ? 2 : 4
      for (let k = 0; k < data.length; k += stride) {
        if (
          !data[k] ||
          !data[k + stride] ||
          !data[k - stride] ||
          !data[k + width * stride] ||
          !data[k - width * stride] ||
          data[k + 1] > 173
        )
          continue
        const x = left + ((k / stride) % width) * 0.5 + 0.25,
          z = top + Math.floor(k / stride / width) * 0.5 + 0.25
        cells++
        if (city ? height(x, z) < 0.137 : roadMargin(x, z) < 0.5) roads++
        if (
          city
            ? Math.hypot(
                (cx - x) / ((unit * cityOval.rx) / 16),
                Math.max(0, Math.abs(z - cz) - (unit * cityOval.straight) / 16) / ((unit * cityOval.rz) / 16),
              ) < 1
            : Math.hypot(x - track.x, Math.max(0, Math.abs(z - track.z) - track.straight)) < track.r ||
              courts.some((q) => x > q.x && z > q.z && x < q.x + q.w * q.cols && z < q.z + q.h * q.rows)
        )
          fields++
      }
      const cam = new T.PerspectiveCamera(55, 1.7, 0.1, 800)
      const get = (name) => m.scene.getObjectByName(name)
      const layer = get('lawn-fine')
      const [x, z] = city ? [47.73, -155.24] : [-106, -56]
      function near() {
        cam.position.set(x, 1.55, z + 3)
        cam.lookAt(x, 0.1, z)
        cover.update(cam, 1)
        const {
          instanceCount: n,
          attributes: { sod },
        } = layer.geometry
        if (
          !n ||
          !get('buttress-roots').count ||
          !get('leaf-litter').count ||
          (city && !get('tree-pit-soil').count)
        )
          throw Error('Missing vegetation ' + city)
        return sod.array.slice(0, n * 4)
      }
      const initial = near()
      cam.position.set(x, 80, z)
      cover.update(cam, 2)
      if (
        cover.visible() ||
        get('buttress-roots').count ||
        get('leaf-litter').count ||
        get('tree-pit-soil').count
      )
        throw Error('Aerial detail')
      cam.position.set(x + 50, 2, z + 50)
      cover.update(cam, 3)
      if (String(near()) !== String(initial)) throw Error('Unstable lawn')
      result.push({ city, cells, roads, fields, sprigs, sites: sites.length, near: initial.length / 4 })
      photo.dispose()
      maps.lawn.dispose()
      blank.dispose()
    }
    if (result.some(({ roads, fields, cells }) => roads || fields || cells < 1000))
      throw Error(JSON.stringify(result))
    return result
  })
