import * as T from 'three'

// A row of coplanar glazing shares one reflection. Choose the row from
// actual pane positions rather than guessing a wall from the player's zone.
// Looking along the wall normal keeps the near plane exactly parallel to
// the glass, so none of the building behind the mirror enters its image.
export function windowMirror() {
  const windows: { center: T.Vector3; normal: T.Vector3; area: number; clearance: number }[] = []
  const mirror = new T.PerspectiveCamera(103, 1.8, 0.1, 3800)
  const uniforms = {
    reflectedCourt: { value: null as T.Texture | null },
    mirrorMatrix: { value: new T.Matrix4() },
    mirrorPlane: { value: new T.Vector4() },
    mirrorMix: { value: 0 },
  }
  const frame = new T.Frustum()
  const vp = new T.Matrix4(),
    ray = new T.Vector3(),
    aim = new T.Vector3()
  const lastEye = new T.Vector3(Infinity, 0, 0)
  const lastAim = new T.Vector3()
  let lastCapture = -Infinity
  let target: T.WebGLRenderTarget | undefined
  function add(geometry: T.BufferGeometry, clearance = 0.015) {
    const { position, normal, room } = geometry.attributes
    for (let i = 0; i < position.count; i += 4) {
      const center = new T.Vector3()
        .fromBufferAttribute(position, i)
        .lerp(ray.fromBufferAttribute(position, i + 2), 0.5)
      windows.push({
        center,
        clearance,
        normal: new T.Vector3().fromBufferAttribute(normal, i),
        area: room.getX(i) * room.getY(i),
      })
    }
  }
  function update(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    time: number,
    draw: (mirror: T.PerspectiveCamera, height: number) => void,
    mobile = false,
  ) {
    if (!windows.length) return
    camera.updateMatrixWorld()
    frame.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const eye = camera.position
    camera.getWorldDirection(aim)
    let best = 0,
      selected: (typeof windows)[number] | undefined
    for (const pane of windows) {
      ray.subVectors(pane.center, eye)
      const d2 = ray.lengthSq()
      if (d2 > 32 * 32 || !frame.containsPoint(pane.center)) continue
      const d = Math.sqrt(d2)
      const facing = -ray.dot(pane.normal) / d
      if (facing < 0.32) continue
      const score = (pane.area * facing * Math.pow(ray.dot(aim) / d, 4)) / (1 + d2)
      if (score > best) {
        best = score
        selected = pane
      }
    }
    uniforms.mirrorMix.value = 0
    if (!selected) return
    const { normal, center } = selected
    const offset = normal.dot(center)
    const distance = normal.dot(eye) - offset
    if (distance < 0.18) return
    const plane = uniforms.mirrorPlane.value
    const planeChanged = Math.abs(plane.w - offset) > 0.11 || plane.x * normal.x + plane.z * normal.z < 0.99
    const movement = lastEye.distanceTo(eye)
    const small = mobile || renderer.domElement.clientWidth < 700
    if (
      renderer.shadowMap.needsUpdate ||
      planeChanged ||
      lastAim.dot(aim) < 0.978 ||
      movement > 1.5 ||
      (time - lastCapture > (small ? 135 : 75) && movement > 0.045) ||
      time - lastCapture > 850
    ) {
      if (!target)
        target = new T.WebGLRenderTarget(small ? 480 : 1440, small ? 272 : 800, {
          colorSpace: T.SRGBColorSpace,
          samples: small ? 0 : 2,
          generateMipmaps: true,
          minFilter: T.LinearMipmapLinearFilter,
        })
      mirror.position.copy(eye).addScaledVector(normal, -2 * distance)
      lastAim.copy(aim)
      mirror.lookAt(ray.copy(mirror.position).add(normal))
      // Clip the back of the glazing bars out of the reflection. Otherwise
      // small variations in the glass normal produce a second curved sash.
      mirror.near = distance + selected.clearance
      mirror.far = camera.far + distance * 2
      // An off-axis frustum concentrates texels around the pane in
      // focus, including the narrow band visible at grazing angles.
      const cosine = Math.max(0.34, -normal.dot(aim))
      const horizontal = (aim.z * normal.x - aim.x * normal.z) / cosine
      const vertical = aim.y / cosine
      const halfH = Math.min(1.48, (Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)) * 1.43) / cosine)
      const halfW = Math.min(2.24, halfH * Math.max(1.1, camera.aspect))
      const d = mirror.near
      mirror.projectionMatrix.makePerspective(
        (horizontal - halfW) * d,
        (horizontal + halfW) * d,
        (vertical + halfH) * d,
        (vertical - halfH) * d,
        d,
        mirror.far,
      )
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
      mirror.updateMatrixWorld()
      plane.set(normal.x, normal.y, normal.z, offset)
      uniforms.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
      const water = scene.getObjectByName('campus-water')
      const showWater = water?.visible
      const previous = renderer.getRenderTarget()
      const refresh = renderer.shadowMap.needsUpdate
      // Do not recurse into the lake mirror or sample the active attachment.
      uniforms.reflectedCourt.value = null
      if (water) water.visible = false
      try {
        renderer.setRenderTarget(target)
        draw(mirror, target.height)
      } finally {
        renderer.setRenderTarget(previous)
        renderer.shadowMap.needsUpdate = refresh
        if (water) water.visible = !!showWater
      }
      lastEye.copy(eye)
      lastCapture = time
      uniforms.reflectedCourt.value = target.texture
    }
    uniforms.mirrorMix.value = 1 - T.MathUtils.smoothstep(distance, 19, 31)
  }
  return { add, update, uniforms, dispose: () => target?.dispose() }
}
export type WindowMirror = ReturnType<typeof windowMirror>
