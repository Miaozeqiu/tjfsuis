// Run on the Vite server. Sample base colour before sunlight, shadows and
// post-processing so a change in weather cannot mask a busy paving pattern.
;async (page) =>
  page.evaluate(async () => {
    const { Model } = await import('/src/binhai3d/model.ts')
    const { buildAxis } = await import('/src/binhai3d/axis.ts')
    const { buildings } = await import('/src/binhai3d/campus.ts')
    const { ground, left, top } = await import('/src/binhai3d/ground.ts')
    const { sash, reveal } = await import('/src/binhai3d/sashes.ts')
    const { roadMargin, streetHeight } = await import('/src/binhai3d/roads.ts')
    const { Matrix4, Vector3, Raycaster } = await import('/node_modules/three/build/three.module.js')
    const { places } = await import('/src/binhai3d/routes.ts')
    const { jetsPlan, dorms, northResidence } = await import('/src/campus/binhaiPlan.ts')
    const m = new Model(true, undefined, true)
    const signs = new Map()
    const sign = m.sign.bind(m)
    m.sign = (x, y, z, text, w, h, yaw = 0, ...paint) => {
      signs.set(text, { x, y, z, w, yaw })
      sign(x, y, z, text, w, h, yaw, ...paint)
    }
    buildAxis(m)
    buildings(m)
    const nav = ground(m)
    m.finish()
    try {
      const surfaces = new Map()
      const panels = new Map()
      m.scene.traverse((obj) => {
        if (obj.userData.surface && obj.material?.map) {
          surfaces.set(obj.userData.surface, obj.material.map.image)
          panels.set(obj.userData.surface, obj.geometry.attributes)
        }
      })
      // Ignore a few antialiased texels, but catch dark outlines, repeated
      // ornaments and checkerboards. A solid fill would lose the joints too.
      function contrast(key, x = 0, y = 0, w = 1, h = 1) {
        const image = surfaces.get(key)
        if (!image) throw Error('Missing surface ' + key)
        const { width, height } = image
        const { data } = image.getContext('2d').getImageData(x * width, y * height, w * width, h * height)
        const histogram = new Uint32Array(256)
        for (let i = 0; i < data.length; i += 4) {
          const y = Math.round(data[i] * 0.21 + data[i + 1] * 0.72 + data[i + 2] * 0.07)
          histogram[y]++
        }
        function percentile(q) {
          let count = 0
          for (let i = 0; i < histogram.length; i++) {
            count += histogram[i]
            if (count >= (q * data.length) / 4) return i
          }
          throw Error('Empty surface ' + key)
        }
        return percentile(0.995) - percentile(0.005)
      }
      const ranges = {}
      for (const key of ['forecourt', 'fountain', 'dorm-court', 'apron', 'class-pavers'])
        ranges[key] = contrast(key)
      // South of the fountain inlay, including the main portrait position.
      ranges.squarePavers = contrast('squarePavers', 0.37, 0.72, 0.26, 0.24)
      for (const [name, range] of Object.entries(ranges))
        if (range < 2 || range > 38) throw Error(name + ' paving contrast ' + range)

      // The 4 px/m terrain atlas cannot resolve a 10 cm parking line.
      // Each divider must share the full tile density and end on paving.
      const { position, uv, color } = panels.get('forecourt')
      const tile = surfaces.get('forecourt')
      const mask = nav.getContext('2d').getImageData(0, 0, nav.width, nav.height).data
      const dividers = [{ front: 0, wall: 0 }, { front: 0, wall: 0 }]
      for (let i = 0; i < position.count; i += 4) {
        const x = position.getX(i), z = position.getZ(i + 3)
        const w = position.getX(i + 1) - x, d = position.getZ(i) - z
        if (Math.abs(x + w / 2) < 33) continue
        const du = Math.abs(uv.getX(i + 1) - uv.getX(i)) * tile.width
        const dv = Math.abs(uv.getY(i + 3) - uv.getY(i)) * tile.height
        if (!(du / w > 96 && dv / d > 96)) throw Error('Stretched wing paving at ' + [x, z])
        if (color.getZ(i) < 0.99) continue
        const side = dividers[Number(x > 0)]
        if (Math.abs(w - 0.1) < 0.001 && d > 4 && d < 5) side.front++
        else if (Math.abs(d - 0.1) < 0.001 && w > 2 && w < 3) side.wall++
        else continue
        for (const t of [0.1, 0.5, 0.9]) {
          const col = Math.floor(x + t * w) - left, row = Math.floor(z + t * d) - top
          if (!(mask[4 * (row * nav.width + col)] >= 158)) throw Error('Line on grass at ' + [x, z])
        }
      }
      for (const { front, wall } of dividers)
        if (front !== 7 || wall !== 10) throw Error('Missing parking dividers ' + [front, wall])

      const spouts = m.scene.getObjectByName('square-spouts')
      if (spouts?.count !== jetsPlan.rows ** 2) throw Error('Missing fountain collars')
      // Check the actual roof swatches, independent of daylight and fog.
      const warmth = (key) => {
        const image = surfaces.get(key)
        if (!image) throw Error('Missing roof ' + key)
        const { data } = image.getContext('2d').getImageData(0, 0, image.width, image.height)
        let delta = 0
        for (let i = 0; i < data.length; i += 4) delta += data[i] - data[i + 2]
        return (4 * delta) / data.length
      }
      if (warmth('terracotta') <= 0 || warmth('slate') >= 0) throw Error('Lost roof colour separation')

      // The upper edge of a hip narrows towards the ridge. Both edges
      // must map the same number of metres onto each repeat of the tiles.
      for (const key of ['terracotta', 'slate']) {
        const { position, uv, normal } = panels.get(key)
        let scale,
          tapered = 0
        const edge = (i) =>
          Math.hypot(position.getX(i + 1) - position.getX(i), position.getZ(i + 1) - position.getZ(i))
        for (let i = 0; i < position.count; i += 4) {
          if (!(normal.getY(i) > 0)) throw Error(key + ' inward roof normal ' + i)
          if (Math.abs(edge(i) - edge(i + 2)) > 0.01) tapered++
          for (const k of [i, i + 2]) {
            const repeats = Math.abs(uv.getX(k + 1) - uv.getX(k))
            const length = edge(k)
            if (length < 0.001 && repeats < 0.001) continue
            scale ??= length / repeats
            if (!(Math.abs(length - repeats * scale) < 0.001)) throw Error(key + ' stretched tile ' + k)
          }
        }
        if (!tapered) throw Error('Missing hip roof ' + key)
      }
      // Square classroom openings above the arcade, with arches kept at
      // entrances and gallery windows. Exclude frameless storefront glazing.
      const windows = m.scene.getObjectByName('campus-windows')
      const { opening, family } = windows.geometry.attributes
      let upper = 0,
        square = 0,
        arches = 0
      const placement = new Matrix4()
      for (let i = 0; i < windows.count; i++) {
        if (family.getX(i) >= 2) continue
        const w = opening.getX(i),
          h = opening.getY(i),
          cap = opening.getZ(i)
        if (!(w > 0 && cap >= 0 && cap < h && cap <= 0.52 * w)) throw Error('Invalid opening ' + i)
        windows.getMatrixAt(i, placement)
        if (placement.elements[13] - h / 2 > 4.25) {
          upper++
          if (!cap) square++
        } else if (cap) arches++
      }
      if (!upper || square < 0.9 * upper || !arches) throw Error('Lost classroom or arcade windows')
      for (const [w, h, cap] of [
        [1.6, 2.4, 0],
        [5.52, 11, 2.72],
      ]) {
        const frame = sash(w, h, cap)
        try {
          frame.computeBoundingBox()
          const size = frame.boundingBox.getSize(new Vector3())
          const lip = reveal(w, h)
          if (Math.abs(size.x - w - 2 * lip) > 0.001 || Math.abs(size.y - h - lip) > 0.001)
            throw Error('Frame does not fit opening')
          const normal = frame.getAttribute('normal')
          const n = new Vector3()
          for (let i = 0; i < normal.count; i++) {
            if (!(n.fromBufferAttribute(normal, i).lengthSq() > 0.99)) throw Error('Bad sash normal')
          }
        } finally {
          frame.dispose()
        }
      }
      // Staggered courses must wrap the same half brick around the seam.
      const clay = surfaces.get('clay-bricks')
      const pixels = clay.getContext('2d').getImageData(0, 0, clay.width, clay.height).data
      for (let y = 96; y < clay.height; y += 128) {
        let delta = 0
        for (let row = y - 14; row < y + 14; row++) {
          const a = row * clay.width * 4
          const b = a + (clay.width - 1) * 4
          for (let channel = 0; channel < 3; channel++)
            delta += Math.abs(pixels[a + channel] - pixels[b + channel])
        }
        if (delta / 84 > 4) throw Error('Vertical seam in brickwork at row ' + y)
      }

      // Read each number back from the centre of its atlas rectangle.
      // Each building needs a front sign and two ends. No. 14 also
      // identifies the stair in its separate, west-facing court wing.
      const numbers = panels.get('house-numbers')
      if (!numbers) throw Error('Missing residence numbers')
      const seen = new Set()
      const mid = (a, b) => (a + b) * 0.5
      for (let i = 0; i < numbers.position.count; i += 4) {
        const { uv, position } = numbers
        const u = mid(uv.getX(i), uv.getX(i + 2))
        const v = mid(uv.getY(i), uv.getY(i + 2))
        const id = 1 + Math.floor(u * 4) + 4 * Math.floor((1 - v) * 4)
        const home = dorms.find(([number]) => number === id)
        if (!home) throw Error('Unknown residence number ' + id)
        const [, x, z, w] = home
        const dx = mid(position.getX(i), position.getX(i + 2)) - x
        const pz = mid(position.getZ(i), position.getZ(i + 2))
        let side
        if (id === 14 && Math.abs(pz - northResidence.mid) < 1) side = 'court'
        else if (Math.abs(dx) < 1 && pz - z > 7 && pz - z < 12) side = 'front'
        else if (Math.abs(pz - z) < 7 && Math.abs(Math.abs(dx) - w / 2) < 2) side = dx < 0 ? 'west' : 'east'
        if (!side || seen.has(id + side)) throw Error('Misplaced residence number ' + id)
        seen.add(id + side)
      }
      if (seen.size !== 3 * dorms.length + 1) throw Error('Missing residence signs')

      // Trace to the actual porch lettering. The rows in front of 5 and
      // 10 used to hide the entire sign even with the tower number visible.
      const roofs = m.scene.children.filter((o) => ['terracotta', 'slate'].includes(o.userData.surface))
      const entries = dorms.map(([n]) => [n + ' 号宿舍', n + ' 号楼'])
      entries.push(['专家楼', '专家楼'])
      const rad = Math.PI / 180
      for (const [name, label] of entries) {
        const place = places.find((p) => p.name === name)
        const door = signs.get(label)
        if (!place || !door) throw Error('Missing entrance for ' + name)
        const { angle, tilt, distance, elevation } = place.animatedOrbit ?? place
        const r = distance * Math.cos(tilt * rad)
        const eye = new Vector3(
          place.at[0] + r * Math.sin(angle * rad),
          elevation + distance * Math.sin(tilt * rad),
          place.at[1] + r * Math.cos(angle * rad),
        )
        for (const u of [-0.4, 0, 0.4]) {
          const target = new Vector3(door.x, door.y, door.z)
          target.x += u * door.w * Math.cos(door.yaw)
          target.z -= u * door.w * Math.sin(door.yaw)
          const far = eye.distanceTo(target)
          const ray = new Raycaster(eye, target.sub(eye).normalize(), 0, far)
          if (ray.intersectObjects(roofs, false).length) throw Error('Roof blocks ' + name)
        }
      }

      // Both ends of a raised block must be on a kerb. A block crossing
      // an intersection or a dropped pedestrian ramp is a visual obstacle.
      const kerbs = m.scene.getObjectByName('campus-kerbs')
      if (!kerbs?.count) throw Error('Missing kerbs')
      const matrix = new Matrix4()
      const p = new Vector3()
      kerbs.geometry.computeBoundingBox()
      const half = kerbs.geometry.boundingBox.max.x
      for (let i = 0; i < kerbs.count; i++) {
        kerbs.getMatrixAt(i, matrix)
        for (const u of [-half, 0, half]) {
          p.set(u, 0, 0).applyMatrix4(matrix)
          const margin = roadMargin(p.x, p.z)
          if (!(margin > 0 && margin < 0.38)) throw Error('Kerb inside junction ' + i)
          const approach = Math.min(
            ...[-0.34, 0.34].map((v) => {
              p.set(u, 0, v).applyMatrix4(matrix)
              return streetHeight(p.x, p.z)
            }),
          )
          if (approach >= -0.12) throw Error('Kerb over ramp ' + i)
        }
      }
      return {
        ranges,
        dividers,
        windows: { square, upper, arches },
        spouts: spouts.count,
        kerbs: kerbs.count,
        residenceSigns: seen.size,
        entries: entries.length,
      }
    } finally {
      m.dispose()
    }
  })
