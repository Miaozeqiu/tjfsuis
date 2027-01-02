// Walk both ways through the three surveyed elevations. Exercise the same
// scene update as the game without submitting hundreds of identical frames.
;async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { facadeRange } = await import('/src/real3d/openings.ts')
    const { profileOf } = await import('/src/real3d/facadeLod.ts')
    const photo = await loadScene(false)
    const canvas = document.body.appendChild(document.createElement('canvas'))
    canvas.style.cssText = 'width:1024px;height:768px'
    const render = photo.render
    let renderer, world, eye
    photo.render = (r, scene, camera) => { renderer = r; world = scene; eye = camera }
    const game = start(canvas, document.createElement('canvas'), { paused: true, pins: [] }, true, undefined, photo, {
      place: photo.places.find(p => p.name === '阅新广场'), mode: 'walk', preset: null,
    })
    const saved = renderer.render
    const folding = ['library-clay', 'lotus-leaves', 'approach-privet'].map(name => {
      const geometry = world.getObjectByName(name)?.geometry
      if (!geometry?.attributes.foldPosition) throw Error('Missing projected detail ' + name)
      return { name, geometry }
    })
    const scene = ['tower', 'library', 'east'].map(region => {
      const key = 'surveyed-walls-' + region
      const far = world.children.find(o => o.userData.surface === key)
      const near = world.getObjectByName('recesses-' + key)
      const profiles = near.children.filter(part => profileOf(part.geometry))
      if (!profiles.length || far.castShadow) throw Error('Missing detail or duplicate shadow ' + region)
      const bounds = new T.Box3().setFromObject(far)
      return { region, far, near, profiles, bounds }
    })
    let captures = 0
    renderer.render = (s, camera) => {
      if (s !== world || !camera.isArrayCamera) return
      captures++
      for (const { name, geometry } of folding)
        if (geometry.drawRange.start !== 0) throw Error('Folded detail in shadow map ' + name)
      for (const { near, far, profiles } of scene) {
        if (!near.visible || far.visible || profiles.some(p => p.geometry.drawRange.count !== Infinity))
          throw Error('Shadow camera inherited the eye LOD')
      }
      renderer.shadowMap.needsUpdate = false
    }
    function sample(location, distance, fov = 72) {
      const { near, far, bounds } = location
      const centre = bounds.getCenter(new T.Vector3())
      eye.position.set(centre.x, centre.y, bounds.max.z + distance)
      eye.fov = fov
      eye.far = 1300
      eye.updateProjectionMatrix()
      eye.lookAt(centre)
      eye.updateMatrixWorld()
      render.call(photo, renderer, world, eye, false, undefined, true)
      const m = far.material, t = m.blendAlpha
      if (near.visible !== (t < 1) || far.visible !== (t > 0)) throw Error('Incomplete elevation')
      if (t > 0 && t < 1 && (m.blending !== T.CustomBlending || m.blendSrc !== T.ConstantAlphaFactor ||
        m.blendDst !== T.OneMinusConstantAlphaFactor || m.transparent || !m.depthWrite))
        throw Error('Dithered or transparent photo handoff')
      return t
    }
    // A skipped triangle must have two corners at exactly the same
    // point after applying the *actual* return offsets and current lens.
    function validate(profile) {
      const g = profile.geometry, { position: p, returnOffset: offset } = g.attributes
      const { eye, cells, table } = profileOf(g)
      if (cells.at(-1).end !== g.index.count || g.drawRange.count % 6)
        throw Error('Facade index alignment')
      const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
      function folded(point, i) {
        point.fromBufferAttribute(p, i)
        const code = offset.getX(i)
        const x = table ? table[code * 2] : code, z = table ? table[code * 2 + 1] : offset.getY(i)
        if ((point.x - eye.x) ** 2 + (point.y - eye.y) ** 2 + (point.z - eye.z) ** 2 <
            (x * x + z * z) * eye.w * eye.w) throw Error('Return dropped while still visible')
        point.x += x
        point.z += z
      }
      const ix = g.index.array
      for (let k = g.drawRange.count; k < ix.length; k += 3) {
        folded(a, ix[k])
        folded(b, ix[k + 1])
        folded(c, ix[k + 2])
        if (Math.min(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)) > 1e-12)
          throw Error('Nondegenerate triangle dropped')
      }
      return (ix.length - g.drawRange.count) / 3
    }
    // The last frame of the continuous fold and the smaller index range
    // must agree on every surviving corner, in the same winding order.
    function foldedDetail({ name, geometry: g }) {
      const { position, foldPosition } = g.attributes
      const ix = g.index.array, { start, count } = g.drawRange
      if (!start || !count || count >= start || start + count !== ix.length)
        throw Error('No far range ' + name)
      const a = new T.Vector3(), b = a.clone(), c = a.clone(), tmp = a.clone()
      const move = (p, i) => p.fromBufferAttribute(position, i).add(tmp.fromBufferAttribute(foldPosition, i))
      let j = start
      for (let i = 0; i < start; i += 3) {
        move(a, ix[i])
        move(b, ix[i + 1])
        move(c, ix[i + 2])
        if (Math.min(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)) < 1e-12) continue
        for (const p of [a, b, c])
          if (j >= ix.length || !(p.distanceToSquared(tmp.fromBufferAttribute(position, ix[j++])) < 1e-12))
            throw Error('Discontinuous triangle in ' + name + ' at ' + i)
      }
      if (j !== ix.length) throw Error('Unexpected far triangles ' + name)
      return { name, full: start / 3, folded: count / 3 }
    }
    try {
      renderer.shadowMap.needsUpdate = false
      const details = []
      for (const location of scene) {
        sample(location, 8)
        const range = facadeRange(eye, canvas.height)
        const weights = []
        let dropped = 0
        for (let i = 80; i <= 140; i++) {
          const t = sample(location, i * range / 100)
          if (i > 80 && (t < weights.at(-1) || t - weights.at(-1) > .07))
            throw Error('Discontinuous elevation ' + location.region)
          if (i === 92) for (const p of location.profiles) dropped += validate(p)
          weights.push(t)
        }
        if (!dropped || weights[0] !== 0 || weights.at(-1) !== 1) throw Error('No reduction ' + location.region)
        for (let i = 140; i >= 80; i -= 3)
          if (Math.abs(sample(location, i * range / 100) - weights[i - 80]) > 1e-6)
            throw Error('Return path changed the elevation')
        const distance = range * 1.36
        if (sample(location, distance) !== 1 || sample(location, distance, 25) !== 0)
          throw Error('Zoom did not restore trim')
        details.push({ region: location.region, dropped, blended: weights.filter(t => t > 0 && t < 1).length })
      }
      if (captures) throw Error('Changing elevation detail recaptured static sunlight')
      renderer.shadowMap.needsUpdate = true
      if (sample(scene[0], 1000) !== 1 || captures !== 1) throw Error('Full shadow or restoration failed')
      details.push(...folding.map(foldedDetail))
      return details
    } finally {
      renderer.render = saved
      game.dispose()
      canvas.remove()
    }
  })
}
