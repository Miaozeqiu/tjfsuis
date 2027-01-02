import * as T from 'three'
import { arsenalURL } from './arsenal'
import { equipmentBytes } from './kit/download'

export type Segment = [number, number]
export type FieldPack<V> = {
  meta: V
  u8(s: Segment): Uint8Array<ArrayBuffer>
  i8(s: Segment): Int8Array<ArrayBuffer>
  u16(s: Segment): Uint16Array<ArrayBuffer>
  i16(s: Segment): Int16Array<ArrayBuffer>
}
// The personal projection, live roster and throw library share these
// immutable segments. Do not pin decompressed data after leaving the map,
// or cache a failed transfer across a later join.
const pending = new Map<string, Promise<FieldPack<unknown>>>()
const decoded = new Map<string, WeakRef<FieldPack<unknown>>>()
export async function readField<V>(name: string): Promise<FieldPack<V>> {
  const url = arsenalURL(name + '.bin')
  if (!url) throw Error('Missing field data')
  const data = decoded.get(url)?.deref()
  if (data) return data as FieldPack<V>
  let job = pending.get(url)
  if (!job) {
    job = unpack(url)
      .then(pack => {
        if (typeof WeakRef !== 'undefined') decoded.set(url, new WeakRef(pack))
        return pack
      })
      .finally(() => pending.delete(url))
    pending.set(url, job)
  }
  return job as Promise<FieldPack<V>>
}
async function unpack(url: string): Promise<FieldPack<unknown>> {
  const bytes = await equipmentBytes(url, undefined, true)
  const view = new DataView(bytes)
  if (view.getUint32(0) !== 0x54465031) throw Error('Unknown field data')
  const size = view.getUint32(4, true)
  const meta: unknown = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, size)))
  const start = (size + 11) & ~3
  return {
    meta,
    u8: ([offset, length]) => new Uint8Array(bytes, start + offset, length),
    i8: ([offset, length]) => new Int8Array(bytes, start + offset, length),
    u16: ([offset, length]) => new Uint16Array(bytes, start + offset, length),
    i16: ([offset, length]) => new Int16Array(bytes, start + offset, length),
  }
}

type Grip = { anchor: string; suppressor: boolean; positions: Segment; indices: Segment; colors: Segment }
export type Gear = Record<number, Grip[]>
export function fieldGear(files: FieldPack<Gear>[] = [], projectionOnly = false) {
  const cache = new Map<number, { geometry: T.BufferGeometry; anchor: string; suppressor: boolean }[]>()
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.24 })
  const color = new T.Color()
  // Build only the selected shapes. Every actor with the same weapon shares
  // a single geometry, including after respawns and loadout changes.
  function parts(id: number) {
    let old = cache.get(id)
    if (!old) {
      const file = files.find((f) => f.meta[id])
      if (!file) return []
      old = file.meta[id]!.map((part) => {
        const geometry = new T.BufferGeometry()
        geometry.setIndex(new T.BufferAttribute(file.u16(part.indices), 1))
        geometry.setAttribute(
          'position',
          new T.BufferAttribute(
            Float32Array.from(file.i16(part.positions), (n) => n / 10000),
            3,
          ),
        )
        if (!projectionOnly) {
          const rgb = file.u8(part.colors)
          const colors = new Float32Array(rgb.length)
          for (let i = 0; i < rgb.length; i += 3) {
            color
              .fromArray(rgb, i)
              .multiplyScalar(1 / 255)
              .convertSRGBToLinear()
              .toArray(colors, i)
          }
          geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
          geometry.computeVertexNormals()
        }
        return { geometry, anchor: part.anchor, suppressor: part.suppressor }
      })
      cache.set(id, old)
    }
    return old.map((part) => {
      const mesh = new T.Mesh(part.geometry, material)
      mesh.receiveShadow = true
      mesh.name = 'gear-' + id + (part.suppressor ? '-silencer' : '')
      return { ...part, mesh }
    })
  }
  return {
    parts,
    material,
    dispose() {
      for (const group of cache.values()) for (const p of group) p.geometry.dispose()
      material.dispose()
      cache.clear()
    },
  }
}
