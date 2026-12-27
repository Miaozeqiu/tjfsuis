// Exercise the actual HDR file, both basins and the complete front garden
// under Vite. Changing the sky or moving a fountain bowl should break the
// corresponding geometric check rather than leave a detached reflection.
;async (page) =>
  page.evaluate(async () => {
    const { loadScene } = await import('/src/real3d/index.ts')
    const { Model } = await import('/src/binhai3d/model.ts')
    const { fountain } = await import('/src/machang3d/fountain.ts')
    const { addWater } = await import('/src/binhai3d/water.ts')
    const photo = await loadScene(false)
    const campus = new Model(true, photo.windows)
    const garden = new Model(true, { hedge() {} })
    const classic = new Model()
    const sky = photo.windows.sky
    campus.scene.environment = sky
    const water = addWater(campus.scene, true)
    try {
      // RGB half-floats are nonnegative here. Look up the brightest red
      // sample above the horizon without converting the entire file.
      const { data, width, height } = sky.image
      let peak = 0
      for (let i = 4; i < 2 * width * height; i += 4) if (data[i] > data[peak]) peak = i
      const actual = (((peak / 4) % width) + 0.5) * (2 * Math.PI / width) - Math.PI
      const direction = Math.atan2(photo.sunOffset.z, photo.sunOffset.x)
      const error = Math.abs(Math.atan2(Math.sin(actual - direction), Math.cos(actual - direction)))
      if (error > (2 * Math.PI) / width) throw Error('Sky bearing ' + error)
      const lake = campus.scene.getObjectByName('campus-water')
      if (lake.material.uniforms.lakeSky.value !== sky) throw Error('Lake and sky diverged')

      fountain(garden)
      fountain(classic)
      const { contains } = await import('/src/binhai3d/footprint.ts')
      const [pool] = garden.obstacles
      const [west] = garden.obstacles.filter(o => o.yaw)
      const common = obstacles => obstacles.filter(o => Math.abs(o.x - pool.x + 10.3) > .01 && !o.yaw)
      if (garden.obstacles.length !== classic.obstacles.length ||
        JSON.stringify(common(garden.obstacles)) !== JSON.stringify(common(classic.obstacles)))
        throw Error('Fountain or axial paths changed')
      for (const [dx,dz] of [[-10.24,-1.83],[-12.9,-3.47],[-15.57,-5.1]])
        if (!west || !contains(west,pool.x+dx,pool.z+dz)) throw Error('Displaced west hedge')
      if (contains(west,pool.x-13.38,pool.z-7.06,.55)) throw Error('Walking viewpoint blocked')
      const jets = garden.scene.getObjectByName('clock-court-spray')
      const { pulse, origin } = jets.geometry.attributes
      let worst = 0
      const streams = new Set()
      for (let i = 0; i < jets.count; i++) {
        const time = pulse.getX(i)
        const heightAt = (t) => origin.getY(i) + t * (pulse.getY(i) - 4.905 * t)
        const radius = Math.hypot(origin.getZ(i), origin.getW(i))
        const upper = radius < 0.75
        const side = Math.sign(origin.getX(i))
        streams.add(upper ? (side ? 'side-' + side : 'crown') : side)
        if (!upper) {
          const crossing = (time * (side ? 0.76 : 1.63)) / radius
          if (heightAt(crossing) < (side ? 1.235 : 1.502)) throw Error('Bowl clipped ' + i)
        }
        worst = Math.max(worst, Math.abs(heightAt(time) - (upper ? (side ? 1.21 : 2.445) : 0.501)))
      }
      if (streams.size !== 6 || !(worst < 0.00001)) throw Error('Bad landing ' + worst)
      return { bearingDegrees: error * 180 / Math.PI, jets: jets.count, maxLandingError: worst }
    } finally {
      water.dispose()
      garden.dispose()
      classic.dispose()
      campus.dispose()
      photo.dispose()
    }
  })
