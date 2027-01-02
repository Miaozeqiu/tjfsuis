// Guard the geometry used to decide if a second view is needed.
async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { mirrorCoverage } = await import('/src/binhai3d/mirrorCoverage.ts')
  const { windowMirror } = await import('/src/real3d/windowMirror.ts')
  const { walkVisibility } = await import('/src/real3d/visibility.ts')
  const { visibleTiles } = await import('/src/real3d/visibleTiles.ts')
  const crop = new T.Vector4(0, 0, .78, 1)
  const stride = new T.Vector3(0, 0, -.18)
  const camera = new T.PerspectiveCamera(90, 1, .1, 100)
  const probe = mirrorCoverage()
  const step = (direction = stride, eligible = true, pan = .06) => {
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    probe.advance(camera, direction, eligible)
    camera.projectionMatrix.elements[8] = pan
  }
  function start() {
    camera.position.set(0, 0, 0)
    camera.rotation.set(0, 0, 0)
    camera.zoom = 1
    step()
    if (!probe.canExtend(camera)) throw Error('Padded horizontal pan rejected')
    probe.extend(camera)
    probe.record(camera.projectionMatrix, crop, camera)
  }
  function reject(label) {
    if (probe.canExtend(camera) && probe.begin(camera)) throw Error('Accepted stale probe on ' + label)
  }
  start()
  const capture = camera.projectionMatrix.clone()
  camera.position.x = .16
  step()
  if (!probe.begin(camera)) throw Error('Small translation rejected')
  probe.include(new T.Vector3(0, 0, -1))
  if (!probe.covered) throw Error('Lost the centre of the reflection')
  // This near point fits, but the direction at infinity misses the
  // trailing edge. Checking only the water plane would accept it.
  const point = new T.Vector3(-.3, 0, -1)
  if (Math.abs(point.clone().project(camera).x) > 1 || point.clone().applyMatrix4(capture).x < -.5)
    throw Error('Invalid coverage fixture')
  probe.include(point)
  if (probe.covered) throw Error('Vanishing point outside the guard was accepted')
  // At browser cadence a short step can be followed by a native frame.
  // Its projection has no offset, so use the actual camera's signed yaw.
  start()
  camera.rotation.y = -.004
  step(new T.Vector3(0, 0, -.008), true, 0)
  if (!probe.begin(camera, true)) throw Error('A short continuing step dropped the wide view')
  camera.rotation.y = -.002
  step(stride, true, 0)
  if (probe.begin(camera, true)) throw Error('Reversed native view reused the previous pan')
  for (const [label, change] of [
    ['stop', () => step(new T.Vector3())],
    ['jump', () => { camera.position.y = .11; step() }],
    ['lateral cut', () => { camera.position.x = .23; step() }],
    ['zoom', () => { camera.zoom = 1.1; step() }],
    ['turn reversal', () => step(stride, true, -.06)],
    ['backpedal', () => step(stride.clone().negate())],
    ['fast turn', () => { camera.rotation.y = .16; step() }],
    ['water or light change', () => step(stride, false)],
    ['long gap', () => { for (let i = 0; i < 5; i++) step() }],
  ]) {
    start()
    change()
    reject(label)
  }
  start()
  camera.rotation.x = -.84
  step()
  if (probe.canExtend(camera)) throw Error('Shift would clip water near the horizon')

  // Two cells in reverse order. The last vertex alone puts each kerb
  // above the water. The negative cell crosses the origin as well.
  const ground = new T.BufferGeometry()
  const vertices = []
  for (const x of [21, -1]) {
    vertices.push(x,0,0, x,0,1, x+2,0,0)
    vertices.push(x,0,0, x,0,1, x+2,.12,0)
  }
  ground.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  ground.setIndex(Array.from({ length: 12 }, (_, i) => i))
  const road = new T.Mesh(ground, new T.MeshBasicMaterial())
  road.name = 'campus-terrain'
  const tiles = visibleTiles(road)
  const indices = () => road.geometry.groups.flatMap(({ start, count }) =>
    Array.from(road.geometry.index.array.subarray(start, start + count))).join(',')
  tiles.select(() => true)
  const full = indices()
  if (full !== '9,10,11,3,4,5,6,7,8,0,1,2') throw Error('Ground cell order changed within a height band')
  tiles.select(box => box.max.y > .04 && box.max.x > .5, true)
  if (indices() !== '9,10,11,3,4,5') throw Error('Road in the lake or a missing kerb')
  tiles.resume()
  if (indices() !== full) throw Error('Terrain index ranges leaked out of the mirror')
  tiles.restore()
  if (road.geometry !== ground || Array.isArray(road.material)) throw Error('Terrain was not restored')
  ground.dispose()
  road.material.dispose()

  // A single small window in a long wall. The camera sees two vehicles,
  // but only one of them can be sampled through the padded glass.
  const scene = new T.Scene()
  const pane = new T.BufferGeometry()
  pane.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3))
  pane.setAttribute('normal', new T.Float32BufferAttribute([0,0,1, 0,0,1, 0,0,1, 0,0,1], 3))
  pane.setAttribute('room', new T.Float32BufferAttribute(Array(8).fill(2), 2))
  const glass = windowMirror()
  glass.add(pane)
  const cars = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 2)
  cars.userData.surface = 'saloon-trim'
  const m = new T.Matrix4()
  cars.setMatrixAt(0, m.makeTranslation(12, 0, 4))
  cars.setMatrixAt(1, m.makeTranslation(0, 0, 4))
  scene.add(cars)
  const visibility = walkVisibility(scene, [])
  const rows = scene.children.find(o => o.userData.walkingBatches).children[0]
  let target = null, draws = 0, pixels = 0
  const renderer = {
    domElement: { clientWidth: 1280 },
    shadowMap: { needsUpdate: false },
    getRenderTarget: () => target,
    setRenderTarget: t => { target = t },
  }
  camera.position.set(0, 0, 10)
  camera.rotation.set(0, 0, 0)
  camera.updateProjectionMatrix()
  const draw = (view, height, aperture) => {
    draws++
    if (!aperture || !target.scissorTest || height !== target.height)
      throw Error('Glass lost the scissor or its matching aperture')
    pixels = target.scissor.z * target.scissor.w
    visibility.hide(view, undefined, 'window')
    if (rows.count !== 2) throw Error('Full window camera should see both vehicles')
    visibility.restore()
    visibility.hide(view, undefined, 'window', aperture)
    rows.getMatrixAt(0, m)
    if (rows.count !== 1 || m.elements[12] !== 0 || rows.geometry !== cars.geometry)
      throw Error('Wrong instance or detail level through the glass')
    visibility.restore()
  }
  glass.update(renderer, scene, camera, 1, draw)
  cars.geometry = new T.BoxGeometry(.8, .8, .8)
  glass.update(renderer, scene, camera, 900, draw)
  camera.position.z = 31.5
  glass.update(renderer, scene, camera, 1800, draw)
  if (draws !== 2 || glass.uniforms.mirrorMix.value !== 0 || target || !cars.visible || rows.parent.visible)
    throw Error('Stale state or unnecessary draw beyond the glass fade')
  glass.dispose()
  return { draws, pixels }
})
