// Run with the real terrain painters. Test the full field independently
// of the handful of locations inspected through the game camera.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { shrubLeaves } = await import('/src/real3d/shrub.ts')
    const { lawnCover, lawnField } = await import('/src/real3d/lawn.ts')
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
      const maps = { grass: blank, soil: blank, bark: blank, barkNormal: blank, soilNormal: blank }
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
      if (!city) {
        const blades = get('lawn-blades')
        const roots = layer.geometry.attributes.roots
        if (!roots || roots.count < 1000 || !blades.geometry.instanceCount || !blades.material.map)
          throw Error('Missing near or mid-distance lawn')
        const atlas = blades.material.map.image
        if (
          atlas.width < 4 * atlas.height ||
          !blades.material.alphaToCoverage ||
          !blades.material.map.generateMipmaps
        )
          throw Error('Missing tuft coverage')
        // Filtered normals and pigment are decoded by dividing by coverage.
        // Any value above it would create bright fringes in the mip chain.
        const coverage = [0, 0, 0, 0]
        for (let i = 0; i < atlas.data.length; i += 4) {
          const tile = Math.floor(((i / 4) % atlas.width) / (atlas.width / 4))
          coverage[tile] += atlas.data[i + 3]
          if (Math.max(atlas.data[i], atlas.data[i + 1], atlas.data[i + 2]) > atlas.data[i + 3])
            throw Error('Invalid premultiplied tuft data')
        }
        if (coverage.some((n) => !n) || new Set(coverage).size !== 4) throw Error('Repeated or empty tuft')
        // Isolate a single tree. The outer crown changes growth but must
        // leave the terrain mask intact and allow grass under the canopy.
        const atlasImage = get('campus-terrain').material.map.image
        const tree = { x: x + 0.25, z: z + 0.25, width: 8, angle: 0 }
        const solo = lawnField(atlasImage, m.blocks, [tree], false)
        const green = (d) => solo.field[solo.offset(tree.x + d, tree.z) + 1]
        if (green(0) !== 255 || green(2) > 54 || green(2) <= green(3.5) || !green(3.5) || green(5))
          throw Error('Root collar and crown need separate falloffs')
        for (let i = 0; i < solo.field.length; i += 2)
          if (solo.field[i] !== data[i * 2]) throw Error('Trees changed the lawn boundary')
        solo.map.dispose()
        // Wind can move tips, but may never change the set of rooted plants.
        // A low camera looking straight down exercises all three near layers.
        cam.position.set(x, 0.42, z + 3)
        cam.lookAt(x, 0, z + 3)
        cover.update(cam, 1)
        const sod = layer.geometry.attributes.sod
        const n = layer.geometry.instanceCount
        const beforeWind = sod.array.slice(0, n * 4)
        const levels = new Set()
        for (let i = 0; i < n; i++) levels.add(Math.abs(sod.getZ(i)))
        if (n > sod.count || ![1, 2, 3].every((level) => levels.has(level)))
          throw Error('Incomplete close-up lawn')
        cover.update(cam, 2.4)
        if (n !== layer.geometry.instanceCount || beforeWind.some((v, i) => v !== sod.array[i]))
          throw Error('Grass roots moved with the wind')
        const mirror = new T.PerspectiveCamera()
        for (const mesh of [layer, blades]) {
          if (!cam.layers.test(mesh.layers) || mirror.layers.test(mesh.layers))
            throw Error('Grass detail must only draw in the primary view')
          // The shader culls by root before looking up pigment. All three
          // vertices must agree or one edge could stretch across the frame.
          const { index, attributes } = mesh.geometry
          const root = attributes.roots
          for (let i = 0; i < index.count; i += 3) {
            const a = index.getX(i)
            for (const b of [index.getX(i + 1), index.getX(i + 2)])
              if (root.getX(a) !== root.getX(b) || root.getY(a) !== root.getY(b))
                throw Error('Triangle spans two growth sites')
          }
        }
        // Test both the cached and refreshed buffers, including a turn,
        // a narrower lens and retreating from the lawn onto the path.
        const view = new T.Frustum(),
          pv = new T.Matrix4(),
          point = new T.Vector3()
        for (const [distance, yaw, fov] of [
          [0.27, 0.036, 55],
          [0.64, 0.24, 55],
          [0.67, 0.23, 30],
          [2, 1.3, 65],
        ]) {
          cam.position.set(x + distance, 1.55, z + 3)
          cam.lookAt(cam.position.x + 3 * Math.sin(yaw), 0.1, cam.position.z - 3 * Math.cos(yaw))
          cam.fov = fov
          cam.updateProjectionMatrix()
          cover.update(cam, 1)
          cam.updateMatrixWorld()
          view.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
          const sod = layer.geometry.attributes.sod
          const drawn = new Set()
          for (let i = 0; i < layer.geometry.instanceCount; i++)
            drawn.add(Math.floor((sod.getX(i) - left) * 2) + width * Math.floor((sod.getY(i) - top) * 2))
          for (let i = -14; i <= 14; i++)
            for (let j = -14; j <= 14; j++) {
              const u = Math.floor((cam.position.x - left) * 2) + i
              const v = Math.floor((cam.position.z - top) * 2) + j
              const cell = u + width * v
              point.set(left + u * 0.5 + 0.25, 0.08, top + v * 0.5 + 0.25)
              if (
                data[4 * cell] &&
                data[4 * cell + 1] <= 173 &&
                point.distanceTo(cam.position) < 7 &&
                view.containsPoint(point) &&
                !drawn.has(cell)
              )
                throw Error('Visible grass tile culled')
            }
        }
        cam.fov = 55
        cam.updateProjectionMatrix()
        // This mature tree stands beside a narrow path. Its visible
        // roots must reach into the lawn without crossing the path.
        cam.position.set(-70, 1.6, 17)
        cover.update(cam, 1.1)
        const ridges = get('buttress-roots'),
          matrix = new T.Matrix4()
        const lengths = []
        for (let i = 0; i < ridges.count; i++) {
          ridges.getMatrixAt(i, matrix)
          const m = matrix.elements
          const dx = m[0],
            dz = m[2],
            tx = m[12],
            tz = m[14]
          if (tx !== -72 || tz !== 15) continue
          lengths.push(Math.hypot(dx, dz))
          const cell = Math.floor((tx + dx - left) * 2) + width * Math.floor((tz + dz - top) * 2)
          if (!data[4 * cell]) throw Error('Exposed tree root on path')
        }
        if (lengths.length < 3 || Math.max(...lengths) - Math.min(...lengths) < 0.13)
          throw Error('Missing asymmetric root collar')
        cam.position.set(-8.85, 1.66, -232)
        cover.update(cam, 1.2)
        if (!get('tree-pit-grate')?.count || get('tree-pit-grate').count > get('tree-pit-soil').count)
          throw Error('Unlined tree pits')
      }
      cam.position.set(x, 80, z)
      cover.update(cam, 2)
      if (
        cover.visible() ||
        get('buttress-roots').count ||
        get('leaf-litter').count ||
        get('tree-pit-soil').count ||
        get('tree-pit-grate')?.count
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
