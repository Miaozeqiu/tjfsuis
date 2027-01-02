import type { TextureLoader } from 'three'

type FileInfo = { size: number; sha256: string }
type Asset = 'rig' | 'sounds'
declare const __CAMPUS_KIT_FILES__: Partial<Record<Asset, FileInfo>>

const partSize = 4 * 1024 * 1024
const idleMs = 12_000

// A CDN connection can stop delivering bytes without ever rejecting fetch.
// Bound time without progress, including the response body. A slow download
// that is still moving may take much longer than the inactivity window.
async function transfer(url: string, signal?: AbortSignal, range?: string) {
  signal?.throwIfAborted()
  const connection = new AbortController()
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  const stop = (reason: unknown) => {
    connection.abort(reason)
    void reader?.cancel().catch(() => {})
  }
  const cancel = () => stop(signal?.reason)
  const stalled = () => stop(new DOMException('Equipment download stalled', 'TimeoutError'))
  let timer = setTimeout(stalled, idleMs)
  const progress = () => {
    clearTimeout(timer)
    timer = setTimeout(stalled, idleMs)
  }
  const finish = () => {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    const response = await fetch(url, {
      signal: connection.signal,
      ...(range ? { headers: { Range: range }, cache: 'no-store' } : {}),
    })
    if (!response.ok || !response.body) {
      void response.body?.cancel().catch(() => {})
      throw Error('Equipment unavailable')
    }
    progress()
    const source = response.body.getReader()
    reader = source
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
      async pull(output) {
        try {
          const chunk = await source.read()
          connection.signal.throwIfAborted()
          if (chunk.done) {
            finish()
            output.close()
          } else {
            if (chunk.value.byteLength) progress()
            output.enqueue(chunk.value)
          }
        } catch (error) {
          finish()
          output.error(connection.signal.reason ?? error)
        }
      },
      cancel(reason) {
        finish()
        stop(reason)
      },
    })
    return {
      status: response.status,
      cancel: () => body.cancel().catch(() => {}),
      async bytes(gzip = false) {
        try {
          if (!gzip) return await new Response(body).arrayBuffer()
          if (typeof DecompressionStream === 'function')
            return await new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
          const { gunzipSync } = await import('three/addons/libs/fflate.module.js')
          return gunzipSync(new Uint8Array(await new Response(body).arrayBuffer())).slice().buffer
        } catch (error) {
          // Response.arrayBuffer() can reduce a stream failure to a generic
          // TypeError. Keep the distinction between timeout and user abort.
          throw connection.signal.reason ?? error
        }
      },
    }
  } catch (error) {
    finish()
    throw connection.signal.reason ?? error
  }
}

// Only transient transport failures get a second attempt. A malformed file,
// an HTTP error or closing the library must not trigger another download.
export async function equipmentBytes(url: string, signal?: AbortSignal, gzip = false) {
  const read = async () => (await transfer(url, signal)).bytes(gzip)
  try {
    return await read()
  } catch (error) {
    signal?.throwIfAborted()
    if (error instanceof TypeError || (error instanceof DOMException && error.name === 'TimeoutError'))
      return read()
    throw error
  }
}

// TextureLoader cannot abort an in-flight image. Keep the WebP transfer
// under the same cancellation policy, then decode it with the normal loader.
export async function equipmentTexture(loader: TextureLoader, url: string, signal?: AbortSignal) {
  const bytes = await equipmentBytes(url, signal)
  signal?.throwIfAborted()
  const local = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
  try {
    return await loader.loadAsync(local)
  } finally {
    URL.revokeObjectURL(local)
  }
}

async function matches(bytes: ArrayBuffer, info: FileInfo) {
  if (bytes.byteLength !== info.size) return false
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return hash.every((byte, i) => byte === parseInt(info.sha256.slice(2 * i, 2 * i + 2), 16))
}

// Read the first response headers before starting other requests. A server
// ignoring Range returns the whole file once, never once per worker.
async function parts(url: string, size: number, signal?: AbortSignal) {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal?.addEventListener('abort', cancel, { once: true })
  const end = (offset: number) => Math.min(offset + partSize, size)
  const request = (offset: number) =>
    transfer(url, controller.signal, `bytes=${offset}-${end(offset) - 1}`)
  const read = async (offset: number, initial?: Awaited<ReturnType<typeof transfer>>) => {
    const response = initial ?? await request(offset)
    if (response.status !== 206) {
      void response.cancel()
      throw Error('Range request unavailable')
    }
    const bytes = await response.bytes()
    if (bytes.byteLength !== end(offset) - offset) throw Error('Incomplete asset range')
    return bytes
  }
  try {
    const first = await request(0)
    if (first.status === 200) return await first.bytes()
    if (first.status !== 206) {
      void first.cancel()
      throw Error('Range request unavailable')
    }
    const data = new Uint8Array(size)
    let next = 0
    async function worker() {
      while (next < size) {
        const offset = next
        next += partSize
        const bytes = await read(offset, offset === 0 ? first : undefined).catch(() => {
          controller.signal.throwIfAborted()
          return read(offset)
        })
        data.set(new Uint8Array(bytes), offset)
      }
    }
    await Promise.all([worker(), worker(), worker()])
    return data.buffer
  } finally {
    cancel()
    signal?.removeEventListener('abort', cancel)
  }
}

async function save(cache: Cache, url: string, bytes: ArrayBuffer) {
  // Each store owns one immutable Vite asset. Remove only its previous
  // version, and only after the new entry has been written successfully.
  const previous = await cache.keys()
  await cache.put(url, new Response(bytes))
  const current = new URL(url, location.href).href
  for (const key of previous) if (key.url !== current) await cache.delete(key)
}

export async function downloadKit(asset: Asset, url: string, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const info = typeof __CAMPUS_KIT_FILES__ === 'undefined' ? undefined : __CAMPUS_KIT_FILES__[asset]
  const whole = async () => (await transfer(url, signal)).bytes()
  // Private browsing, local development and HTTP builds can use the
  // ordinary browser cache without a service worker or storage permission.
  if (!info || info.size <= partSize || !globalThis.crypto?.subtle) return equipmentBytes(url, signal)
  let cache: Cache | undefined
  try {
    cache = await caches.open('campus-kit-v1-' + asset)
    const hit = await cache.match(url)
    if (hit) {
      const bytes = await hit.arrayBuffer()
      if (await matches(bytes, info)) {
        signal?.throwIfAborted()
        return bytes
      }
      await cache.delete(url)
    }
  } catch {
    // A storage failure must not prevent the campus from opening.
  }
  signal?.throwIfAborted()
  let bytes: ArrayBuffer
  try {
    bytes = cache ? await parts(url, info.size, signal) : await whole()
    if (!(await matches(bytes, info))) throw Error('Incorrect asset ranges')
  } catch {
    signal?.throwIfAborted()
    bytes = await whole()
    if (!(await matches(bytes, info))) throw Error('Invalid equipment file')
  }
  signal?.throwIfAborted()
  if (cache) void save(cache, url, bytes).catch(() => {})
  return bytes
}
