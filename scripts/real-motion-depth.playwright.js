// Drive the actual depth transfer. Move actors through an occluder and
// include a second copy of a fine object inside the visibility container.
async page =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { landscapeShift } = await import('/src/real3d/shift.ts')
    const { landscapeBudget } = await import('/src/real3d/renderPolicy.ts')
    const renderer = new T.WebGLRenderer()
    const gl = renderer.getContext()
    if (!renderer.extensions.has('EXT_color_buffer_float')) {
      renderer.dispose()
      return { supported: false }
    }
    const w = 512,
      h = 320
    const world = new T.Scene()
    const camera = new T.PerspectiveCamera(67, w / h, 0.08, 640)
    const surface = new T.WebGLRenderTarget(w, h)
    const clip = new T.Group(),
      actors = new T.Group()
    clip.userData.walkingBatches = true
    world.add(clip, actors)
    const cube = new T.BoxGeometry()
    function box(parent, colour, x, z, width, name = '') {
      const mesh = new T.Mesh(cube, new T.MeshBasicMaterial({ color: colour }))
      mesh.name = name
      mesh.position.set(x, 0, z)
      mesh.scale.set(width, 1, 0.15)
      parent.add(mesh)
      return mesh
    }
    const column = box(world, 0x0000ff, 0, -2.2, 1.2)
    // A matte surface and a glossy one carry different alpha through
    // both capture and reprojection, even though neither blends.
    column.material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=0.356;')
    }
    const actor = box(actors, 0xff0000, -1.8, -3, 0.6)
    const net = box(clip, 0x00ff00, 0.3, -1.3, 0.077, 'basket-cord')
    const canopy = box(world, 0x00ff00, 1.06, -1.4, 0.08, 'south-fabric')
    const leaves = box(world, 0x00ff00, 0.85, -1.5, 0.1, 'foliage-2-lod0')
    const rails = [
      box(world, 0x00ff00, -0.25, -2.6, 0.08, 'lake-timber'),
      box(clip, 0x00ff00, 0.25, -2.6, 0.05, 'lake-timber'),
    ]
    for (const post of rails) {
      post.position.y = 0.7
      post.userData.live = 0
      post.onBeforeRender = (_, scene) => {
        if (scene.name !== 'LiveForeground') throw Error('Lakeside post was baked into a moving frame')
        post.userData.live++
      }
    }
    const hidden = box(clip, 0xff00ff, -0.86, -1.4, 0.2, 'arbour-leaves')
    hidden.visible = false
    const cache = landscapeShift()
    let pixels = new Uint8Array(w * h * 4)
    let full = 0,
      ticks = 0
    let now = 0
    const clock = Object.getOwnPropertyDescriptor(performance, 'now')
    Object.defineProperty(performance, 'now', { configurable: true, value: () => now })
    column.onBeforeRender = () => full++
    function draw(time, reuse, fast = false, busy = false, samples = 0) {
      ticks++
      const before = full
      camera.updateMatrixWorld()
      const lens = camera.projectionMatrix.clone(),
        inverse = camera.projectionMatrixInverse.clone()
      now = time
      if (cache.plan(renderer, world, camera, surface, landscapeBudget(fast, busy), time, samples) !== reuse)
        throw Error('Wrong visibility plan at ' + time)
      cache.draw(renderer, world, camera, actors, surface, fast)
      if (full - before !== Number(!reuse)) throw Error('Wrong capture count at ' + time)
      if (!camera.projectionMatrix.equals(lens) || !camera.projectionMatrixInverse.equals(inverse))
        throw Error('Overscan escaped at ' + time)
      if (
        !actors.visible ||
        actor.parent !== actors ||
        hidden.visible ||
        net.parent !== clip ||
        !net.visible ||
        !leaves.visible
      )
        throw Error('Visibility or hierarchy changed')
      renderer.readRenderTargetPixels(surface, 0, 0, surface.width, surface.height, pixels)
      if (gl.getError() || gl.isContextLost()) throw Error('Landscape transfer GL error')
    }
    function finish() {
      const a = pixels[(Math.floor(h / 2) * w + Math.floor(w / 2)) * 4 + 3]
      if (Math.abs(a - 91) > 1) throw Error('Lost the surface roughness on frame ' + ticks + ' / ' + a)
    }
    function expect(mesh, channel, label) {
      const p = mesh.position.clone().project(camera)
      const at = 4 * (Math.floor((p.x + 1) * 0.5 * w) + Math.floor(h * 0.5) * w)
      for (let i = 0; i < 3; i++)
        if ((i === channel ? 255 : 0) !== pixels[at + i]) throw Error(label + ' ' + pixels.slice(at, at + 4))
    }
    try {
      draw(0, false)
      finish()
      // Compare fully allocated targets. setSize() disposes the old
      // surface; its replacement isn't populated until the next draw.
      const resident = renderer.info.memory.textures
      expect(actor, 0, 'Initial actor')
      expect(net, 1, 'Initial net')
      expect(canopy, 1, 'Initial canopy')
      const was = actor.position.clone()
      camera.position.x += 0.08
      actor.position.x = 0
      net.position.x = -0.21
      canopy.position.x = -0.58
      leaves.position.x = 0.49
      draw(12, true)
      finish()
      if (rails.some(post => post.userData.live !== 2)) throw Error('Lost a lake railing on reuse')
      expect({ position: was }, -1, 'Ghost')
      expect(actor, 2, 'Player leaked through column')
      expect(net, 1, 'Stale instanced net')
      expect(canopy, 1, 'Stale canopy')
      expect(leaves, 1, 'Stale foliage')
      camera.position.x += 0.02
      draw(17, true)
      finish()
      expect(actor, 2, 'Player leaked through on second refresh')
      actor.position.z = -1
      camera.position.x += 0.05
      draw(23, false)
      expect(actor, 0, 'Actor behind old depth')
      cache.invalidate()
      draw(25, false, true)
      draw(32, true, true)
      draw(42, true, true)
      draw(49, true, true)
      draw(54, false, true)
      camera.position.x += 0.25
      draw(56, false, true)
      camera.rotateY(0.15)
      draw(64, false, true)
      camera.zoom = 1.3
      camera.updateProjectionMatrix()
      draw(72, false)
      draw(108, false)
      cache.invalidate()
      draw(118, false)
      renderer.shadowMap.needsUpdate = true
      draw(123, false)
      renderer.shadowMap.needsUpdate = false
      surface.setSize(490, 272)
      camera.aspect = 490 / 272
      camera.updateProjectionMatrix()
      draw(124, false)
      surface.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const offscreen = renderer.info.memory.textures
      cache.release()
      cache.release()
      if (renderer.info.memory.textures >= offscreen) throw Error('Background retained')
      draw(126, false)
      draw(139, true)
      if (renderer.info.memory.textures !== resident) throw Error('Retained textures after restoring size')
      // Follow a stationary turn, then reverse into the short side of
      // the guard band. The second turn still meets the angle limit.
      actor.position.set(1.3, 0, -3)
      camera.position.set(0, 0, 0)
      camera.rotation.set(0, 0, 0)
      camera.zoom = 1
      camera.updateProjectionMatrix()
      draw(200, false)
      expect(column, 2, 'Capture while turning right')
      camera.rotateY(-0.02)
      draw(210, true)
      expect(column, 2, 'Right turn')
      camera.rotateY(0.067)
      draw(221, false)
      expect(column, 2, 'Reversal')
      camera.rotateY(0.018)
      draw(230, true)
      expect(column, 2, 'Left turn')
      camera.rotateX(0.12)
      draw(238, false)
      if (renderer.info.memory.textures !== resident) throw Error('Turn accumulated extra buffers')
      // A ray just beyond the original edge of a post hits sky in
      // the old lens. After stepping forward the same ray hits stone.
      // Inspect the newly covered strip on both sides, away from AA.
      camera.position.set(0, 0, 0)
      camera.rotation.set(0, 0, 0)
      camera.near = 0.18
      camera.updateProjectionMatrix()
      column.position.z = -4.8
      column.scale.set(3.6, 1, 0.15)
      actor.position.set(0, 0, -6)
      net.position.x = -1.4
      leaves.position.x = 1.4
      canopy.position.x = 1.6
      cache.invalidate()
      draw(300, false, true)
      camera.position.z = -0.18
      draw(333, true, true)
      for (const sign of [-1, 1]) {
        const point = new T.Vector3(sign * 1.77, 0, -4.725)
        expect({ position: point }, 2, 'Missing foreground edge on approach')
      }
      draw(366, false, true)
      // Slow frames in balanced must age from the last actual draw.
      // At 40 Hz the third reuse would exceed both age and count.
      cache.invalidate()
      camera.position.z = 0
      draw(400, false, false, true)
      camera.position.z -= 0.136
      draw(425, true, false, true)
      camera.position.z -= 0.136
      draw(450, true, false, true)
      camera.position.z -= 0.136
      draw(475, false, false, true)
      camera.position.z -= 0.212
      draw(508, true, false, true)
      expect(actor, 2, 'Slow step uncovered the player behind the pillar')
      // A cropped straight capture has no fresh texels to the sides.
      // A reversal still inside the short distance must recapture.
      camera.position.z -= 0.182
      draw(541, false, false, true)
      camera.position.z += 0.065
      draw(557, false, false, true)
      camera.position.z += 0.215
      draw(590, false, false, true)
      camera.position.z -= 0.27
      draw(640, true, false, true)
      camera.position.z -= 0.01
      draw(643, false, false, true)
      // A 30 Hz turn through a 74-degree vertical lens must stay inside
      // the guard on both axes. A fresh turn in the other direction cannot.
      camera.rotation.set(-0.2, 0, 0, 'YXZ')
      camera.fov = 74
      camera.aspect = 16 / 9
      camera.updateProjectionMatrix()
      surface.setSize(960, 540)
      pixels = new Uint8Array(surface.width * surface.height * 4)
      camera.rotation.y -= 0.055
      draw(700, false, false, true)
      camera.rotation.y -= 0.055
      draw(733, true, false, true)
      camera.rotation.y += 0.12
      draw(766, false, false, true)
      // A small off-axis lens shift fits the padding, but changes the
      // sampling grid. Never borrow a frame from a different optical centre.
      camera.filmOffset = 0.04
      camera.updateProjectionMatrix()
      draw(778, false)
      draw(790, true)
      camera.filmOffset = 0
      camera.updateProjectionMatrix()
      draw(796, false)
      // Keep the lens, viewport and colour format unchanged. Only a
      // new coverage mode should interrupt this short run of reuse.
      const counts = format => gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)
      const supported = counts(gl.RGBA16F)
      const pair = [2, 4].find(n => supported.includes(n) && counts(gl.DEPTH_COMPONENT24).includes(n))
      if (pair) {
        const allocated = renderer.info.memory.textures
        draw(802, false, false, false, pair)
        draw(808, true, false, false, pair)
        draw(814, false)
        draw(820, true)
        if (renderer.info.memory.textures !== allocated) throw Error('Coverage switch retained textures')
      }
      return { ticks, full }
    } finally {
      if (clock) Object.defineProperty(performance, 'now', clock)
      else delete performance.now
      cache.dispose()
      renderer.setRenderTarget(null)
      surface.dispose()
      for (const item of [actor, net, leaves, hidden, column, canopy, ...rails]) item.material.dispose()
      cube.dispose()
      renderer.dispose()
    }
  })
