// Same 64 Hz envelope as arena/smoke_test.go, including a long high lob,
// flame contact, a late join, someone in the volume and clear endpoints.
async page =>
  page.evaluate(async () => {
    const { practice, smoke, molotov, obscured, smokeLife } = await import('/src/real3d/throwPhysics.ts')
    const { fillVolume } = await import('/src/real3d/smoke/volume.ts')
    const { atlas, cluster, clusterHull, gridWidth } = await import('/src/real3d/smoke/cluster.ts')
    const { Vector3 } = await import('/scripts/graphics.mjs')
    const { practiceEvents } = await import('/src/real3d/smoke/practice.ts')
    const wall = { x: 1.75, z: 0, h: 20, d: 32, w: 0.2 }
    function verifyHull(fields) {
      // Decode by world cell rather than the shift/mask indexing in the
      // renderer. A dropped layer here can cut off an entire branch of fog.
      const hull = clusterHull(fields)
      const low = [...hull.diagMin, ...hull.sidesMin]
      const high = [...hull.diagMax, ...hull.sidesMax]
      if (![...low, ...high].every(Number.isFinite)) throw Error('Non-finite smoke hull')
      for (const { grid } of fields) {
        grid.arrival.forEach((value, i) => {
          if (value === 255) return
          const x = grid.origin.x + (i % 32 + 0.5) / 2
          const y = grid.origin.y + (Math.floor(i / 1024) + 0.5) / 2
          const z = grid.origin.z + (Math.floor(i / 32) % 32 + 0.5) / 2
          const projected = [x + y + z, x + y - z, x - y + z, y + z - x, x + z, x - z, y + x, y - x]
          if (projected.some((v, k) => v < low[k] - 1e-6 || v > high[k] + 1e-6))
            throw Error('Smoke crop lost voxel ' + i)
        })
      }
    }
    verifyHull([])
    // FNV-1a over all 32³ arrival bytes. Pinned to the C++ reference
    // for open ground, a wall, a corridor, a corner and a low wall.
    const scenes = [
      [],
      [wall],
      [wall, { ...wall, x: -1.25 }],
      [{ ...wall, z: -7.125, d: 16 }],
      [{ ...wall, h: 1 }],
    ]
    const gold = ['de354d84/95', '859f80d3/109', 'f36aa8d8/148', 'e1858e60/100', 'cf8934c5/99']
    for (const [i, walls] of scenes.entries()) {
      const v = fillVolume({ x: 0.25, y: 0.084, z: 0.25 }, () => 0, walls)
      const hash = v.arrival.reduce((sum, n) => Math.imul(sum ^ n, 16777619) >>> 0, 2166136261)
      verifyHull([{ grid: v }])
      if (hash.toString(16) + '/' + v.maxCost !== gold[i] || v.arrival.filter(n => n < 255).length !== 955)
        throw Error('Unexpected 3D fill in scene ' + i)
    }
    // Match TestSmokeTunnelRim. The partial clear is shared by all layers,
    // including when an HE has displaced just the first of two volumes.
    const center = { x: 0.25, y: 0.084, z: 0.25 }
    const grid = fillVolume(center, () => 0, [])
    const ray = {
      start: { x: 0.25, y: 1.2, z: -10 },
      end: { x: 0.25, y: 1.2, z: 10 },
      age: 0, shooter: 1, scale: 1,
    }
    const cuts = { traces: [ray], blasts: [] }
    const layers = [1, 2].map(id => ({ id, age: 10, remaining: 8, volume: grid, cuts }))
    for (const [tick, edge, displaced] of [[0, 62, 67], [32, 31, 35], [62, 1, 6]]) {
      ray.age = tick / 64
      for (const he of [false, true]) {
        cuts.blasts = he ? [{ center, age: 42 / 64, targets: [1] }] : []
        const boundary = he ? displaced : edge
        for (const i of [boundary - 1, boundary]) {
          const x = 0.25 + i * 0.005
          if (obscured(layers, { ...ray.start, x }, { ...ray.end, x }) !== (i === boundary))
            throw Error('Smoke visibility mismatch at tunnel rim, tick ' + tick)
        }
      }
    }
    // Same grid faces and exact multiples of 20 cm as TestSmokeSightDirection.
    // Reversing the eyes must not move a sample to a neighbouring voxel.
    for (const [mode, z, x, near, far, tick, step] of [
      ['spread', 1.75, -1, -10, 10, 25, 1],
      ['blast', 2.75, -1.5, -10, 11, 9, -1],
      ['trace', 2.75, -3, -11, 10, 71, 1],
    ]) {
      const a = { x, y: 1.5, z: near }, b = { ...a, z: far }
      const extra = fillVolume({ ...center, z }, () => 0, [])
      for (const blocked of [false, true]) {
        const age = (tick + (blocked ? step : 0)) / 64
        const life = mode === 'spread' ? age : 10
        const events = {
          traces: mode === 'trace' ? [
            { ...ray, start: b, end: b, age: 0 },
            { ...ray, start: { ...a, z: -14 }, end: { ...a, z: 18 }, age },
          ] : [],
          blasts: mode === 'blast' ? [{ center, age, targets: [1, 2] }] : [],
        }
        const fields = [grid, extra].map((volume, i) => ({
          volume, id: i + 1, age: life, remaining: 18 - life, cuts: events,
        }))
        if (obscured(fields, a, b) !== blocked || obscured(fields, b, a) !== blocked)
          throw Error('Asymmetric smoke at ' + mode + ' time ' + age)
      }
    }
    const sim = practice(() => 0, [])
    const thrower = {
      motion: { lift: 0, velocity: { x: 0, z: 0 }, verticalSpeed: 0 },
      match: { weaponId: smoke, low: false },
    }
    sim.launch(thrower, [0, 0], 0, -1.39)
    let item = sim.advance(2)[0]
    if (!item || item.active || item.y <= 2) throw Error('High smoke detonated mid-air')
    let ticks = 128
    while (item && !item.active && ticks++ < 512) item = sim.advance(1 / 64)[0]
    if (!item?.active || item.remaining !== 18 || item.y !== 0.084 || item.vy) throw Error('Failed to settle')
    const sight = x => obscured([item], { x, y: 1.384, z: item.z - 10 }, { x, y: 1.384, z: item.z + 10 })
    if (sight(3.5)) throw Error('Instant full spread')
    sim.advance(1)
    if (sight(5.25) || !sight(3.5)) throw Error('Unexpected spread')
    const p = { x: 0, y: 1.4, z: item.z }
    if (!obscured([item], p, p) || obscured([item], { ...p, z: item.z + 5 }, { ...p, z: item.z + 8 }))
      throw Error('Occlusion did not use bounded segments')
    const start = { ...p, z: p.z - 10 },
      end = { ...p, z: p.z + 10 }
    sim.pierce(start, end, false)
    if (obscured([item], start, end) || !sight(2)) throw Error('Shot did not clear a bounded tunnel')
    sim.advance(1.75)
    if (!obscured([item], start, end) || item.cuts.traces.length) throw Error('Shot did not close')
    const behind = practiceEvents([item], [{ ...wall, x: 0, d: 0.2, w: 12, z: p.z - 5.5 }])
    behind.pierce(start, end, false)
    behind.blast({ ...p, z: p.z - 6 })
    if (behind.cuts.traces.length || behind.cuts.blasts.length) throw Error('Cut escaped through solid wall')
    const hit = practiceEvents([item], [])
    hit.blast(p)
    hit.advance(0.35)
    const disturbed = { ...item, cuts: hit.cuts }
    if (!hit.cuts.blasts.length || obscured([disturbed], start, end)) throw Error('Blast failed to displace smoke')
    hit.advance(5.5)
    if (hit.cuts.blasts.length || !obscured([disturbed], start, end)) throw Error('Blast failed to refill')
    sim.advance(14)
    if (sight(3.5) || !sight(1)) throw Error('Smoke should dissipate at the edges first')
    sim.advance(70 / 64)
    if (sight(0) || sim.advance(10 / 64).length) throw Error('Stale volume')
    thrower.match.shot = { alternate: true }
    thrower.match.weaponId = molotov
    sim.launch(thrower, [0, 0], 0, 1.31)
    sim.advance(0.4)
    thrower.match.weaponId = smoke
    sim.launch(thrower, [0, 0], 0, 1.31)
    const [cloud, other] = sim.advance(0.36)
    if (!cloud?.active || cloud.weapon !== smoke || other)
      throw Error('Fire was not extinguished on first contact')
    // Eight overlapping fields, with different horizontal offsets, span
    // more than 16 m. Verify every occupied texel in both RGBA layers.
    const plume = (id, x, y, z) => ({ id, floor: y, grid: fillVolume({ x, y, z }, () => y, []) })
    const group = Array.from({ length: 9 }, (_, i) => plume(i + 1, i * 0.9 - 0.2, 0, 0.5 * (i % 3)))
    const stacked = cluster(new Set([...group, plume(10, 2, 0.3, 0), plume(11, 36, 0, -2)]))
    if (stacked.length !== 4 || stacked[0].fields.length !== 8 || gridWidth(stacked[0]) !== 40)
      throw Error('Invalid smoke cluster')
    for (const batch of stacked) {
      verifyHull(batch.fields)
      const origin = new Vector3(),
        width = gridWidth(batch)
      const packed = atlas(batch, origin, width)
      if (batch.fields.length === 1) {
        if (packed !== batch.fields[0].grid.arrival) throw Error('Unneeded smoke copy')
        continue
      }
      let filled = 0
      for (const [n, field] of batch.fields.entries()) {
        for (let i = 0; i < field.grid.arrival.length; i++) {
          const value = field.grid.arrival[i]
          if (value === 255) continue
          const x = (i & 31) + 2 * (field.grid.origin.x - origin.x)
          const z = ((i >> 5) & 31) + 2 * (field.grid.origin.z - origin.z)
          const y = (i >> 10) + (n >= 4 ? 32 : 0)
          const offset = 4 * (x + width * (z + width * y)) + (n & 3)
          if (x < 0 || z < 0 || x >= width || z >= width || packed[offset] !== value)
            throw Error('Shifted arrival at ' + i)
          filled++
        }
      }
      if (packed.reduce((sum, byte) => sum + Number(byte < 255), 0) !== filled)
        throw Error('Stale cell in a packed field')
    }
    return { flight: ticks / 64, smokeLife, fields: gold.length, layers: stacked[0].fields.length }
  })
