// Verify the library trees in world space, including the parts outside
// the primary camera that contribute to the glass and sun shadow passes.
;async (page) =>
  page.evaluate(async () => {
    const { libraryGrove } = await import('/src/real3d/libraryGrove.ts')
    const { roadMargin } = await import('/src/binhai3d/roads.ts')
    const T = await import('/node_modules/three/build/three.module.js')
    const scene = new T.Scene(),
      texture = new T.DataTexture(new Uint8Array([128, 154, 112, 255]), 1, 1)
    texture.needsUpdate = true
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
    const { scene: model } = await new GLTFLoader().loadAsync('/game/real/jacaranda.glb')
    const { sites } = libraryGrove(
      scene,
      {
        leaves: texture,
        alpha: texture,
        jacaranda: texture,
        jacarandaNormal: texture,
        bark: texture,
        barkNormal: texture,
      },
      model,
    )
    const crowns = scene.getObjectsByProperty('name', 'library-leaves')
    const trees = scene.getObjectsByProperty('name', 'library-tree')
    scene.updateMatrixWorld(true)
    if (crowns.length !== 4 || trees.length !== 4 || sites.length !== 4) throw Error('Tree count')
    const bounds = [],
      clearances = []
    let leaves = 0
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
      for (const wood of [tree, tree.getObjectByName('library-limbs')]) {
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
    for (const o of trees[0].children.concat(trees[0]))
      applySky(o.material, volume, true, texture, { value: new T.Vector2(32, 250) })
    const r = new T.WebGLRenderer({ antialias: true }),
      camera = new T.PerspectiveCamera(52, 1, 0.1, 120)
    const sun = new T.DirectionalLight(0xffffff, 3)
    sun.position.set(-28, 12, -94)
    sun.target.position.set(-33, 6, -83)
    sun.castShadow = true
    sun.shadow.mapSize.set(128, 128)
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
      r.dispose()
    }
    return { trees: trees.length, leaves, bounds, clearances }
  })
