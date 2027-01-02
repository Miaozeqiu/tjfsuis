// Compare the colour/sun pose cache with a complete Three.js update.
// Include a correction arriving between animation samples, as can happen
// when a distant runner moves more frequently than its joint tracks tick.
async page =>
  page.evaluate(async () => {
    const T = await import('/scripts/graphics.mjs')
    const { weapons, arsenalURL } = await import('/src/real3d/arsenal.ts')
    if (!arsenalURL('squad.bin')) return { available: false }
    const { prepareField } = await import('/src/online/fieldActors.ts')
    const { flags } = await import('/src/online/protocol.ts')
    const create = await prepareField(true)
    const roster = create(new T.Group(), () => 0)
    let clock = 0,
      poses = 0,
      matrices = 0,
      repeated = 0
    try {
      for (let skin = 0; skin < 4; skin++) {
        const p = {
          id: 1,
          skin,
          hp: 100,
          life: 1,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          vx: 0,
          vz: 0,
          weapon: 0,
          anim: 0,
          flags: 0,
          serial: 0,
          ammo: 15,
        }
        const agent = roster.project(p)
        const { root } = agent
        const body = root.children.find(o => o.isSkinnedMesh)
        const rig = body.skeleton
        const joint = rig.bones[0]
        let visits = 0
        const normal = joint.updateMatrixWorld
        joint.updateMatrixWorld = function (force) {
          visits++
          normal.call(this, force)
        }
        const verify = () => {
          root.updateMatrixWorld(true)
          rig.update()
          const count = visits
          root.updateMatrixWorld(true)
          rig.update()
          if (visits !== count) throw Error('Recomputed an unchanged field rig')
          repeated++
          const parts = []
          body.traverse(q => parts.push([q, q.matrixWorld.clone()]))
          const palette = rig.boneMatrices.slice()
          T.SkinnedMesh.prototype.updateMatrixWorld.call(body, true)
          T.Skeleton.prototype.update.call(rig)
          if (
            parts.some(([q, m]) => !q.matrixWorld.equals(m)) ||
            palette.some((v, i) => v !== rig.boneMatrices[i])
          ) {
            throw Error('Old field pose on skin ' + skin + ' weapon ' + p.weapon + ' frame ' + poses)
          }
          matrices += parts.length
          poses++
        }
        try {
          for (const { id, slot } of weapons) {
            p.weapon = id
            p.anim = 0
            p.flags = 0
            p.vx = 0
            agent.update(p, 2, 0.03, (clock += 0.03), 0)
            verify()
            root.position.x = p.x += 0.013
            root.rotation.y = p.yaw += 0.03
            verify()
            p.anim = 8
            p.flags = flags.duck
            p.vx = 1.7
            p.serial++
            agent.update(p, 0.031, 0.031, (clock += 0.031), 7)
            verify()
            p.anim = 0
            p.flags = slot < 2 ? flags.refill : flags.air
            agent.update(p, 0.27, 0.27, (clock += 0.27), 23)
            verify()
          }
          // Physics can move any joint without a new animation sample.
          rig.physics = true
          joint.position.y += 0.25
          const old = joint.matrixWorld.clone()
          root.updateMatrixWorld(true)
          if (joint.matrixWorld.equals(old)) throw Error('Frozen falling pose')
        } finally {
          agent.dispose()
        }
      }
    } finally {
      roster.dispose()
    }
    return { poses, matrices, repeated }
  })
