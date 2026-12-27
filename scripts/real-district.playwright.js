// Check the Binhai aerial reconstruction on the Vite server.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { district } = await import('/src/real3d/district.ts')
    const scene = new T.Scene()
    const tex = new T.Texture()
    district(scene, tex, tex, new T.Vector3(-361, 187, -63), tex)
    const groups = scene.children.filter((m) => m.name.startsWith('binhai-district-'))
    const ground = scene.getObjectByName('xuefu-residential-ground')
    const a = new T.Matrix4()
    const materials = new Set()
    let northernBlocks = 0
    let units = 0,
      shops = 0,
      tall = 0,
      layers = 0
    for (const mesh of groups) {
      materials.add(mesh.material)
      if (!mesh.isInstancedMesh || mesh.castShadow || !isFinite(mesh.boundingSphere.radius))
        throw Error(mesh.name)
      const facade = mesh.geometry.getAttribute('front')
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, a)
        const x = a.elements[12],
          y = a.elements[13],
          z = a.elements[14]
        if (!a.elements.every(Number.isFinite) || a.determinant() <= 0) throw Error('Invalid part')
        if (x > -260 && x < 255 && z > -745 && z < 280) throw Error('Campus intrusion')
        if (x > -250 && x < 230 && z > 288 && z < 735 && y > 30) throw Error('Xuefu tower wall')
        if (z < -900 && x > -300 && x < 1300 && facade.getW(i) >= 0) {
          if (facade.getZ(i) > 3 || z < -1130) throw Error('Basin obstructed')
          northernBlocks++
        }
        if (facade.getW(i) === 3 && z === 314) shops++
        if (x === 331 && z === 180 && facade.getZ(i) === 14) tall++
        if (Math.hypot(x, z) > 1800) layers++
        units++
      }
    }
    if (!ground || materials.size !== 1 || groups.length > 50 || shops !== 16 || !tall || layers < 300)
      throw Error(JSON.stringify({ shops, tall, layers, groups: groups.length }))
    const map = ground.material.map.image
    const ctx = map.getContext('2d')
    const sample = (x, z) =>
      ctx.getImageData(((x + 995) / 1241) * map.width, ((z - 286) / 554) * map.height, 1, 1).data
    // The strip between the two carriageways is planted, with a gap at the crossing.
    const [r, g] = sample(-134, 420)
    if (g <= r || sample(-134, 580)[2] < 70) throw Error('Median or street crossing')
    const outskirts = scene.getObjectByName('binhai-outskirts')
    const canvas = outskirts.material.map.image
    const pixels = canvas
      .getContext('2d')
      .getImageData(canvas.width / 2, 0, canvas.width * 0.19, canvas.height * 0.31).data
    let wet = 0
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] < 110) wet++
    const fraction = (wet * 4) / pixels.length
    if (northernBlocks < 15 || fraction < 0.2 || fraction > 0.87)
      throw Error(JSON.stringify({ northernBlocks, fraction }))
    const belt = scene.getObjectByName('binhai-northern-windbreaks')
    const topo = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    for (let i = 0; i < belt.count; i++) {
      belt.getMatrixAt(i, a)
      const x = a.elements[12],
        z = a.elements[14]
      const col = Math.floor((x / 6300 + 0.5) * canvas.width),
        row = Math.floor((z / 6300 + 0.5) * canvas.height)
      if (
        z > -800 ||
        !a.elements.every(Number.isFinite) ||
        (z < -1130 && topo[(row * canvas.width + col) * 4 + 3] < 225)
      )
        throw Error('Tree outside levee ' + [x, z])
    }
    belt.geometry.dispose()
    belt.material.dispose()
    belt.dispose()
    outskirts.geometry.dispose()
    outskirts.material.map.dispose()
    outskirts.material.dispose()
    ground.geometry.dispose()
    ground.material.map.dispose()
    ground.material.dispose()
    for (const m of groups) {
      m.geometry.dispose()
      m.dispose()
    }
    for (const m of materials) {
      m.map.dispose()
      m.dispose()
    }
    tex.dispose()
    return { trees: belt.count, groups: groups.length, units, shops, tall, layers, northernBlocks, fraction }
  })
