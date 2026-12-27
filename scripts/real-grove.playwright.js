// Run against the Vite dev server with WebGL2 enabled.
;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
    const { photoTrees } = await import('/src/real3d/trees.ts')
    const { daylightPass } = await import('/src/real3d/daylight.ts')
    const { scene: model } = await new GLTFLoader().loadAsync('/game/real/campus-trees.glb')
    const scene = new T.Scene()
    const trees = photoTrees(model, {})
    const site = { x: 0, z: 0, h: 8, width: 8, angle: 0, index: 0 }
    trees.plant(scene, [{ ...site, bloom: '#ffdedb' }])
    const camera = new T.PerspectiveCamera(55, 1, 0.1, 360)
    let bands = 0
    for (let d = 41; d <= 147; d += 0.5) {
      camera.position.set(0, 4, d)
      trees.update(camera, 0)
      const leaves = scene.children.filter((o) => o.name.startsWith('foliage-') && o.visible)
      const weights = leaves.map((o) => o.geometry.attributes.treeMask.getW(0))
      if (!weights.length || Math.abs(weights.reduce((s, w) => s + Math.abs(w), 0) - 1) > 1e-5)
        throw Error('Crown coverage ' + d)
      if (weights.length === 2) {
        if (weights[0] * weights[1] >= 0) throw Error('Overlapping coverage')
        bands++
      }
      if (scene.children.filter((o) => o.name.startsWith('bark-') && o.visible).length !== 1)
        throw Error('Duplicated trunk')
    }
    if (bands !== 66) throw Error('Transition samples ' + bands)
    trees.plant(scene, [{ ...site, willow: true }])
    camera.position.set(0, 4, 9)
    trees.update(camera, 1)
    const tips = scene.getObjectByName('willow-strands')
    const flowers = scene.getObjectByName('blossom-shoots-0')
    if (tips?.count !== 1 || flowers?.count !== 1) throw Error('Missing attached shoots')
    tips.geometry.computeBoundingBox()
    const box = tips.geometry.boundingBox
    if (box.min.y < 0.09 || box.min.y > 0.23 || box.max.y < 0.58) throw Error('Willow clearance')
    for (const o of [tips, flowers]) {
      const g = o.geometry
      if (!Array.from(g.attributes.position.array).every(Number.isFinite)) throw Error('Invalid shoots')
    }
    const renderer = new T.WebGLRenderer()
    renderer.setSize(193, 193)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    const pass = daylightPass()
    const stage = new T.Scene()
    const sun = new T.DirectionalLight(0xffffff, 4)
    sun.position.set(0, 0, -35)
    sun.castShadow = true
    const blocker = new T.Mesh(new T.BoxGeometry(4, 4, 0.3), new T.MeshBasicMaterial({ color: '#27323e' }))
    blocker.position.z = -7
    blocker.castShadow = true
    stage.add(sun, sun.target, blocker)
    stage.background = new T.Color('#27323e')
    camera.position.set(0, 0, 0)
    try {
      function sample(occluded) {
        blocker.visible = occluded
        pass.draw(renderer, stage, camera, sun)
        const gl = renderer.getContext(),
          pixel = new Uint8Array(4)
        gl.readPixels(96, 96, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        if (gl.getError() !== 0) throw Error('Sun shader')
        return pixel[0]
      }
      const open = sample(false),
        covered = sample(true)
      if (open - covered < 75) throw Error('Sun disc occlusion ' + open + ' ' + covered)
      return { bands, willowClearance: box.min.y * 8, open, covered }
    } finally {
      sun.shadow.dispose()
      blocker.geometry.dispose()
      blocker.material.dispose()
      pass.dispose()
      renderer.dispose()
      scene.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          o.material.dispose()
          o.dispose?.()
        }
      })
    }
  })
