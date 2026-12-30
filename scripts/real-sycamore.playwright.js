// Verify the library trees in world space, including the parts outside
// the primary camera that contribute to the glass and sun shadow passes.
;async (page) =>
  page.evaluate(async () => {
    const { libraryGrove } = await import('/src/real3d/libraryGrove.ts')
    const { roadMargin } = await import('/src/binhai3d/roads.ts')
    const T = await import('/scripts/graphics.mjs')
    const { readGroveLight } = await import('/src/real3d/groveLight.ts')
    const { shadowWind } = await import('/src/real3d/treeShade.ts')
    const scene = new T.Scene()
    const [{ scene: model }, maps, field] = await Promise.all([
      new T.GLTFLoader().loadAsync('/game/real/jacaranda.glb'),
      T.treeTextures(true),
      readGroveLight(new AbortController().signal),
    ])
    const footprint = { value: new T.Vector2(12.8, 189) }
    const { sites } = libraryGrove(scene, maps, model, footprint)
    const crowns = scene.getObjectsByProperty('name', 'library-leaves')
    const trees = scene.getObjectsByProperty('name', 'library-tree')
    scene.updateMatrixWorld(true)
    if (crowns.length !== 4 || trees.length !== 4 || sites.length !== 4) throw Error('Tree count')
    const bounds = [],
      clearances = []
    let leaves = 0,
      worstAngle = 0,
      worstReversed = 0
    // Test after fitting to the walls. A normal map can't repair a
    // flattened fork or a normal left behind by the clearance warp.
    function checkWood(geometry) {
      const { position, normal } = geometry.attributes
      const indices = geometry.index.array
      const a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3(),
        face = new T.Vector3()
      let area = 0,
        reversed = 0,
        angle = 0
      for (let i = 0; i < indices.length; i += 3) {
        const x = indices[i],
          y = indices[i + 1],
          z = indices[i + 2]
        a.fromBufferAttribute(position, x)
        b.fromBufferAttribute(position, y).sub(a)
        c.fromBufferAttribute(position, z).sub(a)
        face.crossVectors(b, c)
        const weight = face.length()
        if (!(weight > 1e-12)) throw Error('Collapsed branch triangle')
        a.fromBufferAttribute(normal, x)
          .add(b.fromBufferAttribute(normal, y))
          .add(c.fromBufferAttribute(normal, z))
        if (face.dot(a) < 0) reversed += weight
        angle += weight * face.angleTo(a)
        area += weight
      }
      worstAngle = Math.max(worstAngle, T.MathUtils.radToDeg(angle / area))
      worstReversed = Math.max(worstReversed, reversed / area)
      if (!(worstAngle < 15 && worstReversed < 0.01))
        throw Error('Branch normal mismatch ' + [worstAngle, worstReversed])
    }
    for (const tree of trees) {
      const { x, z } = tree.position
      const margin = roadMargin(x, z)
      clearances.push(margin)
      if (margin < 0.94) throw Error('Pit on road ' + margin)
      const mesh = tree.children[0]
      if (
        !mesh.isInstancedMesh ||
        !mesh.castShadow ||
        !mesh.receiveShadow ||
        mesh.customDepthMaterial.map !== mesh.material.map ||
        mesh.customDepthMaterial.alphaMap !== mesh.material.alphaMap
      )
        throw Error('Foliage depth')
      for (const [object, name] of [
        [tree, 'jacaranda'],
        [mesh, 'leaves'],
        [tree.getObjectByName('library-limbs'), 'limbs'],
      ]) {
        const m = object.material
        if (
          !m.userData.grove ||
          m.map !== maps[name] ||
          m.normalMap !== maps[name + 'Normal'] ||
          m.aoMap !== maps[name + 'Arm'] ||
          m.roughnessMap !== m.aoMap ||
          m.aoMap.format !== T.RGFormat ||
          m.normalMap.colorSpace !== T.NoColorSpace ||
          m.aoMap.colorSpace !== T.NoColorSpace ||
          m.map.colorSpace !== T.SRGBColorSpace
        )
          throw Error('Incorrect tree surface ' + name)
      }
      for (const wood of [tree, tree.getObjectByName('library-limbs')]) {
        checkWood(wood.geometry)
        const pos = wood.geometry.getAttribute('position')
        for (let j = 0; j < pos.count; j++) {
          const pt = new T.Vector3().fromBufferAttribute(pos, j).applyMatrix4(tree.matrixWorld)
          if (pt.z > -78.4 && Math.abs(pt.x) < 40.84) throw Error('Branch intersects masonry')
        }
      }
      const m = new T.Matrix4(),
        p = new T.Vector3(),
        box = new T.Box3()
      for (let k = 0; k < mesh.count; k++) {
        mesh.getMatrixAt(k, m)
        p.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld)
        box.expandByPoint(p)
        if (!Number.isFinite(p.length()) || p.y < 3.6) throw Error('Low branch or NaN')
        if (p.z > -78.6 && Math.abs(p.x) < 41.05) throw Error('Inside library ' + p.toArray())
        leaves++
      }
      bounds.push(
        box.min
          .toArray()
          .concat(box.max.toArray())
          .map((x) => x.toFixed(1))
          .join(','),
      )
    }
    if (leaves !== 4 * 15830) throw Error('missing instanced blades')
    // Exercise the final shader combination (sky volume, trunk normal
    // projection, shadow receiver and alpha-tested depth) on a small target.
    const { applySky } = await import('/src/real3d/irradiance.ts')
    const volume = new T.Data3DTexture(new Uint8Array([196, 128, 128, 255]), 1, 1, 1)
    volume.needsUpdate = true
    const texture = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)
    texture.needsUpdate = true
    const sunOffset = new T.Vector3(322, 269, 320)
    const wind = shadowWind(sunOffset).uniform
    for (const o of trees[0].children.concat(trees[0]))
      applySky(o.material, volume, true, texture, footprint, undefined, false, { field, wind })
    const r = new T.WebGLRenderer({ antialias: true }),
      camera = new T.PerspectiveCamera(52, 1, 0.1, 120)
    const sun = new T.DirectionalLight(0xffffff, 3)
    sun.target.position.set(-33, 6, -83)
    sun.position.copy(sun.target.position).addScaledVector(sunOffset.normalize(), 100)
    sun.castShadow = true
    sun.shadow.mapSize.set(128, 128)
    sun.shadow.camera.far = 190
    sun.shadow.camera.updateProjectionMatrix()
    scene.add(sun, sun.target)
    camera.position.set(-28, 4, -97)
    camera.lookAt(sun.target.position)
    r.setSize(128, 128)
    r.shadowMap.enabled = true
    const errors = []
    r.debug.onShaderError = (gl, program, v, f) =>
      errors.push(gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f))
    try {
      r.render(scene, camera)
      if (errors.length || r.info.render.calls < 3) throw Error('Grove shader ' + errors.join(' '))
    } finally {
      for (const group of [scene, model])
        group.traverse((o) => {
          o.geometry?.dispose()
          o.material?.dispose()
          o.customDepthMaterial?.dispose()
          if (o.isInstancedMesh) o.dispose()
        })
      sun.shadow.dispose()
      volume.dispose()
      texture.dispose()
      Object.values(maps).forEach((map) => map.dispose())
      field?.dispose()
      r.dispose()
    }
    return { trees: trees.length, leaves, worstAngle, worstReversed, bounds, clearances }
  })
