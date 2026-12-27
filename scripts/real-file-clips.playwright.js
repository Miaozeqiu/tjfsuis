// Numerical glTF fixtures for joint binding, interpolation and camera space.
// No art files or authored player clips are required or shipped by this test.
async page =>
  page.evaluate(async () => {
    const { readMotion, readProp } = await import('/src/real3d/kit/localProp.ts')
    const { Strafe, belt, armSlot } = await import('/src/real3d/strafe.ts')
    const close = (a, b, why) => {
      if (!(Math.abs(a - b) < 1e-5)) throw Error(why + ' expected ' + b + ', found ' + a)
    }
    function pack(manifest, data) {
      const parts = []
      let offset = 0
      const pad = n => -n & 3
      manifest.bufferViews = data.map(arr => {
        const v = { buffer: 0, byteOffset: offset, byteLength: arr.byteLength }
        offset += arr.byteLength + pad(arr.byteLength)
        parts.push(arr, new Uint8Array(pad(arr.byteLength)))
        return v
      })
      manifest.buffers = [{ byteLength: offset }]
      manifest.asset = { version: '2.0' }
      manifest.scene = 0
      const json = new TextEncoder().encode(JSON.stringify(manifest))
      const n = json.byteLength + pad(json.byteLength)
      return new Blob(
        [
          new Uint32Array([0x46546c67, 2, 28 + n + offset, n, 0x4e4f534a]),
          json,
          new Uint8Array(pad(json.byteLength)).fill(32),
          new Uint32Array([offset, 0x004e4942]),
          ...parts,
        ],
        { type: 'model/gltf-binary' },
      )
    }
    const model = pack(
      {
        scenes: [{ nodes: [0, 2, 4] }],
        nodes: [
          { name: 'rig', children: [1] },
          { name: 'wrist', translation: [0, 0, -0.5], children: [3] },
          { name: 'skin', mesh: 0, skin: 0 },
          { name: 'socket', translation: [0, 0.0125, 0] },
          { name: 'lens', camera: 0, scale: [2, 2, 2] },
        ],
        cameras: [{ type: 'perspective', perspective: { yfov: Math.PI / 3, znear: 0.01, zfar: 20 } }],
        skins: [{ joints: [1, 3], skeleton: 1 }],
        meshes: [{ primitives: [{ attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 } }] }],
        accessors: [
          { bufferView: 0, componentType: 5126, type: 'VEC3', count: 3, min: [0, 0, 0], max: [0.125, 0.125, 0] },
          { bufferView: 1, componentType: 5121, type: 'VEC4', count: 3 },
          { bufferView: 2, componentType: 5126, type: 'VEC4', count: 3 },
          { bufferView: 3, componentType: 5126, type: 'SCALAR', count: 2, min: [0], max: [1] },
          { bufferView: 4, componentType: 5126, type: 'VEC3', count: 2 },
          { bufferView: 5, componentType: 5126, type: 'VEC3', count: 6 },
        ],
        animations: [
          {
            name: 'walk',
            samplers: [{ input: 3, output: 5, interpolation: 'CUBICSPLINE' }],
            channels: [{ sampler: 0, target: { node: 4, path: 'translation' } }],
          },
          {
            name: 'inspect',
            samplers: [{ input: 3, output: 4 }],
            channels: [{ sampler: 0, target: { node: 4, path: 'translation' } }],
          },
        ],
      },
      [
        new Float32Array([0, 0, 0, 0.125, 0, 0, 0, 0.125, 0]),
        new Uint8Array(12),
        new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
        new Float32Array([0, 1]),
        new Float32Array([0, 0, 0, 0.25, 0, 0]),
        new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.25, 0, 0, 0, 0, 0]),
      ],
    )
    const sidecar = pack(
      {
        scenes: [{ nodes: [0] }],
        nodes: [{ name: 'wrist' }],
        accessors: [
          { bufferView: 0, componentType: 5126, type: 'SCALAR', count: 3, min: [0], max: [0.25] },
          { bufferView: 1, componentType: 5126, type: 'VEC3', count: 3 },
        ],
        animations: [
          {
            name: 'reload',
            samplers: [{ input: 0, output: 1, interpolation: 'STEP' }],
            channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }],
          },
        ],
      },
      [new Float32Array([0, 0.125, 0.25]), new Float32Array([0, 0, -0.5, 0.0625, 0, -0.5, 0, 0, -0.5])],
    )
    const item = belt[0]
    const pose = new Strafe()
    const prop = await readProp(model, armSlot(item), 'fixture')
    const lib = prop.library
    try {
      const camera = prop.root.getObjectByProperty('isPerspectiveCamera', true).clone()
      const skin = prop.root.getObjectByProperty('isSkinnedMesh', true)
      const gear = prop.root.clone(false)
      if (prop.rig.anchor !== 'socket' || !prop.rig.origin || !skin.skeleton.bones[0].isBone)
        throw Error('Missing actor socket, skeleton or lens')
      const sample = (kind, t, expected) => {
        pose.play(kind)
        pose.seconds = t
        prop.pose(pose)
        prop.frame(camera, 1.25, gear, true)
        prop.root.updateMatrixWorld(true)
        gear.updateMatrixWorld(true)
        const point = skin.getVertexPosition(0, skin.position.clone()).applyMatrix4(skin.matrixWorld)
        close(point.x, expected, 'Skinned vertex at ' + t)
        close(gear.matrixWorld.elements[12], expected, 'Equipment and wrist disagree at ' + t)
        close(gear.matrixWorld.elements[13], 1.25, 'Socket offset lost')
        close(gear.matrixWorld.elements[14], -50, 'Depth lost')
        close(camera.fov, 60, 'Lost glTF camera')
      }
      const source = { file: sidecar, name: 'numbers.glb', slot: item }
      const tracks = await readMotion(sidecar)
      lib.add(tracks, source)
      pose.tracks.set(item, lib.resolve(item))
      close(pose.tracks.get(item).reload, 0.25, 'External clip clock')
      if (lib.resolve(belt[1]).reload) throw Error('Wrong item received an external track')
      sample('reload', 0.124, 0)
      sample('reload', 0.125, 6.25)
      sample('reload', 0.249, 6.25)
      sample('reload', 0.25, 0)
      sample('reload', 0.125, 6.25)
      sample('inspect', 0.4, -10)
      sample('inspect', 1, -25)
      sample('walk', 0.25, -3.90625)
      sample('walk', 0.75, -21.09375)
      sample('walk', 0, 0)
      sample(undefined, 0, 0)
      lib.bind(item, 'inspect', '')
      lib.remove(source)
      pose.tracks.set(item, lib.resolve(item))
      if (pose.canInspect || pose.canReload) throw Error('Removed clips still eligible')
      sample('inspect', 0.4, 0)
      sample('reload', 0.15, 0)
      prop.rig.origin = false
      prop.frame(camera, 1.25, gear, true)
      close(gear.matrix.elements[0] * 100, prop.root.matrix.elements[0], 'Centered attachment lost scale')
      return { joints: skin.skeleton.bones.length, samples: 13, offsets: 'unchanged' }
    } finally {
      prop.dispose()
    }
  })
