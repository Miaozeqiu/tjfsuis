import * as T from 'three'

type Pane = {
  center: T.Vector3
  normal: T.Vector3
  area: number
  clearance: number
}

// A row of coplanar glazing shares one reflection. Choose the row from
// actual pane positions rather than guessing a wall from the player's zone.
// Looking along the wall normal keeps the near plane exactly parallel to
// the glass, so none of the building behind the mirror enters its image.
export function windowMirror() {
  const windows: Pane[] = []
  const nearby: Pane[] = []
  const planes = new Map<string, { normal: T.Vector3; offset: number; bounds: T.Box3 }>()
  const anchor = new T.Vector3(Infinity, 0, 0)
  const wall = new T.Box3()
  const mirror = new T.PerspectiveCamera(103, 1.8, 0.1, 3800)
  const uniforms = {
    reflectedCourt: { value: null as T.Texture | null },
    mirrorMatrix: { value: new T.Matrix4() },
    mirrorPlane: { value: new T.Vector4() },
    mirrorMix: { value: 0 },
  }
  const frame = new T.Frustum()
  const aperture = new T.Frustum()
  const vp = new T.Matrix4(),
    ray = new T.Vector3(),
    aim = new T.Vector3()
  const lastEye = new T.Vector3(Infinity, 0, 0)
  const lastAim = new T.Vector3()
  let lastCapture = -Infinity
  let target: T.WebGLRenderTarget | undefined
  function add(geometry: T.BufferGeometry, clearance = 0.015) {
    anchor.x = Infinity
    const { position, normal, room } = geometry.attributes
    for (let i = 0; i < position.count; i += 4) {
      const center = new T.Vector3()
        .fromBufferAttribute(position, i)
        .lerp(ray.fromBufferAttribute(position, i + 2), 0.5)
      const direction = new T.Vector3().fromBufferAttribute(normal, i)
      const offset = direction.dot(center)
      const key = [direction.x, direction.y, direction.z, Math.round(offset * 100)].join('/')
      let row = planes.get(key)
      if (!row) {
        row = { normal: direction, offset, bounds: new T.Box3() }
        planes.set(key, row)
      }
      for (let j = i; j < i + 4; j++) row.bounds.expandByPoint(ray.fromBufferAttribute(position, j))
      windows.push({
        center,
        clearance,
        normal: row.normal,
        area: room.getX(i) * room.getY(i),
      })
    }
  }
  // Retain all the panes on this plane, even the ones currently offscreen.
  // A turn can expose them before the next capture. Only clip rasterisation,
  // leaving the reflected projection, mip density and depth ordering intact.
  function restrictGlass(normal: T.Vector3, offset: number, buffer: T.WebGLRenderTarget) {
    wall.makeEmpty()
    for (const row of planes.values()) {
      const cosine = row.normal.dot(normal)
      // Slightly angled wings can cross the selected plane even when
      // their own plane offsets differ. Keep those bounds conservatively.
      if (cosine > 0.985 && (cosine < 0.999999 || Math.abs(row.offset - offset) < 0.25))
        wall.union(row.bounds)
    }
    if (wall.isEmpty()) return
    wall.expandByScalar(0.04)
    // A diagonal row's world AABB can straddle the mirror eye. In that
    // case its projected corners do not enclose all the visible glass.
    ray.set(
      normal.x >= 0 ? wall.min.x : wall.max.x,
      normal.y >= 0 ? wall.min.y : wall.max.y,
      normal.z >= 0 ? wall.min.z : wall.max.z,
    )
    if (ray.sub(mirror.position).dot(normal) <= 0.01) return
    wall.applyMatrix4(uniforms.mirrorMatrix.value)
    // Extra space for the curved glass normal, dust and trilinear filter.
    const { width, height } = buffer
    const left = Math.max(0, Math.floor((1 + wall.min.x) * width / 2) - 64)
    const right = Math.min(width, Math.ceil((1 + wall.max.x) * width / 2) + 64)
    const bottom = Math.max(0, Math.floor((1 + wall.min.y) * height / 2) - 64)
    const top = Math.min(height, Math.ceil((1 + wall.max.y) * height / 2) + 64)
    if (right > left && top > bottom && (right - left) * (top - bottom) < 0.94 * width * height) {
      buffer.scissor.set(left, bottom, right - left, top - bottom)
      buffer.scissorTest = true
      // A scissor alone still transforms all the vertices outside the
      // glazing. Project the *same* padded rectangle back into world space
      // for CPU culling. Keep the optics, clip plane and sort keys intact.
      const w = right - left + 2, h = top - bottom + 2
      vp.makeScale(width / w, height / h, 1)
      vp.setPosition((width - left - right) / w, (height - bottom - top) / h, 0)
      aperture.setFromProjectionMatrix(vp.multiply(uniforms.mirrorMatrix.value))
    }
  }
  function update(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    time: number,
    draw: (mirror: T.PerspectiveCamera, height: number, aperture?: T.Frustum) => void,
    mobile = false,
    newSun = false,
  ) {
    if (!windows.length) return
    camera.updateMatrixWorld()
    frame.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const eye = camera.position
    camera.getWorldDirection(aim)
    // The active radius is 32 m. Four metres of slack lets many consecutive
    // frames reuse the same candidates without changing tie-breaking order.
    if (anchor.distanceToSquared(eye) >= 4 * 4) {
      anchor.copy(eye)
      nearby.length = 0
      for (const pane of windows)
        if (pane.center.distanceToSquared(eye) <= 36 * 36) nearby.push(pane)
    }
    let best = 0, selected: Pane | undefined
    for (const pane of nearby) {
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
    if (distance < 0.18 || distance >= 31) return
    const plane = uniforms.mirrorPlane.value
    const planeChanged = Math.abs(plane.w - offset) > 0.11 || plane.x * normal.x + plane.z * normal.z < 0.99
    const movement = lastEye.distanceTo(eye)
    const small = mobile || renderer.domElement.clientWidth < 700
    if (
      newSun || renderer.shadowMap.needsUpdate ||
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
      target.scissorTest = false
      if (!small && distance > 1) restrictGlass(normal, offset, target)
      const water = scene.getObjectByName('campus-water')
      const showWater = water?.visible
      const previous = renderer.getRenderTarget()
      const refresh = renderer.shadowMap.needsUpdate
      // Do not recurse into the lake mirror or sample the active attachment.
      uniforms.reflectedCourt.value = null
      if (water) water.visible = false
      try {
        renderer.setRenderTarget(target)
        draw(mirror, target.height, target.scissorTest ? aperture : undefined)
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
