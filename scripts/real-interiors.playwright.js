// One room behind two openings. Check the projection in WebGL, not just
// the group metadata: a swapped axis still produces a plausible photograph.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { furnishPanes, interiorShader } = await import('/src/real3d/interiors.ts')
    const { surface } = await import('/src/real3d/surfaces.ts')
    const { textureEdge } = await import('/src/real3d/textureLimits.ts')
    const file = 'binhai-rooms-v1.webp'
    const sheet = await new T.TextureLoader().loadAsync('/game/real/' + file)
    sheet.colorSpace = T.SRGBColorSpace
    if (
      sheet.image.width !== 2048 ||
      sheet.image.height !== 2048 ||
      textureEdge(file, false) !== 1024 ||
      textureEdge(file, true) !== 512
    )
      throw Error('Wrong room atlas or mobile budget')

    // The residence view draws both kinds of facade. In a mobile shader
    // with the sky volume at unit zero, a stale brickN binding aborts a draw.
    function facadeProgram(openings) {
      const map = new T.Texture()
      if (openings) map.userData.openings = []
      const wall = new T.Mesh(new T.PlaneGeometry(), new T.MeshLambertMaterial({ map }))
      wall.userData.surface = 'residence:wall'
      surface(wall, { main: sheet })
      const key = wall.material.customProgramCacheKey()
      wall.geometry.dispose()
      wall.material.dispose()
      map.dispose()
      return key
    }
    if (facadeProgram(true) === facadeProgram(false)) throw Error('Incompatible facade programs share a key')

    // Intentionally emit the right light first and insert a door, stair
    // slit and a light on the next floor. Repeat on all four elevations.
    for (const [nx, nz] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      const geometry = new T.BufferGeometry()
      const position = [],
        normal = [],
        room = []
      for (const [x, y, w, code, seed] of [
        [1.83, 0.94, 2.34, 0, 0.9],
        [0, 0.1, 2.1, -1, 0.2],
        [0, 0.94, 0.4, 0, 0.3],
        [-1.83, 0.94, 2.34, 0, 0.1],
        [-1.83, 4.89, 2.34, 0, 0.9],
      ]) {
        for (const [dx, dy] of [
          [-1, 0],
          [1, 0],
          [1, 1],
          [-1, 1],
        ]) {
          position.push(nz * (x + (dx * w) / 2), y + 2.18 * dy, -nx * (x + (dx * w) / 2))
          normal.push(nx, 0, nz)
          room.push(w, 2.18, seed, code)
        }
      }
      geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
      geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
      geometry.setAttribute('room', new T.Float32BufferAttribute(room, 4))
      for (const [use, kind] of [
        ['classroom', 0],
        ['library', 2],
        ['residence', 3],
      ]) {
        furnishPanes(geometry, use)
        const b = geometry.attributes.paneRoom
        const shift = kind === 3 ? 0 : 1.83
        for (let i = 0; i < 4; i++) {
          if (
            Math.abs(b.getX(i) - shift) > 0.001 ||
            Math.abs(b.getX(i + 12) + shift) > 0.001 ||
            b.getZ(i + 4) ||
            b.getZ(i + 8) ||
            b.getX(i + 16) ||
            Math.floor(b.getW(i + 12)) !== kind ||
            (kind !== 3 && (b.getW(i) !== b.getW(i + 12) || b.getZ(i) !== b.getZ(i + 12)))
          )
            throw Error('Incorrect room assignment ' + [nx, nz, use, i])
        }
      }
      geometry.dispose()
    }

    const renderer = new T.WebGLRenderer()
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
    const target = new T.WebGLRenderTarget(1, 1)
    const geometry = new T.PlaneGeometry(2, 2)
    const uniform = new T.Vector4()
    const material = new T.ShaderMaterial({
      uniforms: { roomAtlas: { value: sheet }, sampleRay: { value: uniform } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader:
        interiorShader +
        `
        uniform vec4 sampleRay;
        void main() {
          vec4 room = vec4(sampleRay.x,.94,7.68,.5);
          vec3 rgb = roomView(room,vec2(0.,sampleRay.y),sampleRay.zw,2.18,vec2(0.));
          gl_FragColor = vec4(1.65*sqrt(rgb),1.);
        }`,
    })
    const probe = new T.Mesh(geometry, material)
    probe.frustumCulled = false
    scene.add(probe)
    renderer.setRenderTarget(target)
    function look(from, x, y, depth, height = 2.03) {
      uniform.set(from, height - 2.03, (x - from) / depth, (y - height) / depth)
      renderer.render(scene, camera)
      const rgba = new Uint8Array(4)
      renderer.readRenderTargetPixels(target, 0, 0, 1, 1, rgba)
      return Array.from(rgba.slice(0, 3))
    }
    try {
      // Student faces -X. The two exterior windows lie at Y=0. A horizontal
      // look straight through them must land on the corridor, not the board.
      const board = look(-1.83, -3.84, 1.37, 3.2)
      const board2 = look(1.83, -3.84, 1.37, 3.2)
      const corridor = look(-1.83, 1.81, 1.45, 6.4)
      const rear = look(1.83, 3.84, 1.45, 1.12)
      const desk = look(-1.83, -1.08, 0.782, 1.04)
      const level = look(-1.83, -3.84, 1.37, 3.2, 1.37)
      const lectern = [
        look(-1.83, -3.193, 0.66, 4.6),
        look(-1.83, -3.53, 0.66, 4.055),
        look(-1.83, -3.27, 1.069, 4.28),
      ]
      const readings = { board, board2, corridor, rear, desk, level, lectern }
      if (
        renderer.getContext().getError() ||
        board.some((v, k) => Math.abs(v - board2[k]) > 3 || Math.abs(v - level[k]) > 3) ||
        board[1] <= board[0] ||
        board[1] > 105 ||
        corridor[0] < board[0] + 48 ||
        rear[0] < board[0] + 48 ||
        desk[2] < desk[0] + 48 ||
        lectern.some(([r, , b]) => r < b + 14)
      )
        throw Error('Room projection ' + JSON.stringify(readings))
      return readings
    } finally {
      renderer.setRenderTarget(null)
      material.dispose()
      geometry.dispose()
      sheet.dispose()
      target.dispose()
      renderer.dispose()
    }
  })
