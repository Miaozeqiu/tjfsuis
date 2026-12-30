import * as T from 'three'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sheets, type MobileBudget } from './mobile'
import { textureEdge } from './textureLimits'

// Preserve Texture.flipY for ordinary maps and GLTFLoader's opposite UV
// convention. Vector lookup sheets must never interpolate between leaves.
export function fitImage<T extends HTMLImageElement | HTMLCanvasElement | ImageBitmap>(
  image: T,
  limit: number,
  nearest = false,
): T | HTMLCanvasElement {
  const scale = limit / Math.max(image.width, image.height)
  if (scale >= 1) return image
  const result = document.createElement('canvas')
  result.width = Math.max(1, Math.round(image.width * scale))
  result.height = Math.max(1, Math.round(image.height * scale))
  const context = result.getContext('2d', { willReadFrequently: true })!
  context.imageSmoothingEnabled = !nearest
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, result.width, result.height)
  return result
}

// WebKit can retain the full decoded bitmap of an <img> until the next
// collection even after the GLTF loader revokes its blob URL. An explicit
// close releases the source pixels before the next embedded image starts.
async function decode(url: string, crossOrigin: string, signal?: AbortSignal) {
  if (url.startsWith('blob:') && typeof createImageBitmap === 'function') {
    try {
      const response = await fetch(url, { signal })
      return await createImageBitmap(await response.blob(), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      })
    } catch {
      signal?.throwIfAborted()
      // Some WebKit builds only decode certain image codecs via <img>.
    }
  }
  return new T.ImageLoader().setCrossOrigin(crossOrigin).loadAsync(url)
}

// Bound *decoding*, including embedded GLB images. Resizing in scene.traverse
// would still hold every 2K glove, finish and sleeve at once during parse.
export class MobileTextures extends T.TextureLoader {
  private active = 0
  private readonly concurrent: number
  private readonly queue: (() => void)[] = []
  private readonly limit: (url: string) => number
  private readonly signal?: AbortSignal
  constructor(
    limit: (url: string) => number,
    signal?: AbortSignal,
    manager?: T.LoadingManager,
    concurrent = 2,
  ) {
    super(manager)
    this.concurrent = concurrent
    this.limit = limit
    this.signal = signal
  }

  override load(
    url: string,
    onLoad?: (map: T.Texture) => void,
    _progress?: (event: ProgressEvent) => void,
    onError?: (err: unknown) => void,
  ) {
    const map = new T.Texture()
    const load = async () => {
      this.active++
      try {
        this.signal?.throwIfAborted()
        const image = await decode(url, this.crossOrigin, this.signal)
        try {
          this.signal?.throwIfAborted()
          const small = fitImage(image, this.limit(url), url.includes('leaf-frames-'))
          if (small !== image) map.userData.originalSize = { width: image.width, height: image.height }
          map.image = small
          map.needsUpdate = true
          if (small instanceof HTMLCanvasElement) {
            map.addEventListener('dispose', () => {
              small.width = small.height = 0
            })
          } else if ('close' in small) {
            map.addEventListener('dispose', () => small.close())
          }
        } finally {
          if (map.image !== image) {
            if ('close' in image) image.close()
            else if (url.startsWith('blob:')) image.removeAttribute('src')
          }
        }
        onLoad?.(map)
      } catch (error) {
        if (this.signal?.aborted && url.startsWith('blob:')) {
          // The cancelled model will be disposed without rendering. Let
          // GLTFLoader release its source and finish the partial scene so
          // its owner can dispose the textures that had already completed.
          onLoad?.(map)
          return
        }
        // GLTFLoader only releases embedded source URLs on success.
        if (url.startsWith('blob:')) URL.revokeObjectURL(url)
        this.manager.itemError(url)
        onError?.(error)
      } finally {
        this.manager.itemEnd(url)
        this.active--
        this.queue.shift()?.()
      }
    }
    // Register queued work now so progress never resets between batches.
    this.manager.itemStart(url)
    if (this.active < this.concurrent) void load()
    else this.queue.push(load)
    return map
  }
}

export function campusTextures(budget: MobileBudget, signal: AbortSignal, manager: T.LoadingManager) {
  // Production sheets have already been bounded. Development may still
  // encounter a full 4K source, so only decode two originals at a time.
  const limit = (url: string) =>
    sheets ? Infinity : textureEdge(url.slice(url.lastIndexOf('/') + 1), budget.lite)
  return new MobileTextures(limit, signal, manager, sheets ? 6 : 2)
}

