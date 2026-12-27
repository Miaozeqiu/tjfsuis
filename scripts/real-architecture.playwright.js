// Exercise the actual tour, including the registration of physical windows
// and the off-screen reflection pass. Run through Vite on /game.
;async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { start } = await import('/src/binhai3d/tour.ts')
    const { loadScene } = await import('/src/real3d/index.ts')
    const { city } = await import('/src/machang3d/index.ts')
    const { clockFront } = await import('/src/machang3d/clockFront.ts')
    const { X, Z } = await import('/src/machang3d/projection.ts')
    const { raster, bakeHorizon, bakeSky } = await import('/src/real3d/irradiance.ts')
    const assert = (ok, message) => {
      if (!ok) throw Error(message)
    }
    function verifyLight() {
      const sun = new T.Vector3(-375, 108, 120)
      const floor = raster([], [])
      const horizon = bakeHorizon(floor, sun)
      const sky = bakeSky([], [], sun, floor, { binhai: true, horizon })
      try {
        const { data, width, height, depth } = sky.image
        const first = (depth - 1) * width * height * 4
        const probes = data.subarray(first)
        // Just north of the open square, a facade facing south receives
        // more light than one facing away. All four channels must survive.
        const j = 4 * (32 + width * (45 + 17))
        const [east, west, south, north] = probes.slice(j, j + 4)
        assert(
          south > north + 28 && east > 30 && west > 30,
          'Inverted ground-light field ' + [east, west, south, north],
        )
        assert(
          data[first - 4] === 0 && data[first - 3] === 128 && data[first - 2] === 128,
          'Ground tiles overwrote sky',
        )
        return { east, west, south, north }
      } finally {
        horizon.dispose()
        sky.dispose()
      }
    }
    function occupants(scene) {
      const found = []
      scene.traverse((o) => {
        if (
          o.isSkinnedMesh ||
          o.isBone ||
          /campus-walker|walker-shadow|companion-|plush-student|passenger/i.test(o.name)
        )
          found.push(o.name || o.type)
      })
      assert(!found.length, 'Unexpected people in real campus ' + found.join(', '))
      return found.length
    }
    function checkGlazing(scene) {
      scene.updateMatrixWorld(true)
      const columns = scene.getObjectByName('clock-colonnade')
      assert(
        columns?.isInstancedMesh && columns.count === 12 && columns.material.normalMap?.isTexture,
        'Incomplete clock colonnade',
      )
      const rings = columns.geometry.parameters.points
      const radiusAt = (y) => rings.reduce((a, b) => (Math.abs(a.y - y) < Math.abs(b.y - y) ? a : b)).x
      assert(radiusAt(0.2) > radiusAt(1.5) && radiusAt(1.5) > radiusAt(3.5), 'Missing column profile')
      const glass = scene.getObjectByName('clock-recessed-glass')
      assert(glass, 'Missing clock front glazing')
      const { position, room, normal } = glass.geometry.attributes
      const walls = scene.children.filter((o) => o.isMesh && ['stone', 'brick'].includes(o.userData.surface))
      assert(walls.length >= 2, 'Clock masonry missing')
      const ray = new T.Raycaster()
      ray.far = 1.86
      let arches = 0
      const counts = { front: 0, back: 0, west: 0, east: 0 }
      for (let i = 0; i < position.count; i += 4) {
        const centre = new T.Vector3()
          .fromBufferAttribute(position, i)
          .lerp(new T.Vector3().fromBufferAttribute(position, i + 2), 0.5)
        const n = new T.Vector3().fromBufferAttribute(normal, i)
        const { x, z } = centre
        const base = position.getY(i),
          depth = base < clockFront.shaft ? 0.26 : 0.207
        const offset = Math.abs(x - X(45))
        if (n.z < -0.99) {
          counts.front++
          const wall =
            clockFront.upper -
            (offset > 12
              ? clockFront.stairBay
              : base < clockFront.shaft
                ? clockFront.stepOut
                : offset < 5.79
                  ? 0.39
                  : 0)
          assert(Math.abs(z - wall - depth) < 0.001, 'North reveal ' + [x, base, z])
        } else if (n.z > 0.99) {
          counts.back++
          assert(Math.abs(z - Z(23.38) + depth) < 0.001, 'South reveal ' + [x, base, z])
        } else {
          counts[n.x > 0 ? 'east' : 'west']++
          const inner = n.x * (x - X(45)) < 0
          const plane = 16.59 + (inner ? depth : clockFront.wingWidth - depth)
          assert(Math.abs(offset - plane) < 0.001 && Math.abs(n.x) > 0.99, 'Wing reveal ' + [x, base, z])
        }
        centre.y = base + room.getY(i) * 0.4
        ray.set(centre.addScaledVector(n, depth + 0.61), n.clone().negate())
        assert(
          ray.intersectObjects([glass, ...walls], false)[0]?.object === glass,
          'Sealed window ' + [x, base, z],
        )
        const radius = room.getZ(i)
        if (radius > 0) {
          arches++
          ray.ray.origin.addScaledVector(new T.Vector3(n.z, 0, -n.x), radius * 0.92)
          ray.ray.origin.y = base + room.getY(i) - 0.065
          assert(ray.intersectObjects(walls, false)[0]?.distance < 0.617, 'Unclosed arch ' + [x, base, z])
        }
      }
      assert(
        counts.front === 32 &&
          counts.back === 57 &&
          counts.west === 21 &&
          counts.east === 21 &&
          arches === 55,
        'Opening schedule ' + JSON.stringify({ counts, arches }),
      )
      const uniforms = glass.material.uniforms
      assert(
        uniforms.mirrorMix.value > 0.72 && uniforms.reflectedCourt.value?.isTexture,
        'Inactive court reflection',
      )
      return {
        panes: position.count / 4,
        arches,
        counts,
        columns: columns.count,
        reflection: uniforms.mirrorMix.value,
      }
    }
    function checkMuseum(scene) {
      const glass = scene.getObjectByName('museum-recessed-glass')
      assert(glass, 'Missing museum glazing')
      const { position, normal, room, profile } = glass.geometry.attributes
      const masonry = scene.children.filter(
        (o) => o.isMesh && ['stone', 'brick'].includes(o.userData.surface),
      )
      const ray = new T.Raycaster()
      ray.far = 0.491
      let sixLights = 0
      for (let i = 0; i < position.count; i += 4) {
        // Look through the centre of the first light, clear of both the
        // central masonry mullion and the horizontal glazing bars.
        const n = new T.Vector3().fromBufferAttribute(normal, i)
        const p = new T.Vector3().fromBufferAttribute(position, i)
        const tangent = new T.Vector3(n.z, 0, -n.x)
        const lights = profile.getX(i)
        assert([3, 4, 6].includes(lights), 'Museum divisions ' + lights)
        if (lights === 6) sixLights++
        p.y += room.getY(i) * 0.428
        p.addScaledVector(n, 0.446)
        ray.set(p.clone().addScaledVector(tangent, room.getX(i) / (2 * lights)), n.clone().negate())
        const hit = ray.intersectObjects([glass, ...masonry], false)[0]
        assert(hit?.object === glass, 'Sealed museum light ' + p.toArray())
        ray.set(p.addScaledVector(tangent, -0.064), n.negate())
        const wall = ray.intersectObjects(masonry, false)[0]
        assert(wall && Math.abs(hit.distance - wall.distance - 0.236) < 0.001, 'Museum reveal ' + p.toArray())
      }
      assert(position.count === 101 * 4 && sixLights === 2, 'Museum window schedule ' + position.count)
      return { panes: position.count / 4, sixLights }
    }
    function checkWings(scene) {
      scene.updateMatrixWorld(true)
      const tower = scene.getObjectByName('recesses-surveyed-walls-tower')
      assert(tower?.visible, 'Missing main facade')
      const pieces = []
      scene.traverseVisible((o) => {
        if (o.isMesh) pieces.push(o)
      })
      const ray = new T.Raycaster()
      ray.far = 1.72
      const sample = (x, y, plane = 29) => {
        ray.set(new T.Vector3(x, y, plane + 1.2), new T.Vector3(0, 0, -1))
        const hit = ray.intersectObjects(pieces, false)[0]
        assert(hit, 'Wing facade gap ' + [x, y])
        return hit
      }
      let consoles = 0
      for (const side of [-1, 1]) {
        const x = side * 34
        assert(sample(x + 0.29, 20.05).object === tower.getObjectByName('glass'), 'Blocked arch')
        for (const d of [-8, -4, 4, 8]) {
          const u = x + d
          const top = sample(u, 19.917).point.z
          const stop = sample(u, 19.218).point.z
          const niche = sample(u + 0.56, 19.218).point.z
          assert(
            Math.abs(top - 29.59) < 0.002 && top - stop > 0.25 && stop - niche > 0.19,
            'Wing trim ' + [u, top, stop, niche],
          )
          assert(sample(u + 0.145, 2.391).object === tower.getObjectByName('glass'), 'Blocked sash ' + u)
          consoles++
        }
      }
      // W01. Four central panes and two narrow side lights share a
      // room. Check the actual view through both sides of every storey,
      // including the joint between the wing and the adjoining brick bay.
      let sidelights = 0
      const glass = tower.getObjectByName('glass')
      for (const x of [0, -34, 34]) {
        const z = x ? 29 : 10.36
        const base = x ? 5 : 9.705
        const step = x ? 3.65 : (34.2 - base) / 7
        for (const sign of [-1, 1]) {
          const u = x + sign * (x ? 2.172 : 2.245)
          for (let j = 0; j < (x ? 4 : 6); j++) {
            const y = base + (j + 0.56) * step
            const side = sample(u, y, z)
            const stone = sample(x + sign * 1.67, y, z)
            const middle = sample(x + sign * 0.31, y, z)
            assert(side.object === glass && Math.abs(z - side.point.z - 0.36) < 0.002, 'Sidelight ' + [u, y])
            assert(middle.object === glass && stone.point.z - side.point.z > 0.62, 'Mullion ' + [u, y])
            assert(
              sample(x + sign * 2.755, y, z).object === tower.getObjectByName('brick'),
              'Open joint ' + [u, y],
            )
            sidelights++
          }
        }
      }
      return { consoles, sidelights }
    }
    const drawn = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const results = { ground: verifyLight() }
    for (const machang of [false, true]) {
      const canvas = document.createElement('canvas')
      canvas.style.cssText = 'width:840px;height:540px;display:block'
      document.body.append(canvas)
      const photo = await loadScene(machang)
      let scene, renderer
      const render = photo.render
      photo.render = function (r, s, c) {
        scene = s
        renderer = r
        return render.call(photo, r, s, c)
      }
      const game = start(
        canvas,
        document.createElement('canvas'),
        { pins: [], paused: false },
        true,
        machang ? city : undefined,
        photo,
      )
      try {
        const place = game.plan().places.find((p) => p.name === (machang ? '钟楼' : '主楼'))
        const initial = occupants(scene)
        game.stand(place)
        await drawn()
        occupants(scene)
        if (machang) {
          game.see({
            ...place,
            at: [X(45) + 8.39, clockFront.upper - clockFront.stepOut],
            angle: 155,
            distance: 6,
            tilt: -9,
            elevation: 2.9,
            fov: 52,
          })
          await drawn()
          results.clock = checkGlazing(scene)
          results.museum = checkMuseum(scene)
        } else {
          game.see(photo.viewpoint(place, 'A18'))
          await drawn()
          results.wings = checkWings(scene)
        }
        const gl = renderer.getContext()
        assert(gl.getError() === gl.NO_ERROR && !gl.isContextLost(), 'WebGL error')
        results[machang ? 'machangdao' : 'binhai'] = { people: initial + occupants(scene) }
      } finally {
        game.dispose()
        canvas.remove()
      }
    }
    return results
  })
}
