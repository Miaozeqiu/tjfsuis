// Exercise the same browser Cache, fetch and abort paths as a release build
// without requiring the optional project files or a public CDN.
async page => page.evaluate(async () => {
  const chunk = 4 * 1024 * 1024
  const data = new Uint8Array(chunk * 2 + 37)
  data.fill(1, 0, chunk)
  data.fill(2, chunk, chunk * 2)
  data.fill(3, chunk * 2)
  const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('')
  const sha256 = await digest(data)
  window.__CAMPUS_KIT_FILES__ = { rig: { size: data.length, sha256 } }
  const { downloadKit, equipmentBytes } = await import('/src/real3d/kit/download.ts')
  const cache = await caches.open('campus-kit-v1-rig')
  const calls = []
  let scenario = '', cancelled = 0
  const stalledStream = () => new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array([1])) },
    cancel() { cancelled++ },
  })
  window.fetch = async (url, { headers, signal }) => {
    if (!headers?.Range) {
      calls.push('whole')
      return new Response(scenario === 'invalid' ? 'not a model' : data)
    }
    const [start, end] = headers.Range.match(/\d+/g).map(Number)
    calls.push(start / chunk)
    if (scenario === 'ignored') return new Response(data)
    if (scenario === 'abort' && start) {
      return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
    }
    if (scenario === 'interrupted' && start === chunk && calls.filter(i => i === 1).length === 1)
      throw new TypeError('connection reset')
    if (scenario === 'stall' && start === chunk && calls.filter(i => i === 1).length === 1)
      return new Response(stalledStream(), { status: 206 })
    const partial = data.slice(start, end + 1)
    if (scenario === 'wrong' || scenario === 'invalid') partial[0] = 99
    return new Response(partial, { status: 206 })
  }
  const check = (ok, message) => {
    if (!ok) throw Error(scenario + ' ' + message + ' (' + calls + ')')
  }
  const key = () => location.origin + '/assets/model-' + scenario + '.glb'
  async function run(name, expected) {
    scenario = name
    calls.length = 0
    const result = await downloadKit('rig', key())
    check((await digest(result)) === sha256, 'wrong model')
    check(calls.slice().sort().join() === expected, 'unexpected requests')
    for (let i = 0; i < 100; i++) {
      const keys = await cache.keys()
      if (keys.length === 1 && keys[0].url === key()) return
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    throw Error('Did not replace the previous entry')
  }
  await run('interrupted', '0,1,1,2')
  await run('interrupted', '')
  // A corrupted cache entry of the correct length must never reach the parser.
  await cache.put(key(), new Response(new Uint8Array(data.length)))
  await run('interrupted', '0,1,1,2')
  await run('ignored', '0')
  await run('wrong', '0,1,2,whole')
  scenario = 'invalid'
  calls.length = 0
  const invalid = await downloadKit('rig', key()).catch(error => error)
  check(invalid instanceof Error && !await cache.match(key()), 'accepted a bad fallback')
  scenario = 'abort'
  calls.length = 0
  const controller = new AbortController()
  const pending = downloadKit('rig', key(), controller.signal).catch(error => error)
  for (let i = 0; i < 100 && calls.length < 3; i++) await new Promise(resolve => setTimeout(resolve, 10))
  controller.abort()
  check((await pending).name === 'AbortError' && calls.length === 3 && !await cache.match(key()),
    'continued after leaving the scene')
  // Advance only the kit's inactivity timer. No real network requests or
  // long wall-clock delays are required to exercise a partially read body.
  const originalTimeout = window.setTimeout
  window.setTimeout = (fn, ms, ...args) => originalTimeout(fn, ms === 12000 ? 250 : ms, ...args)
  try {
    await run('stall', '0,1,1,2')
    check(cancelled === 1, 'stalled range not released')
    scenario = 'slow and active'
    let attempts = 0
    window.fetch = async () => {
      attempts++
      return new Response(new ReadableStream({
        async start(c) {
          for (let i = 0; i < 6; i++) {
            await new Promise(done => originalTimeout(done, 65))
            c.enqueue(new Uint8Array([i]))
          }
          c.close()
        },
      }))
    }
    const result = await equipmentBytes(key())
    check(result.byteLength === 6 && attempts === 1, 'restarted an active download')
    scenario = 'stalled headers'
    let headers = 0
    window.fetch = async (_, { signal }) => ++headers === 1
      ? new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
      : new Response('ok')
    check((await equipmentBytes(key())).byteLength === 2 && headers === 2, 'missing header retry')
    scenario = 'stalled body'
    window.fetch = async () => new Response(stalledStream())
    const failure = await equipmentBytes(key()).catch(e => e)
    check(failure.name === 'TimeoutError' && cancelled === 3, 'unbounded or missing body retry')
    scenario = 'cancelled body'
    const leave = new AbortController()
    const cancelledDownload = equipmentBytes(key(), leave.signal).catch(e => e)
    await new Promise(done => originalTimeout(done, 10))
    leave.abort()
    check((await cancelledDownload).name === 'AbortError' && cancelled === 4, 'retried after cancellation')
  } finally {
    window.setTimeout = originalTimeout
  }
  Object.defineProperty(window, 'caches', { get() { throw new Error('storage denied') } })
  calls.length = 0
  scenario = 'noStorage'
  window.fetch = async () => { calls.push('whole'); return new Response(data) }
  check(await digest(await downloadKit('rig', key())) === sha256 && calls.join() === 'whole',
    'blocked storage prevented a normal fetch')
  return { verified: true, retryOnlyMissing: true, cacheRecovery: true, fallback: true, aborted: true, stallRecovery: true }
})