export function modelTextures(loader: GLTFLoader, budget?: MobileBudget, signal?: AbortSignal) {
  if (budget)
    loader.register((parser) => {
      parser.textureLoader = new MobileTextures(() => budget.gear, signal, undefined, budget.lite ? 1 : 2)
      return { name: 'CampusMobileTextures' }
    })
  return loader
}

// Downsample in linear light *after* registering the sun. The renderer
// derives its filtered reflection maps from the panorama's dimensions.
export function fitSky(map: T.DataTexture, width: number) {
  const image = map.image
  const step = image.width / width
  if (step <= 1 || !Number.isInteger(step) || !(image.data instanceof Uint16Array)) return
  const height = image.height / step
  const data = new Uint16Array(width * height * 4)
  const samples = step * step
  const { fromHalfFloat, toHalfFloat } = T.DataUtils
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = (y * width + x) * 4
      for (let c = 0; c < 3; c++) {
        let total = 0
        for (let j = 0; j < step; j++) {
          const i = ((y * step + j) * image.width + x * step) * 4 + c
          for (let k = 0; k < step; k++) total += fromHalfFloat(image.data[i + k * 4]!)
        }
        data[pixel + c] = toHalfFloat(total / samples)
      }
      data[pixel + 3] = 0x3c00
    }
  }
  map.image = { data, width, height }
  map.needsUpdate = true
}

// Campus batches are immutable after construction. Preserve positions,
// collision meshes and repeating UVs. Use half floats for bright tints.
// A number of distant and near batches share the very same attributes.
export function compactCampus(scene: T.Scene, budget: MobileBudget) {
  const packed = new WeakMap<T.BufferAttribute, T.BufferAttribute>()
  const seen = new Set<T.BufferGeometry>()
  const images = new Set<T.Source>()
  const shrink = (map: T.Texture | null, terrain: boolean) => {
    if (!(map instanceof T.CanvasTexture) || images.has(map.source)) return
    images.add(map.source)
    if (terrain) return
    const source = map.image as HTMLCanvasElement
    const result = fitImage(source, budget.atlasEdge)
    if (source !== result) {
      map.image = result
      source.width = source.height = 0
    }
  }
  scene.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const geo = mesh.geometry as T.BufferGeometry
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      shrink(mat.map, mesh.name === 'campus-terrain' || mesh.name === 'machang-ground')
    }
    if (seen.has(geo) || mesh instanceof T.SkinnedMesh) return
    seen.add(geo)
    attributes: for (const key of ['normal', 'color', 'uv']) {
      const attribute = geo.getAttribute(key)
      if (
        !(attribute instanceof T.BufferAttribute) ||
        attribute instanceof T.InstancedBufferAttribute ||
        attribute.usage !== T.StaticDrawUsage ||
        attribute.count < 512 ||
        !(attribute.array instanceof Float32Array)
      )
        continue
      const original = attribute.array
      let replacement = packed.get(attribute)
      if (!replacement) {
        const normal = key === 'normal'
        let unit = true
        let bright = false
        // Axis-aligned surfaces need only -1, 0 and 1. Account for tiny
        // residuals from 90° rotations within the existing 16-bit rounding.
        const min = normal ? -1.00001 : 0
        const max = normal ? 1.00001 : 1
        for (let i = 0; i < original.length; i++) {
          const v = original[i]!
          if (!(v >= min && v <= 65504)) continue attributes
          if (v > max) {
            if (key !== 'color') continue attributes
            bright = true
          }
          if (unit && Math.abs(v - Math.round(v)) > 0.000001) unit = false
        }
        if (bright) {
          // Paint and sunlit leaves can exceed 1. Preserve the highlights.
          const half = new T.Float16BufferAttribute(original.length, attribute.itemSize)
          const { toHalfFloat } = T.DataUtils
          for (let i = 0; i < original.length; i++) half.array[i] = toHalfFloat(original[i]!)
          replacement = half
        } else {
          const Signed = unit ? Int8Array : Int16Array
          const Unsigned = unit ? Uint8Array : Uint16Array
          const data = normal ? new Signed(original.length) : new Unsigned(original.length)
          const scale = (unit ? 256 : 65536) / (normal ? 2 : 1) - 1
          for (let i = 0; i < original.length; i++) data[i] = Math.round(original[i]! * scale)
          replacement = new T.BufferAttribute(data, attribute.itemSize, true)
        }
        packed.set(attribute, replacement)
      }
      geo.setAttribute(key, replacement)
    }
  })
}
