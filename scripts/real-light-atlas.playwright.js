// Test the shipped files through the real WebGL filters, including the
// page lookup, coverage, lobe ordering and coarse/fine reflection handoff.
async page => page.evaluate(async () => {
  const { readLightAtlas, attachAtlas, surfaceAtlas, movingAtlas, reflectionAtlas, panelAtlas, unwrapPanels } =
    await import('/src/real3d/lightAtlas.ts')
  const T = await import('/scripts/graphics.mjs')
  const assert = (ok, why) => { if (!ok) throw Error(why) }
  const renderer = new T.WebGLRenderer()
  const errors = []
  renderer.debug.onShaderError = (gl, program, v, f) =>
    errors.push(gl.getShaderInfoLog(v), gl.getShaderInfoLog(f))
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const square = new T.PlaneGeometry(2, 2)
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const blank = new Uint8Array(224 * 256 * 19 * 4)
  blank[0] = 201
  blank[blank.length - 1] = 119
  const sky = new T.Data3DTexture(blank, 224, 256, 19)
  sky.needsUpdate = true
  const samples = {}
  try {
    for (const machang of [false, true]) {
      const data = await readLightAtlas(machang, new AbortController().signal)
      const field = attachAtlas(data, sky)
      assert(data[0] === 201 && data[blank.length - 1] === 119 && field.image.depth <= 256, 'Sky pages overwritten')
      const uniforms = {
        skyVolume: { value: field },
        p: { value: new T.Vector3() },
        n: { value: new T.Vector3() },
        mode: { value: 0 },
      }
      const shader = new T.ShaderMaterial({
        uniforms,
        vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'uniform highp sampler3D skyVolume; uniform vec3 p,n; uniform int mode;\n' +
          surfaceAtlas + movingAtlas + panelAtlas + reflectionAtlas(!machang) + `
          void main(){
            if(mode==0){
              float sun;
              vec4 s=readSurfaceLight(p,n,n,sun);
              gl_FragColor=vec4(s.r,s.b,sun,s.a);
            }else if(mode==1){
              vec2 area=(p.xz+vec2(280.,768.))/vec2(560.,1024.);
              gl_FragColor=vec4(readMovingLight(area,p.y,n),1.);
            }else if(mode==3){
              float sun;
              gl_FragColor=readPanelLight(p.xy,sun);
            }else gl_FragColor=localEnvironment(p,n,.32);
          }`,
      })
      const plane = new T.Mesh(square, shader)
      plane.frustumCulled = false
      function probe(x, y, z, mode = 0, n = [0, 1, 0]) {
        uniforms.p.value.set(x, y, z)
        uniforms.n.value.set(...n).normalize()
        uniforms.mode.value = mode
        renderer.setRenderTarget(target)
        renderer.render(plane, camera)
        const pixel = new Uint8Array(4)
        renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel)
        assert(!errors.length && !renderer.getContext().getError(), 'Atlas shader ' + errors.join(' '))
        return Array.from(pixel)
      }
      try {
        if (machang) {
          const clock = samples.clock = probe(-58.63, .138, -375.47)
          assert(clock[3] > 245 && clock[1] > clock[0] && clock[0] > 60, 'Clock court ' + clock)
          continue
        }
        const open = samples.open = probe(0, .095, 66)
        const porch = samples.porch = probe(0, 1.15, 14)
        assert(open[3] > 245 && open[2] > 245 && open[1] > open[0] + 24, 'Square lost daylight ' + open)
        // Follow the sun back to the paving from the two former roof
        // rows. Avoid the fixed vine beams, allowing filtered tree shade.
        const aisles = samples.aisles = []
        for (const [x, dz] of [[27.7, 2.575], [-27.7, 2.075]]) {
          for (let i = 0; i < 7; i++) {
            const tile = probe(x - dz * 322 / 320, .095, 41.6 + 3.1 * i - dz)
            assert(tile[3] > 245 && tile[2] > 200, 'Stale canopy shadow ' + [x, i, tile])
            aisles.push(tile[2])
          }
        }
        assert(aisles.reduce((a, b) => a + b) > 240 * aisles.length, 'Shaded square aisles ' + aisles)
        // The low key reaches under the portico, but the sky is still
        // occluded. The two east columns shade separate points at z=14.
        assert(porch[3] > 245 && porch[2] > 245 && porch[0] > 30 && porch[1] < open[1] * .7, 'Portico ' + porch)
        const { mainPorch } = await import('/src/binhai3d/details.ts')
        const { width, depth } = mainPorch(true)
        const shadowOffset = (9 + depth - .91 - 14) * 322 / 320
        for (const inset of [.9, 2.33]) {
          const shade = probe(width / 2 - inset - shadowOffset, 1.15, 14)
          assert(shade[3] > 245 && shade[2] < 8 && shade[0] > 30 && shade[1] < open[1] * .7,
            'Column light leak ' + shade)
        }
        const court = samples.court = probe(-83, .03, 38)
        const vestibule = samples.vestibule = probe(-14, .1, -250)
        // The diagonal shaft reaches the paving beside the raised threshold.
        const entrance = samples.entrance = probe(-14, .025, -252)
        assert(entrance[3] > 245 && entrance[2] > 245, 'Doorway lost direct sun ' + entrance)
        assert(court[3] > 245 && court[2] > 245 && court[1] > court[0], 'History court in shade ' + court)
        assert(vestibule[3] > 245 && vestibule[2] < 8 && vestibule[1] < court[1] * .5,
          'Missing dining porch shade ' + vestibule)
        const lamp = samples.lamp = probe(0, 1.14, 4)
        const aisle = samples.aisle = probe(0, 1.14, 0)
        assert(lamp[3] > 245 && aisle[3] > 245 && lamp[2] < 8 && lamp[0] > aisle[0] + 30 && lamp[0] > lamp[1],
          'Lobby lamp positions or floor height ' + [lamp, aisle])
        // Exercise the actual geometry builder. All 24 strips on either
        // column need dedicated texels, even where the world axis changes.
        const { Model } = await import('/src/binhai3d/model.ts')
        const { mainLobby } = await import('/src/binhai3d/lobby.ts')
        // Use the detailed lobby's continuous cladding, as in collect.mjs.
        // No other building or exterior texture is needed for these panels.
        const model = new Model(true, { elevations: {} })
        try {
          mainLobby(model)
          model.finish()
          const wall = model.scene.children.find(o => o.userData.surface === 'veined-marble').geometry
          assert(unwrapPanels(wall), 'Lobby panel UVs')
          const uv = wall.getAttribute('campusPanel')
          const pos = wall.getAttribute('position')
          const centres = new Set()
          let strips = 0
          const grain = wall.getAttribute('uv')
          for (let i = 0; i < pos.count; i += 4) {
            const x = (uv.getX(i) + uv.getX(i + 2)) / 2
            const y = (uv.getY(i) + uv.getY(i + 2)) / 2
            const pixel = probe(x, y, 0, 3)
            assert(pixel[3] === 255 && pixel[0] > 10, 'Unlit panel ' + i / 4 + ' ' + pixel)
            centres.add(x + ',' + y)
            if (Math.hypot(pos.getX(i) - pos.getX(i + 1), pos.getZ(i) - pos.getZ(i + 1)) < .23) {
              assert(Math.abs(grain.getX(i) - (strips % 24) / 12) < .001, 'Broken column grain')
              strips++
            }
          }
          samples.strips = strips
          assert(centres.size === pos.count / 4 && strips === 48, 'Shared lobby UVs')
          const { lobbyLighting } = await import('/src/real3d/irradiance.ts')
          const floor = model.scene.getObjectByName('main-lobby-floor')
          const original = floor.material
          const horizon = new T.DataTexture()
          const lighting = lobbyLighting(model.scene, uniforms.skyVolume, horizon, { value: new T.Vector2() })
          try {
            lighting.enable(true)
            assert(!floor.material.map, 'Unused lit floor allocated a texture')
            floor.material.onBeforeRender()
            const albedo = floor.material.map
            assert(albedo && albedo !== original.map, 'Reused painted lighting')
            // Both spots sit on one tile. Neither the walk fallback nor
            // the lit material may contain a fixed lamp reflection.
            for (const map of [original.map, albedo]) {
              const canvas = map.image, ctx = canvas.getContext('2d')
              const tile = x => ctx.getImageData((x + 10) * canvas.width / 20, 5.5 * canvas.height / 17, 1, 1).data
              // The unlit fallback includes a broad ambient colour wash.
              // Allow its gentle gradient and canvas dithering, but no
              // sharp ring at the old lamp position. Lit albedo stays flat.
              const reference = tile(1.42), tolerance = map === albedo ? 0 : 4
              for (const x of [1.78, 1.93]) {
                const color = tile(x)
                assert(color.every((v, i) => Math.abs(v - reference[i]) <= tolerance), 'Fixed highlight on the lobby floor')
              }
            }
            lighting.enable(false)
            assert(floor.material === original, 'Lost original floor on exit')
          } finally {
            lighting.dispose()
            horizon.dispose()
          }
        } finally {
          model.dispose()
        }
        assert(probe(0, .9, 66)[3] === 0 && probe(300, 0, 0)[3] === 0, 'Light projected into free space')
        const outside = samples.outside = probe(0, 1.8, 66, 1)
        const shelter = samples.shelter = probe(0, 1.8, 13, 1)
        const facing = probe(0, 1.8, 13, 1, [0, 0, 1])
        const away = probe(0, 1.8, 13, 1, [0, 0, -1])
        assert(outside[1] > shelter[1] + 40 && facing[1] > away[1] + 12, 'Incorrect ambient lobes')
        const reflection = x => probe(x, 1.85, 48, 2, [.4, .87, -.2])
        const a = reflection(-48.01), b = reflection(-47.99)
        assert(a[3] > 24 && a[1] > 20 && a.every((v, i) => Math.abs(v - b[i]) < 4), 'Reflection seam ' + [a, b])
        uniforms.skyVolume.value = sky
        assert(probe(0, .095, 66)[3] === 0, 'Walk read a match chart')
      } finally {
        shader.dispose()
        field.dispose()
      }
    }
    return samples
  } finally {
    sky.dispose()
    target.dispose()
    square.dispose()
    renderer.dispose()
  }
})
