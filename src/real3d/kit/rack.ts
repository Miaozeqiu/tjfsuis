import type { MobileBudget } from '../mobile'
import { MobileTextures, modelTextures } from '../mobileTextures'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import handUrl from './hand.glb?url'
import type { KitMode } from '../firstPerson'
import type { ModelSlot } from '../strafe'
import type { LocalProp } from './localProp'
import strafeUrl from '@campus-kit/strafe.bin?url'
import loadoutUrl from '@campus-kit/field.bin?url'
import twillUrl from './twill.webp'
import hideUrl from './hide.webp'

// Cooked first-person data. Each draw packet is one indexed mesh with the
// original hierarchy collapsed. Positions are signed 1/512 cm, followed by
// finish, normal + accessibility, tint + convexity and the compact's UVs.
class Rack {
  private offset = 0
  private data: DataView
  constructor(bytes: ArrayBuffer) {
    this.data = new DataView(bytes)
  }
  private word() {
    const v = this.data.getUint32(this.offset, true)
    this.offset += 4
    return v
  }
  private bytes(n: number) {
    const view = new Uint8Array(this.data.buffer, this.offset, n)
    this.offset += n
    return view
  }
  mesh() {
    const count = this.word(),
      length = this.word()
    if (!count || count > 260000 || !length || length > 900000 || length % 3) throw Error('Invalid draw packet')
    const vertexSize = this.word(),
      indexSize = this.word()
    const src = new Uint8Array(count * 20)
    const index = count > 65535 ? new Uint32Array(length) : new Uint16Array(length)
    MeshoptDecoder.decodeVertexBuffer(src, count, 20, this.bytes(vertexSize))
    MeshoptDecoder.decodeIndexBuffer(
      new Uint8Array(index.buffer),
      length,
      index.BYTES_PER_ELEMENT,
      this.bytes(indexSize),
    )
    const normal = new Int8Array(count * 3)
    const position = new Float32Array(count * 3)
    const finish = new Uint8Array(count * 4)
    const tint = new Float32Array(count * 3)
    const uv = new Uint16Array(count * 2)
    const s8 = new Int8Array(src.buffer),
      s16 = new Int16Array(src.buffer),
      u16 = new Uint16Array(src.buffer)
    const c = new T.Color()
    for (let i = 0; i < count; i++) {
      const o = i * 20
      for (let k = 0; k < 3; k++) {
        normal[i * 3 + k] = s8[o + 8 + k]!
        position[i * 3 + k] = s16[i * 10 + k]! / 512
      }
      c.setRGB(src[o + 12]! / 255, src[o + 13]! / 255, src[o + 14]! / 255, T.SRGBColorSpace).toArray(tint, i * 3)
      uv[i * 2] = u16[i * 10 + 8]!
      uv[i * 2 + 1] = u16[i * 10 + 9]!
      finish[i * 4] = src[o + 6]!
      finish[i * 4 + 1] = src[o + 7]!
      finish[i * 4 + 2] = src[o + 11]!
      finish[i * 4 + 3] = src[o + 15]!
    }
    const g = new T.BufferGeometry()
    g.setIndex(new T.BufferAttribute(index, 1))
    g.setAttribute('position', new T.BufferAttribute(position, 3))
    g.setAttribute('normal', new T.BufferAttribute(normal, 3, true))
    g.setAttribute('uv', new T.BufferAttribute(uv, 2, true))
    g.setAttribute('color', new T.BufferAttribute(tint, 3))
    g.setAttribute('finish', new T.BufferAttribute(finish, 4, true))
    return g
  }
  async map(loader: T.TextureLoader) {
    const url = URL.createObjectURL(
      new Blob([this.bytes(this.word()) as Uint8Array<ArrayBuffer>], { type: 'image/webp' }),
    )
    try {
      const map = await loader.loadAsync(url)
      map.flipY = false
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.anisotropy = 4
      return map
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

export type FieldKit = Awaited<ReturnType<typeof loadField>>

export async function loadField(
  mode: KitMode = 'cod',
  personal = new Map<ModelSlot, LocalProp>(),
  budget?: MobileBudget,
  signal?: AbortSignal,
) {
  const loader = budget ? new MobileTextures(() => budget.gear, signal) : new T.TextureLoader()
  const resources = new Set<{ dispose(): void }>()
  const track = <T extends { dispose(): void }>(v: T) => {
    resources.add(v)
    return v
  }
  const dispose = () => {
    for (const object of resources) object.dispose()
    resources.clear()
  }
  // Register every completed load, including siblings of a failed download.
  // The caller can leave for another campus while any of these are in flight.
  const [file, hand, twill, hide] = await Promise.allSettled([
    fetch(mode === 'cs2' ? strafeUrl : loadoutUrl, { signal }).then(async response => {
      if (!response.ok) throw Error('Failed to load field kit')
      const [binary] = await Promise.all([response.arrayBuffer(), MeshoptDecoder.ready])
      return new Rack(binary)
    }),
    modelTextures(new GLTFLoader(), budget, signal)
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(handUrl)
      .then(({ scene }) => {
        scene.traverse(o => {
          if (o instanceof T.SkinnedMesh) {
            track(o.geometry)
            track(o.skeleton)
            for (const m of Array.isArray(o.material) ? o.material : [o.material]) track(m)
          }
        })
        return scene
      }),
    loader.loadAsync(twillUrl).then(track),
    loader.loadAsync(hideUrl).then(track),
  ])
  try {
    if (file.status === 'rejected') throw file.reason
    if (hand.status === 'rejected') throw hand.reason
    if (twill.status === 'rejected') throw twill.reason
    if (hide.status === 'rejected') throw hide.reason
    const rack = file.value
    // The magazine keeps its own draw packet so the inspection animation
    // and the shadow pass move its body, inserts and taped band together.
    const long = track(rack.mesh()),
      magazine = track(rack.mesh()),
      short = track(rack.mesh())
    const parts =
      mode === 'cs2'
        ? {
            bolt: track(rack.mesh()),
            pistolMag: track(rack.mesh()),
            slide: track(rack.mesh()),
          }
        : undefined
    const [patina, compact, surface] = await Promise.allSettled([
      rack.map(loader).then(track),
      rack.map(loader).then(track),
      rack.map(loader).then(track),
    ])
    if (patina.status === 'rejected') throw patina.reason
    if (compact.status === 'rejected') throw compact.reason
    if (surface.status === 'rejected') throw surface.reason
    return {
      personal,
      parts,
      long,
      magazine,
      short,
      patina: patina.value,
      compact: compact.value,
      surface: surface.value,
      hand: hand.value,
      twill: twill.value,
      hide: hide.value,
      dispose,
    }
  } catch (e) {
    dispose()
    throw e
  }
}
