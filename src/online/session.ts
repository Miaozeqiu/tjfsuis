import {
  blendPose, buttons, decode, encode, flags, roomPattern,
  type Input, type Pose, type Rules, type Snapshot,
} from './protocol'
import type { XZ } from '../binhai3d/model'
import { captureDefeat, fatalHit, type Defeat } from './defeat'

type Status = 'off' | 'joining' | 'connected' | 'retrying' | 'error'
export type Standing = Pick<Pose, 'id' | 'kills' | 'deaths' | 'skin'> & { bot: boolean }
export type Elimination = {
  killerBot?: boolean
  victimBot?: boolean
  key: number
  killer: number
  victim: number
  weapon: number
  headshot: boolean
  time: number
}
export const feedDuration = 5000

// Repeated snapshots of a dead player contain the same lethal blow. Only
// announce a transition we actually witnessed, never one on initial sync.
export function updateFeed(feed: Elimination[], before: Snapshot | undefined, frame: Snapshot) {
  if (!before || frame.round !== before.round || frame.phase !== 1) {
    if (feed.length) feed.length = 0
    return
  }
  while (feed.length && frame.time - feed[0]!.time >= feedDuration) feed.shift()
  for (const victim of frame.players.values()) {
    if (victim.hp || !victim.by || victim.by > 24 || victim.by === victim.id) continue
    const old = before.players.get(victim.id)
    if (
      !old?.hp ||
      old.life !== victim.life ||
      (old.flags ^ victim.flags) & flags.bot ||
      old.deaths + 1 !== victim.deaths
    )
      continue
    // Zero is unreported on older servers. Never infer a weapon from the
    // killer's current inventory, which may have changed after firing.
    const { weapon, headshot } = fatalHit(victim.fatal)
    const killer = frame.players.get(victim.by) ?? before.players.get(victim.by)
    feed.push({
      key: frame.tick * 32 + victim.id, killer: victim.by, victim: victim.id,
      ...((killer?.flags ?? 0) & flags.bot ? {killerBot:true} : {}),
      ...(victim.flags & flags.bot ? {victimBot:true} : {}),
      weapon, headshot, time: frame.time,
    })
    if (feed.length > 5) feed.shift()
  }
}

export function roomState() {
  return {
    status: 'off' as Status, error: '', room: '', id: 0, count: 0, bots: 0, flash: 0, ping: 0, phase: 0, round: 0,
    left: 0, hp: 100, respawn: 0, shield: false, held: false, stunned: false, holding: 0,
    kills: 0, deaths: 0, by: 0, hit: 0, damaged: 0, feed: [] as Elimination[], standings: [] as Standing[],
    defeat: undefined as Defeat | undefined,
  }
}
export type RoomState = ReturnType<typeof roomState>
export function endpoint() {
  return import.meta.env.VITE_ARENA_URL?.trim() || ''
}

const failure: Record<string, string> = {
  full: '房间已满，请加入其他房间。', busy: '现在加入的人很多，请稍后重试。',
  missing: '未找到这个房间，请确认玩法和房间码。', invalid: '房间码有误，请重新输入。',
  mode: '当前玩法暂时无法加入。', timeout: '连接超时，请检查网络后重试。',
  expired: '座位已释放，请重新加入房间。',
  broken: '连接已断开，请重新加入。', incompatible: '联机版本已更新，请刷新页面。',
}

type Predicted = { seq: number; x: number; z: number; time: number }
export class Room {
  readonly mode: Rules
  readonly hud: RoomState
  private readonly address: string
  private socket?: WebSocket
  private ticket = ''
  private target = ''
  private skin = 0
  private bots = 0
  private timeout = 0
  private retryAt = 0
  private tries = 0
  private lastFrame = 0
  private seq = 0
  private lastSend = 0
  private mask = -1
  private seen = 0
  private rendered = 0
  private standings = ''
  private history: Snapshot[] = []
  readonly falls = new Map<number, Defeat>()
  private predicted: Predicted[] = []
  private errorX = 0
  private errorZ = 0
  private lastShot = -Infinity
  private previousAck = -1
  private latency = 0
  private nextPing = 0
  self?: Pose
  generation = 0

