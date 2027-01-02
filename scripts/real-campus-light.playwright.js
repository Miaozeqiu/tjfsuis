// A wall on one side must not occlude the opposite lobe. A constant
// foreground patch should follow the campus exposure without influencing it.
async page => page.evaluate(async () => {
  const { campusSky, readCampusSky, skyFileBytes, skyMagic } = await import('/src/real3d/irradiance.ts')
  const { daylightPass } = await import('/src/real3d/daylight.ts')
  const module = performance.getEntriesByType('resource').find(e => /\/three\.js(\?|$)/.test(e.name))
  const T = await import(module.name)
  const assert = (ok, why) => { if (!ok) throw Error(why) }
  const wall = [{ x: 10, z: 2, w: 5, d: 44, h: 20 }]
  const sun = new T.DirectionalLight()
  sun.position.set(220, 265, 0)
  const page = await readCampusSky(new AbortController().signal)
  assert(page?.length === skyFileBytes && new DataView(page.buffer).getUint32(0, true) === skyMagic, 'Missing Binhai sky')
  const { horizon, volume, key, cached } = campusSky(wall, [], sun.position, true, page)
  assert(!cached, 'Accepted the campus bake for a different street')
  // Reuse the downloaded buffer as a synthetic file for this fixture.
  new DataView(page.buffer).setUint32(4, key, true)
  page.set(horizon.image.data, 8)
  page.set(volume.image.data, 8 + horizon.image.data.length)
  const valid = campusSky(wall, [], sun.position, true, page)
  assert(valid.cached && valid.horizon.image.data.buffer === page.buffer && valid.volume.image.data.buffer === page.buffer &&
    valid.horizon.image.data.byteOffset === 8 && valid.volume.image.data.byteOffset === 8 + horizon.image.data.length,
    'Sky fields were not read in place')
  valid.horizon.dispose()
  valid.volume.dispose()
  for (const [blocks, light, bytes] of [
    [[], sun.position, page],
    [wall, new T.Vector3(-220, 265, 0), page],
    [wall, sun.position, page.subarray(0, -1)],
    [wall, sun.position, undefined],
  ]) {
    const fallback = campusSky(blocks, [], light, true, bytes)
    assert(!fallback.cached && fallback.volume.image.data.length === volume.image.data.length, 'Stale or incomplete sky')
    fallback.horizon.dispose()
    fallback.volume.dispose()
  }
  const { data, width, height: rows, depth } = volume.image
  const stride = 4 * width * rows
  const at = stride + 4 * (112 + 192 * width)
  const sides = at + stride * ((depth - 1) / 2)
  const east = data[sides] + data[sides + 1] - 128
  const west = data[sides] - data[sides + 1] + 128
  const floor = data[at + 1]
  volume.dispose()
  horizon.dispose()
  assert(east > 150 && west < 5 && floor > 220, 'Incorrect probe axes ' + [east, west, floor])

  const renderer = new T.WebGLRenderer()
  document.body.append(renderer.domElement)
  const gl = renderer.getContext()
  const errors = []
  renderer.debug.onShaderError = (gl, program, v, f) =>
    errors.push(gl.getShaderInfoLog(v), gl.getShaderInfoLog(f))
  const camera = new T.PerspectiveCamera(55, 2, 0.18, 620)
  const scene = new T.Scene()
  const surface = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshBasicMaterial())
  surface.position.z = -4
  scene.add(surface, sun, sun.target)
  const gear = new T.DataTexture(new Uint8Array([46, 46, 46, 255]), 1, 1)
  const near = new T.DataTexture(new Uint8Array([128, 0, 0, 255]), 1, 1)
  gear.needsUpdate = near.needsUpdate = true
  const layer = { colour: gear, depth: near, projection: new T.Vector3(0.35, 0.99, 190), detail: 0, focus: 0 }
  const pixel = () => {
    const rgba = new Uint8Array(4)
    gl.readPixels(gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
    assert(!errors.length && !gl.getError() && !gl.isContextLost(), 'Lighting shader ' + errors.join(' '))
    return rgba[1]
  }
  const results = []
  try {
    for (const width of [800, 396]) {
      renderer.setSize(width, 148)
      const pass = daylightPass(true)
      const hdr = width >= 700 && renderer.extensions.has('EXT_color_buffer_float')
      const take = (x, luminance) => {
        surface.material.color.setScalar(luminance)
        camera.position.x = x
        pass.draw(renderer, scene, camera, sun)
        const map = pixel()
        pass.compose(renderer, layer)
        return [map, pixel()]
      }
      try {
        const [map, patch] = take(0, 46 / 255)
        assert(Math.abs(map - patch) <= 2 && patch > 70, 'Mismatched transfer ' + [map, patch])
        const [, bright] = take(9, 0.85)
        const [shade, start] = take(9.1, 0.028)
        assert(start === bright && shade + 30 < start, 'Exposure popped on entry ' + [bright, start, shade])
        const steps = [start]
        for (let frame = 0; frame < 24; frame++) {
          if (!pass.adapt(1 / 30)) break
          pass.recompose(renderer)
          const sample = pixel()
          assert(sample >= steps.at(-1) && sample - steps.at(-1) <= 8, 'Exposure step ' + [steps.at(-1), sample])
          steps.push(sample)
        }
        const last = steps.at(-1)
        assert(!pass.adapt(1 / 30), 'Idle exposure kept scheduling frames')
        if (hdr) assert(bright + 12 < last && bright < patch && last > patch, 'No HDR adaptation ' + steps)
        else assert(last === patch && steps.length === 1, 'Unstable SDR fallback')
        // A foreground-only redraw and a camera cut must agree with a fresh
        // frame. The bright test patch was never part of the measured scene.
        const [, settled] = take(25, 0.028)
        assert(last === settled, 'Foreground entered the meter ' + [last, settled])
        results.push({ width, hdr, map, patch, bright, settled, frames: steps.length - 1 })
      } finally {
        pass.dispose()
      }
    }
    return { east, west, floor, results }
  } finally {
    gear.dispose()
    near.dispose()
    surface.geometry.dispose()
    surface.material.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
})
