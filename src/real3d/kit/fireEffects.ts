import * as T from 'three'
import type { Shot, Strafe, Swing } from '../strafe'
import { surfaceDust } from './surfaceDust'
import { equipmentTexture } from './download'

const files = import.meta.glob<string>('@campus-project/muzzle.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})
const url = Object.values(files)[0]

// Four rows of gas, four of steam, four of secondary flame and a spark.
// Add fire to the foreground RGB without changing its coverage: the
// compositing pass still needs to see the plaza through the glow.
function particle(atlas: T.Texture, geometry: T.PlaneGeometry, flame: boolean) {
  const material = new T.ShaderMaterial({
    uniforms: {
      atlas: { value: atlas },
      electric: { value: 0 },
      frame: { value: 0 },
      secondary: { value: 0 },
      strength: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: flame ? T.CustomBlending : T.NormalBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    vertexShader: `
      varying vec2 pos;
      void main(){
        pos = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform float frame, secondary, strength,electric;
      varying vec2 pos;
      vec4 sampleTile(float i,vec2 xy){
        vec2 uv = clamp(.5+.5*xy,0.004,0.996);
        return texture2D(atlas,(vec2(mod(i,4.),12.-floor(i/4.)) + uv)/vec2(4.,13.));
      }
      void main(){
        vec4 tex = sampleTile(frame,pos);
        ${
          flame
            ? `
        float r2 = dot(pos,pos);
        float hot = exp(-16.*r2);
        vec4 core = sampleTile(secondary,pos.yx);
        float inner = core.r * core.a;
        float edge = 1.-smoothstep(.11,.68,r2);
        vec3 light = tex.rgb*(2.8+5.*hot) + vec3(1.,.61,.19)*(hot+inner*2.);
        float alpha = (tex.a*.74 + hot + .9*inner)*edge;
        vec3 sparks = vec3(0.);
        for(int k=0;k<4;k++){
          float a = float(k)*1.56 + .2*sin(secondary+float(k));
          vec2 v = vec2(cos(a),sin(a));
          vec2 q = vec2(dot(pos,v.yx*vec2(-1.,1.)),dot(pos,v));
          q.y -= .52+.27*(1.-strength)+.05*cos(3.*a);
          sparks += sampleTile(48.,q*vec2(13.,3.9)).rgb;
        }
        if(electric>.5) {
          light=vec3(.39,1.25,2.8)*(tex.a+hot*4.+inner);
          sparks=sparks.bgr;
        }
        gl_FragColor = vec4(light + sparks * vec3(2.2,1.07,.2), clamp(alpha+sparks.r,0.,1.)*strength);
        `
            : `
        gl_FragColor = vec4(mix(vec3(.27,.30,.34),vec3(.85,.88,.89),tex.r),tex.a*strength);
        `
        }
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.renderOrder = flame ? 3 : 2
  return mesh
}

export async function fireEffects(model: T.Group, casings: (T.Mesh | undefined)[], signal?: AbortSignal) {
  if (!url || casings.some((v) => !v)) return
  const slots = casings.map((mesh, i) => {
    const find = (name: string) => model.getObjectByName('slot' + i + '_' + name)!
    return { mesh: mesh!, muzzle: find('muzzle'), eject: find('eject') }
  })
  if (slots.some((s) => !s.muzzle || !s.eject)) return
  const atlas = await equipmentTexture(new T.TextureLoader(), url, signal).catch(() => undefined)
  if (!atlas) return
  atlas.colorSpace = T.SRGBColorSpace
  const scene = new T.Group(),
    quad = new T.PlaneGeometry(1, 1)
  const flash = particle(atlas, quad, true)
  const light = new T.PointLight(0xffb45c, 0, 67, 2)
  scene.name = 'discharge'
  flash.name = 'muzzle-flash'
  flash.visible = false
  scene.add(flash, light)
  // At most four plumes overlap at the fastest authored cadence. Reuse
  // these meshes and the source geometry throughout a burst.
  const count = 4
  const dust = surfaceDust(quad, atlas, count)
  scene.add(dust.mesh)
  const pool = Array.from({ length: count }, (_, index) => {
    const smoke = particle(atlas, quad, false)
    const shell = new T.Mesh(slots[0]!.mesh.geometry, slots[0]!.mesh.material)
    shell.scale.setScalar(100)
    shell.name = 'spent-casing'
    smoke.name = 'muzzle-smoke'
    shell.visible = smoke.visible = false
    scene.add(shell, smoke)
    return {
      index,
      smoke,
      shell,
      born: -Infinity,
      seed: 0,
      size: 0,
      shellBorn: -Infinity,
      silenced: false,
      electric: false,
      socket: slots[0]!.muzzle,
      basis: new T.Quaternion(),
      origin: new T.Vector3(),
      vent: new T.Vector3(),
      velocity: new T.Vector3(),
    }
  })
  const inverse = new T.Quaternion(),
    turn = new T.Quaternion()
  let next = 0,
    previous: Shot | undefined,
    owner: Strafe | undefined
  let current: (typeof pool)[number] | undefined
  let pendingEject: T.Object3D | undefined
  let scrape: Swing | undefined
  function clear() {
    for (const p of pool) {
      dust.age(p.index, -1)
      p.born = p.shellBorn = -Infinity
      p.smoke.visible = p.shell.visible = false
    }
    flash.visible = dust.mesh.visible = false
    light.intensity = 0
    pendingEject = scrape = current = owner = previous = undefined
  }
  function step(
    w: Strafe,
    world: T.PerspectiveCamera,
    now: number,
    enabled: boolean,
    renderer: T.WebGLRenderer,
    depth: T.Texture,
    sampleShift?: T.Vector2,
  ) {
    if (owner && owner !== w) clear()
    if (enabled) dust.bindDepth(renderer, depth, sampleShift)
    const contact = enabled && w.contact
    if (contact) {
      // A blade can only scuff the near surface. No flash, brass, or
      // distant glint if the player has turned away during the swing.
      if (scrape !== contact) {
        clear()
        owner = w
        scrape = contact
        dust.record(renderer, world, 0, Math.random(), contact.reach + 0.24)
      }
      dust.age(0, Math.min(1, (w.seconds - contact.contactAt) / 0.21))
      dust.update(world)
      return
    }
    if (scrape) clear()
    if (!enabled || w.playing !== 'shoot' || !w.magazine) {
      if (current) clear()
      return
    }
    if (w.shot && w.shot !== previous && !w.shot.dry) {
      previous = w.shot
      owner = w
      const rifle = w.slot === 0
      const stock = slots[rifle ? 0 : 1]!
      const { mesh } = stock
      const prefix = 'armory' + w.weaponId + '_'
      const left = w.spec.key === 'elite' && w.variant % 2 === 1
      const silenced =
        w.spec.key === 'mp5sd' || (!!w.tracks.get(w.item)?.silence && !w.unsilenced.has(w.weaponId))
      const electric = w.spec.group === 'shock'
      const muzzle =
        w.weaponId < 3
          ? stock.muzzle
          : ((left || silenced) && model.getObjectByName(prefix + 'muzzle_flash2')) ||
            model.getObjectByName(prefix + 'muzzle_flash')
      if (!muzzle) return
      const p = (current = pool[next]!)
      next = (next + 1) % pool.length
      p.socket = muzzle
      pendingEject =
        w.weaponId < 3 ? stock.eject : model.getObjectByName(prefix + (left ? 'shell_eject2' : 'shell_eject'))
      p.shellBorn = -Infinity
      p.shell.geometry = mesh.geometry
      p.shell.material = mesh.material
      p.silenced = silenced
      p.electric = electric
      p.born = now
      p.seed = Math.random()
      dust.record(renderer, world, p.index, p.seed)
      p.size = (silenced ? 5 : electric ? 10 : rifle ? 19 : 15) * (0.91 + p.seed * 0.18)
      p.basis.copy(world.quaternion)
      muzzle.getWorldPosition(p.origin)
      flash.rotation.z = p.seed * Math.PI * 2
    }
    if (!current) return
    // Bolt rifles eject after the muzzle plume is gone. Sample the animated
    // socket and camera at that clip event, including any turn since the shot.
    if (pendingEject && w.seconds >= (w.spec.bolt?.ejectAt ?? 0)) {
      const p = current
      p.shellBorn = now
      p.basis.copy(world.quaternion)
      pendingEject.getWorldPosition(p.vent)
      // The casing emitters use local X along shell_eject, Z up and
      // gravity -600. Convert source lengths into the hand layer's cm.
      const speed = w.slot === 0 ? 200 + 50 * p.seed : 250 + 30 * p.seed
      p.velocity
        .fromArray(pendingEject.userData.direction)
        .transformDirection(pendingEject.matrixWorld)
        .multiplyScalar(speed * 2.54)
      p.velocity.y += (50 + 25 * p.seed) * 2.54
      pendingEject = undefined
    }
    flash.visible = false
    light.intensity = 0
    inverse.copy(world.quaternion).invert()
    for (const p of pool) {
      const age = Math.max(0, now - p.born) / 1000
      const shellAge = Math.max(0, now - p.shellBorn) / 1000
      dust.age(p.index, Math.min(1, age / 0.34))
      const { shell, smoke, seed, size } = p
      shell.visible = shellAge < 0.118
      smoke.visible = !p.electric && age > 0 && age < 0.39
      if (age >= 0.39 && !shell.visible) continue
      // Keep released particles in their original direction as the player turns.
      turn.multiplyQuaternions(inverse, p.basis)
      if (shell.visible) {
        const t = shellAge + 0.006
        shell.position.copy(p.vent).addScaledVector(p.velocity, t)
        shell.position.y -= 762 * t * t
        shell.position.applyQuaternion(turn)
        shell.rotation.set(1.35 + 54 * t, seed * 2 + 26 * t, 33 * t)
        shell.quaternion.premultiply(turn)
      }
      if (age >= 0.39) continue
      const life = age / 0.39
      smoke.position.copy(p.origin)
      smoke.position.y += 10 * life
      smoke.position.z -= 14 * life
      smoke.position.x += (seed - 0.5) * 10 * life
      smoke.position.applyQuaternion(turn)
      smoke.scale.setScalar(size * (0.6 + 1.12 * Math.sqrt(life)))
      smoke.rotation.z = (seed - 0.5) * (1.1 + life)
      smoke.material.uniforms.frame!.value = (seed > 0.5 ? 16 : 24) + Math.floor(life * 8)
      smoke.material.uniforms.strength!.value = 0.42 * (1 - life)
      if (p !== current) continue
      const energy = Math.max(0, 1 - age / 0.046)
      light.intensity = energy * energy * (p.silenced ? 90 : 2050)
      light.color.setHex(p.electric ? 0x80d9ff : 0xffb45c)
      flash.visible = energy > 0
      if (flash.visible) {
        p.socket.getWorldPosition(flash.position)
        flash.scale.setScalar(size * (1.12 - 0.12 * energy))
        const tile = Math.floor((1 - energy) * 4)
        flash.material.uniforms.frame!.value = Math.floor(seed * 4) * 4 + tile
        flash.material.uniforms.secondary!.value = (w.slot === 0 ? 32 : 40) + Math.floor(seed * 2) * 4 + tile
        flash.material.uniforms.electric!.value = p.electric ? 1 : 0
        flash.material.uniforms.strength!.value = (p.silenced ? 0.27 : 0.96) * energy ** 1.4
        light.position.copy(flash.position)
        light.position.y += 5
        light.position.z += 3
      }
    }
    dust.update(world)
  }
  return {
    scene,
    compile(renderer: T.WebGLRenderer, camera: T.Camera, stage: T.Scene) {
      // Only one instance per unique program. Recompiling the parent group
      // here would count its muzzle light twice, producing a different key.
      const meshes = new T.Group()
      meshes.children.push(flash, dust.mesh, pool[0]!.smoke, pool[0]!.shell)
      renderer.compile(meshes, camera, stage)
      dust.compile(renderer, camera)
    },
    step,
    clear,
    dispose() {
      scene.removeFromParent()
      dust.dispose()
      atlas.dispose()
      quad.dispose()
      flash.material.dispose()
      for (const p of pool) p.smoke.material.dispose()
    },
  }
}
