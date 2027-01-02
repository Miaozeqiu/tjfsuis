// Small deterministic v1 snapshots exercise the feed independently of the
// live two-browser test, including the cases that need several simultaneous deaths.
async page => page.evaluate(async () => {
  const { decode } = await import('/src/online/protocol.ts')
  const { feedDuration, updateFeed } = await import('/src/online/session.ts')
  const check = (ok, reason) => { if (!ok) throw Error(reason) }
  function snapshot(tick, deaths = [], mode = 'cs2') {
    const data = new ArrayBuffer(12 + 28 * 8)
    const view = new DataView(data)
    view.setUint32(0, tick, true)
    view.setUint8(8, 1)
    view.setUint8(9, 8)
    view.setUint16(10, 1, true)
    for (let i = 0, p = 12; i < 8; i++, p += 28) {
      view.setUint8(p, i + 1)
      view.setUint8(p + 3, 2) // current weapon can differ from the lethal one
      const dead = deaths[i] !== undefined
      view.setUint8(p + 14, dead ? 0 : 100)
      view.setUint8(p + 16, deaths[i] || 0)
      view.setUint8(p + 21, dead ? 8 : 0)
      view.setUint16(p + 24, dead ? 1 : 0, true)
    }
    return decode(data, tick * 1000 / 64, mode)
  }
  const log = []
  const start = snapshot(3), one = snapshot(6, [5])
  updateFeed(log, undefined, one)
  check(log.length === 0, 'late join replayed a kill')
  updateFeed(log, start, one)
  check(log.length === 1 && log[0].killer === 8 && log[0].victim === 1, 'killer and victim')
  check(log[0].weapon === 0 && log[0].headshot, 'fatal weapon changed')
  updateFeed(log, one, snapshot(9, [5]))
  check(log.length === 1, 'duplicate kill')
  const burst = snapshot(12, [5, 6, 1, 2, 3, 0, 5])
  updateFeed(log, one, burst)
  check(log.map(e => e.victim).join() === '3,4,5,6,7', 'lost recent events')
  check(log.map(e => e.weapon).join() === '0,1,2,-1,0' && !log[2].headshot, 'wrong icon')
  check(new Set(log.map(e => e.key)).size === log.length, 'unstable row keys')
  updateFeed(log, burst, { ...burst, time: burst.time + feedDuration })
  check(!log.length, 'did not expire')
  updateFeed(log, start, one)
  updateFeed(log, one, { ...start, round: 2 })
  check(!log.length, 'leaked across round')
  updateFeed(log, start, one)
  updateFeed(log, undefined, one)
  check(!log.length, 'replayed after reconnect')
  const held = snapshot(9, [7], 'party').players.get(1)
  check(held.holding === 7 && !held.fatal && !one.players.get(1).holding, 'cross-mode wire fields')
  const { checkMedal } = await import('/scripts/fixtures/kill-medal.js')
  await checkMedal(check)
  return { limit: 5, feedDuration, reconnect: true, roundReset: true, medal: true }
})
