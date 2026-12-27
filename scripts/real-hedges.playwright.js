;async (page) =>
  page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { clippedHedges } = await import('/src/real3d/hedges.ts')
    const scene = new T.Scene()
    const hedges = clippedHedges(new T.Texture())
    hedges.add(-46, 112, 1.67, 0.88, 2.71, 0.554)
    hedges.add(48, 62, 1.63, 0.77, 42)
    hedges.add(40, 150, 3.37, 0.37, 0.47, 0, false, 0.45)
    hedges.finish(scene)
    const core = scene.children.filter((o) => o.name === 'hedge-core')
    if (core.reduce((n, m) => n + m.count, 0) !== 49 || core.some((o) => !o.castShadow))
      throw Error('Incomplete hedge or missing shadow')
    const camera = new T.PerspectiveCamera()
    const [leaves, fringe] = scene.children.filter((o) => o.name === 'hedge-shoots')
    const pose = new T.Matrix4()
    function at(x, y, z, count) {
      camera.position.set(x, y, z)
      hedges.update(camera)
      if (leaves.count !== count) throw Error('Unexpected shoot count: ' + leaves.count)
      if (count) leaves.getMatrixAt(0, pose)
      return pose
    }
    const height = at(-46, 1.6, 112, 3).elements[5]
    if (!(at(-46, 20, 112, 3).elements[5] < height)) throw Error('Missing distance transition')
    at(-46, 32, 112, 0)
    if (fringe.count !== 3) throw Error('Premature removal of leaf fringe')
    at(-46, 46, 112, 0)
    if (fringe.count) throw Error('Distant foliage is still active')
    if (!core.every((o) => o.visible)) throw Error('Missing distant foliage')
    if (Math.abs(at(40, 1, 150, 4).elements[13] - 0.45) > 0.001) throw Error('Recessed planter')
    const pos = leaves.geometry.attributes.position
    const normal = leaves.geometry.attributes.normal
    const faces = new Set()
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0 || !Number.isFinite(normal.getY(i))) throw Error('Invalid sprig')
      if (pos.getY(i) > 1) faces.add('top')
      if (pos.getX(i) > 0.47) faces.add('right')
      if (pos.getX(i) < -0.47) faces.add('left')
      if (pos.getZ(i) > 0.55) faces.add('front')
      if (pos.getZ(i) < -0.55) faces.add('back')
    }
    if (faces.size !== 5) throw Error('Bare hedge faces')
    return { faces: faces.size, batches: core.length }
  })
