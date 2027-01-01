// Never crop a picture which could contain even one visible hand above
// the middle. Exercise the same cache with two poses of one skinned mesh.
async page => page.evaluate(async () => {
  const T = await import('/scripts/graphics.mjs')
  const { lowerLens } = await import('/src/real3d/lowerLens.ts')
  const fits = lowerLens()
  const camera = new T.PerspectiveCamera(58, 16 / 9, .3, 90)
  const scene = new T.Scene()
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([
    -.6, -.6, -4, .6, -.6, -4, .2, -.2, -4,
  ], 3))
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute([
    0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0,
  ], 4))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute([
    1, 0, 0, 0, 1, 0, 0, 0, .25, .75, 0, 0,
  ], 4))
  const skin = new T.SkinnedMesh(g, new T.MeshStandardMaterial())
  const wrist = new T.Bone(), tip = new T.Bone()
  wrist.add(tip)
  skin.add(wrist)
  scene.add(skin)
  skin.bind(new T.Skeleton([wrist, tip]))
  const other = new T.Mesh(g, skin.material)
  scene.add(other)
  let checks = 0
  function expect(safe, label, height = 1080) {
    if (fits(scene, camera, height) !== safe) throw Error(label)
    checks++
  }
  expect(true, 'Ready')
  tip.position.y = .8
  expect(false, 'Raised hand')
  tip.position.y = 0
  expect(true, 'Restored pose')
  scene.position.y = .25
  expect(false, 'Animated parent')
  scene.position.y = 0
  other.position.y = .199
  expect(false, 'Filter margin')
  other.visible = false
  expect(true, 'Hidden attachment')
  expect(false, 'Odd buffer height', 1079)
  camera.setViewOffset(1920, 1080, 10, 0, 1910, 1080)
  expect(false, 'Equipment preview')
  camera.clearViewOffset()
  const flash = new T.Sprite()
  scene.add(flash)
  expect(false, 'Unbounded effect')
  flash.visible = false
  expect(true, 'Effect ended')
  const invalid = g.clone()
  invalid.attributes.skinWeight.setXYZW(2, 1.25, -.25, 0, 0)
  skin.geometry = invalid
  expect(false, 'Untrusted blend or swapped geometry')
  skin.skeleton.dispose()
  skin.material.dispose()
  flash.material.dispose()
  g.dispose()
  invalid.dispose()
  return { checks }
})