  constructor(mode: Rules, hud: RoomState, address = endpoint()) {
    this.mode = mode
    this.hud = hud
    this.address = address
  }
  get projectiles() {
    return this.history.at(-1)?.projectiles
  }
  get blocked() {
    return !this.self || this.hud.status !== 'connected' || this.hud.phase === 2 || !this.self.hp
  }
  get frozen() {
    return this.mode === 'party' && !!(this.self && this.self.flags & (flags.held | flags.stunned))
  }
  get canSyncAmmo() {
    return performance.now() - this.lastShot > Math.max(230, this.latency * 1.5) && !this.blocked
  }
  open(target: string, skin: number, bots = 0) {
    this.close()
    if (!this.address) return this.fail('broken')
    if (target && target !== 'new' && !roomPattern.test(target)) return this.fail('invalid')
    this.target = target
    this.bots = bots
    this.skin = skin
    this.hud.status = 'joining'
    this.connect()
  }
  private connect() {
    clearTimeout(this.timeout)
    const reconnect = this.ticket !== ''
    let ws: WebSocket
    try {
      ws = new WebSocket(this.address)
    } catch {
      this.fail('broken')
      return
    }
    this.socket = ws
    ws.binaryType = 'arraybuffer'
    ws.onopen = () => {
      if (ws !== this.socket) return
      ws.send(
        JSON.stringify({
          mode: this.mode,
          room: this.target,
          skin: this.skin,
          resume: this.ticket,
          ...(this.mode === 'cs2'
            ? { arsenal: 1, impacts: true, smoke: true, bots: this.target === 'new' ? this.bots : 0 }
            : {}),
        }),
      )
    }
    let admitted = false
    const volumes: import('./smokeWire').SmokeCache = new Map()
    ws.onmessage = ({ data }) => {
      if (ws !== this.socket) return
      if (typeof data === 'string') {
        if (admitted) return this.fail('incompatible')
        let w
        try { w = JSON.parse(data) } catch { return this.fail('incompatible') }
        if (w?.error) return this.fail(w.error)
        if (
          !w ||
          (this.mode === 'cs2' && w.arsenal !== 1) ||
          !Number.isInteger(w.id) ||
          !roomPattern.test(w.room) ||
          !w.resume
        )
          return this.fail('incompatible')
        this.hud.id = w.id
        this.hud.room = this.target = w.room
        this.ticket = w.resume
        admitted = true
        return
      }
      const now = performance.now()
      const snap = admitted && data instanceof ArrayBuffer && decode(data, now, this.mode, volumes)
      const me = snap && snap.players.get(this.hud.id)
      if (!me || !snap) return this.fail('incompatible')
      if (this.hud.status !== 'connected') {
        this.history.length = 0
        this.predicted.length = 0
        this.rendered = 0
        this.retryAt = this.tries = 0
        this.generation++
        this.self = undefined
        this.mask = -1
        this.hud.status = 'connected'
        clearTimeout(this.timeout)
        this.timeout = window.setTimeout(() => this.watchdog(ws), 2200)
      }
      this.lastFrame = now
      this.receive(snap, me)
    }
    ws.onclose = () => { if (ws === this.socket) this.dropped() }
    this.timeout = window.setTimeout(() => {
      if (ws === this.socket) this.dropped()
    }, reconnect ? 2800 : 8500)
  }
  private watchdog(ws: WebSocket) {
    if (ws !== this.socket) return
    if (performance.now() - this.lastFrame > 2800) return this.dropped()
    this.timeout = window.setTimeout(() => this.watchdog(ws), 1200)
  }
  private dropped() {
    this.disconnect(false)
    this.hud.feed.length = 0
    if (!this.ticket) return this.fail('timeout')
    const now = performance.now()
    if (!this.retryAt) this.retryAt = now
    if (now - this.retryAt > 9600 || this.tries >= 5) return this.fail('broken')
    this.hud.status = 'retrying'
    this.timeout = window.setTimeout(() => this.connect(), Math.min(1800, 300 * 2 ** this.tries++))
  }
  private disconnect(leave: boolean) {
    clearTimeout(this.timeout)
    const ws = this.socket
    this.socket = undefined
    if (!ws) return
    if (!leave || ws.readyState !== WebSocket.OPEN) {
      ws.close()
      return
    }
    // The empty command gives up the seat. The arena then sends Close.
    // Starting a second handshake here can race WebKit's outgoing frames.
    // Keep this timer local to the old socket, even if we immediately rejoin.
    const fallback = window.setTimeout(() => {
      if (ws.readyState === WebSocket.OPEN) ws.close(1000)
    }, 1000)
    ws.onclose = () => clearTimeout(fallback)
    ws.send(new ArrayBuffer(0))
  }
  private fail(reason: string) {
    this.close()
    this.hud.error = failure[reason] || failure.broken!
    this.hud.status = 'error'
  }
  close() {
    this.disconnect(true)
    this.self = undefined
    this.ticket = this.standings = ''
    this.tries = this.retryAt = this.seen = this.latency = this.nextPing = 0
    this.history.length = this.predicted.length = 0
    this.falls.clear()
    this.resetError()
    Object.assign(this.hud, roomState())
  }
  private receive(frame: Snapshot, p: Pose) {
    const hud = this.hud, prev = this.self
    if (prev?.life === p.life) {
      if (prev.hit !== p.hit) hud.hit++
      if (prev.hp > p.hp || (p.flags & flags.stunned && !(prev.flags & flags.stunned))) hud.damaged++
    } else {
      this.resetError()
      hud.damaged = hud.hit = 0
    }
    if (this.mode === 'cs2') {
      const before = this.history.at(-1)
      updateFeed(hud.feed, before, frame)
      // A corpse may still be on screen after its kill has left the
      // five-entry feed. Retain one immutable impact per defeated seat.
      if (!before || frame.round !== before.round) this.falls.clear()
      for (const [id, hit] of this.falls) {
        const q = frame.players.get(id)
        if (!q || q.hp || q.life !== hit.life || q.deaths !== hit.deaths)
          this.falls.delete(id)
      }
      for (const q of frame.players.values())
        if (!q.hp && !this.falls.has(q.id))
          this.falls.set(q.id, captureDefeat(q, frame.time, frame, before))
      hud.defeat = this.falls.get(p.id)
    }
    this.self = p
    this.history.push(frame)
    if (this.history.length > 8) this.history.shift()
    hud.count = frame.players.size
    hud.phase = frame.phase
    hud.left = frame.left
    hud.round = frame.round
    hud.hp = p.hp
    hud.flash = this.mode === 'cs2' && p.hp ? p.fatal / 64 : 0
    hud.respawn = p.hp ? 0 : Math.max(1, Math.ceil(p.ammo / 10))
    hud.shield = !!(p.flags & flags.shield)
    hud.stunned = !!(p.flags & flags.stunned)
    hud.held = this.mode === 'party' && !!(p.flags & flags.held)
    hud.holding = p.holding
    hud.by = p.by
    hud.kills = p.kills
    hud.deaths = p.deaths
    let key = ''
    for (const q of frame.players.values())
      key += [q.id, q.kills, q.deaths, q.skin, q.flags & flags.bot].join('.') + '/'
    if (key !== this.standings) {
      hud.standings = Array.from(frame.players.values(), ({ id, kills, deaths, skin, flags: f }) => ({ id, kills, deaths, skin, bot: this.mode === 'cs2' && !!(f & flags.bot) }))
        .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id)
      hud.bots = hud.standings.filter(p=>p.bot).length
      this.standings = key
    }
    const predicted = this.predicted.find(v => v.seq === p.ack)
    if (predicted && this.previousAck !== p.ack) {
      this.previousAck = p.ack
      const ms = Math.min(2000, frame.time - predicted.time)
      this.latency = this.latency ? this.latency * .87 + ms * .13 : ms
      if (frame.time > this.nextPing) {
        this.nextPing = frame.time + 1500
        hud.ping = Math.round(this.latency)
      }
      this.errorX = p.x - predicted.x
      this.errorZ = p.z - predicted.z
    } else if (!predicted || this.frozen) {
      this.errorX = this.errorZ = 0
    }
  }
  resetError() {
    this.errorX = this.errorZ = 0
    this.predicted.length = 0
    this.previousAck = -1
  }
  correct(eye: XZ, dt: number) {
    const p = this.self
    if (!p || this.blocked) return false
    const forced = this.frozen || Math.hypot(p.x - eye[0], p.z - eye[1]) > 3
    const x = forced ? p.x - eye[0] : this.errorX
    const z = forced ? p.z - eye[1] : this.errorZ
    const length = Math.hypot(x, z)
    if (length < (forced ? .003 : .046)) return false
    const gain = length > 1.85 ? 1 : 1 - Math.exp(-dt * (forced ? 32 : 12))
    const dx = x * gain, dz = z * gain
    eye[0] += dx
    eye[1] += dz
    // Keep positions saved after the acknowledged command in the same
    // coordinate space. Otherwise one error is paid back every message.
    for (const v of this.predicted) { v.x += dx; v.z += dz }
    this.errorX -= dx
    this.errorZ -= dz
    return true
  }
  send(input: Input, eye: XZ, urgent = false) {
    const ws = this.socket
    if (!ws || this.hud.status !== 'connected' || ws.readyState !== WebSocket.OPEN) return
    const now = performance.now()
    const changed = input.mask !== this.mask
    if (!urgent && !changed && now - this.lastSend < (input.mask & buttons.idle ? 160 : 32)) return
    if (ws.bufferedAmount > 4096) return
    this.lastSend = now
    this.mask = input.mask
    if (input.mask & buttons.fire) this.lastShot = now
    const seq = this.seq = (this.seq + 1) & 0xffff
    this.skin = input.skin
    this.predicted.push({ seq, x: eye[0], z: eye[1], time: now })
    if (this.predicted.length > 48) this.predicted.shift()
    ws.send(encode(seq, this.seen, input))
  }
  // The local controller predicts immediately. Other players are displayed
  // on one delayed timeline. The server knows the exact tick we aimed at.
  visit(now: number, render: (p: Pose) => void) {
    const history = this.history, last = history[history.length - 1]
    if (!last) return
    const tick = Math.max(this.rendered, Math.min(last.tick, last.tick - 5 + Math.max(0, now - last.time) * .064))
    this.rendered = tick
    this.seen = Math.round(tick)
    let i = history.length - 1
    while (i > 0 && history[i - 1]!.tick >= tick) i--
    const b = history[i]!, a = history[Math.max(0, i - 1)]!
    const frac = (tick - a.tick) / Math.max(1, b.tick - a.tick)
    for (const [id, p] of b.players) {
      const current = last.players.get(id)
      if (!current || id === this.hud.id) continue
      const prev = a.players.get(id)
      // A player may take a full room's bot seat within a single snapshot.
      // Never interpolate the two characters or replay the previous shot.
      if (this.mode === 'cs2' && (p.flags ^ current.flags) & flags.bot) continue
      // A confirmed kill releases the exact same body at the same pose on
      // both ends. Do not interpolate an alive transform across the hit.
      if (this.mode === 'cs2' && (!current.hp || !p.hp || current.life !== p.life)) {
        render(current)
        continue
      }
      const changed = this.mode === 'cs2' && prev && (prev.flags ^ p.flags) & flags.bot
      render(changed ? p : blendPose(prev, p, frac))
    }
  }
}
