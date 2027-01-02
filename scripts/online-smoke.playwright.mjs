// Local integration test. Use an arena that allows the origin
// http://127.0.0.1:5286. All connections go to one new private room.
import { createServer } from 'vite'
import { chromium } from 'playwright'

const port = Number(process.env.SMOKE_TEST_PORT || 5286)
const arena = 'ws://127.0.0.1:' + Number(process.env.ARENA_PORT || 3003) + '/play/v1'
const vite = await createServer({
  base: '/',
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false, open: false, watch: null },
  cacheDir: 'node_modules/.vite-smoke-test',
  plugins: [
    {
      name: 'wire-fixture',
      configureServer(server) {
        server.middlewares.use('/__wire', (_, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html>')
        })
      },
    },
  ],
})
let browser
try {
  await vite.listen()
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined })
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + port + '/__wire')
  console.log(
    await page.evaluate(async address => {
      const { encode, decode, buttons } = await import('/src/online/protocol.ts')
      const { smoke } = await import('/src/real3d/throwPhysics.ts')
      const peers = []
      let error = ''
      const check = (ok, reason) => {
        if (!ok) throw Error(reason)
      }
      async function wait(label, condition, ms = 5000) {
        const until = performance.now() + ms
        while (!condition()) {
          check(!error, error)
          check(
            performance.now() < until,
            label +
              ' timed out ' +
              peers
                .map(p => {
                  const self = p.last?.players.get(p.info?.id)
                  return [self?.weapon, self?.hp, self?.ack, p.last?.tick, p.fields].join('/')
                })
                .join(' '),
          )
          await new Promise(resolve => setTimeout(resolve, 18))
        }
      }
      async function enter(room, resume, modern = true) {
        let seq = 0
        const socket = new WebSocket(address)
        socket.binaryType = 'arraybuffer'
        const p = {
          socket,
          cache: new Map(),
          fields: 0,
          bytes: 0,
          received: 0,
          traces: 0,
          send(weapon, mask = 0, pitch = 0, yaw = 0) {
            socket.send(encode(++seq, p.last.tick, { weapon, mask, pitch, yaw, skin: 0, dx: 0, dz: 0 }))
          },
          active() {
            return p.last?.projectiles.filter(v => v.active && v.weapon === smoke) ?? []
          },
        }
        peers.push(p)
        socket.onopen = () =>
          socket.send(JSON.stringify({ mode: 'cs2', room, arsenal: 1, impacts: true, smoke: modern, resume }))
        socket.onerror = () => (error = 'WebSocket error')
        socket.onmessage = ({ data }) => {
          if (typeof data === 'string') {
            p.info = JSON.parse(data)
            if (p.info.error) error = 'Admission ' + p.info.error
            return
          }
          const view = new DataView(data)
          const snap = decode(data, performance.now(), 'cs2', p.cache)
          if (!snap) {
            error = 'Rejected valid frame of ' + data.byteLength + ' bytes'
            return
          }
          if (view.getUint8(8) & 128) {
            if (!modern) error = 'Extension sent to legacy viewer'
            p.fields += view.getUint8(data.byteLength - 6)
            p.bytes += data.byteLength - view.getUint16(data.byteLength - 8, true)
          }
          p.last = snap
          p.received++
          const list = p.active()
          if (modern && list.some(v => !v.volume)) error = 'Missing cloud on signed-in client'
          if (list[0]?.cuts?.traces.length) p.traces++
        }
        await wait('welcome', () => p.info && p.last)
        return p
      }
      function sameGrid(a, b) {
        check(
          a.maxCost === b.maxCost && a.arrival.length === 32768 && a.arrival.every((v, i) => b.arrival[i] === v),
          'Different voxel grids',
        )
      }
      async function toss(p) {
        const me = () => p.last.players.get(p.info.id)
        const count = p.active().length
        const at = p.last.tick
        p.send(smoke)
        await wait('selection', () => me()?.weapon === smoke && p.last.tick >= at + 25)
        const when = p.last.tick
        p.send(smoke, buttons.fire | buttons.alt, 1.3, Math.PI / 2)
        await wait('deployed smoke', () => p.active().length > count)
        check(p.last.tick >= when + 12, 'smoke did not fly')
      }
      const host = await enter('new')
      const room = host.info.room
      const observer = await enter(room)
      const legacy = await enter(room, undefined, false)
      await toss(host)
      await wait('shared field', () => observer.cache.size === 1 && legacy.active().length === 1)
      const first = host.active()[0]
      sameGrid(first.volume, observer.cache.get(first.id))
      check(!legacy.cache.size && !legacy.fields, 'incorrect protocol downgrade')
      const late = await enter(room)
      sameGrid(first.volume, late.cache.get(first.id))
      host.send(0)
      const selected = host.last.tick
      await wait('rifle', () => host.last.tick > selected + 28 && host.last.players.get(host.info.id).weapon === 0)
      const self = host.last.players.get(host.info.id)
      host.send(0, buttons.fire, 0.16, Math.atan2(first.x - self.x, self.z - first.z))
      await wait('shot tunnel', () => host.traces && observer.traces && late.traces)
      await toss(observer)
      await wait('second volume', () => host.cache.size === 2 && late.cache.size === 2)
      check(host.cache.get(first.id) === first.volume, 'second landing invalidated an existing field')
      for (const c of [host, observer, late]) {
        check(c.fields === 2, 'expected two grids, got ' + c.fields)
        for (const [id, v] of host.cache) sameGrid(v, c.cache.get(id))
      }
      late.socket.close()
      await wait('disconnect', () => late.socket.readyState === WebSocket.CLOSED)
      const again = await enter(room, late.info.resume)
      check(again.info.id === late.info.id && again.fields === 2, 'resume did not restore both volumes')
      for (const [id, v] of host.cache) sameGrid(v, again.cache.get(id))
      await wait('last field expired', () => !host.cache.size && !observer.cache.size && !again.cache.size, 21500)
      check(!error, error)
      for (const p of peers) p.socket.close()
      return peers.map(p => ({ fields: p.fields, packets: p.received, traces: p.traces, bytes: p.bytes }))
    }, arena),
  )
} finally {
  await browser?.close()
  await vite.close()
}
