/**
 * Seagull critter — port of StardewValley.BellsAndWhistles.Seagull + Critter base.
 * Texture: TileSheets/critters.png (32×32 frames, baseFrame 0).
 */

export const SEAGULL_WALKING = 0
export const SEAGULL_FLYING_AWAY = 1
export const SEAGULL_SWIMMING = 2
export const SEAGULL_STOPPED = 3

const WALK_SPEED = 2
const FLY_SPEED = 4
const SPRITE_W = 32
const SPRITE_H = 32
const DRAW_SCALE = 4
const GRAVITY = 0.25

export type AnimFrame = {
  frame: number
  ms: number
  /** Called when this frame begins (vanilla FarmerSprite end-of-frame / hop). */
  onStart?: () => void
}

export type SeagullEnv = {
  mapW: number
  mapH: number
  tileSize: number
  /** Farmer standing pixel (feet). */
  farmerX: number
  farmerY: number
  isWaterTile: (tx: number, ty: number) => boolean
  /** CanItemBePlacedHere approximation — walkable empty land. */
  canPlaceItem: (tx: number, ty: number) => boolean
  /** Buildings Passable property present. */
  buildingsPassable: (tx: number, ty: number) => boolean
  /** isCollidingPosition for seagull BB after deltaX. */
  collidesAt: (boxX: number, boxY: number, boxW: number, boxH: number) => boolean
  random: () => number
  nextBool: () => boolean
}

export class Seagull {
  positionX: number
  positionY: number
  startingX: number
  startingY: number
  baseFrame = 0
  state: number
  moveLeft: boolean
  flip = false
  characterCheckTimer = 200
  gravityAffectedDY = 0
  yOffset = 0
  yJumpOffset = 0
  currentFrame = 0
  loop = false
  frames: AnimFrame[] | null = null
  frameIndex = 0
  frameTimer = 0

  constructor(x: number, y: number, startingState: number, moveLeft: boolean) {
    this.positionX = x
    this.positionY = y
    this.startingX = x
    this.startingY = y
    this.state = startingState
    this.moveLeft = moveLeft
    this.currentFrame = this.baseFrame
  }

  hop = () => {
    this.gravityAffectedDY = -4
  }

  getBoundingBox(xOffset: number, yOffset: number) {
    // Critter.getBoundingBox: (pos.X-32+ox, pos.Y-16+oy, 64, 32)
    return {
      x: Math.floor(this.positionX - 32 + xOffset),
      y: Math.floor(this.positionY - 16 + yOffset),
      w: 64,
      h: 32,
    }
  }

  setCurrentAnimation(frames: AnimFrame[]) {
    this.frames = frames
    this.frameIndex = 0
    this.frameTimer = frames[0]?.ms ?? 0
    if (frames[0]) {
      this.currentFrame = frames[0].frame
      frames[0].onStart?.()
    }
  }

  private animateOnce(elapsedMs: number) {
    if (!this.frames?.length) return
    this.frameTimer -= elapsedMs
    while (this.frameTimer <= 0 && this.frames) {
      this.frameIndex++
      if (this.frameIndex >= this.frames.length) {
        if (this.loop) {
          this.frameIndex = 0
        } else {
          this.frames = null
          this.frameIndex = 0
          return
        }
      }
      const f = this.frames[this.frameIndex]
      this.currentFrame = f.frame
      this.frameTimer += f.ms
      f.onStart?.()
    }
  }

  /**
   * @returns true when off-map (remove from list), matching Critter.update.
   */
  update(elapsedMs: number, env: SeagullEnv): boolean {
    this.characterCheckTimer -= elapsedMs
    if (this.characterCheckTimer < 0) {
      const tileX = this.positionX / 64
      const tileY = this.positionY / 64
      const farmerTileX = env.farmerX / env.tileSize
      const farmerTileY = env.farmerY / env.tileSize
      const dist = Math.hypot(farmerTileX - tileX, farmerTileY - tileY)
      this.characterCheckTimer = 200
      if (dist <= 4 && this.state !== SEAGULL_FLYING_AWAY) {
        // sound seagulls @ 25% — no audio yet
        this.state = SEAGULL_FLYING_AWAY
        this.moveLeft = env.farmerX > this.positionX
        this.setCurrentAnimation([
          { frame: this.baseFrame + 10, ms: 80 },
          { frame: this.baseFrame + 11, ms: 80 },
          { frame: this.baseFrame + 12, ms: 80 },
          { frame: this.baseFrame + 13, ms: 100 },
        ])
        this.loop = true
      }
    }

    switch (this.state) {
      case SEAGULL_WALKING: {
        const delta = this.moveLeft ? -WALK_SPEED : WALK_SPEED
        const box = this.getBoundingBox(delta, 0)
        if (!env.collidesAt(box.x, box.y, box.w, box.h)) {
          this.positionX += delta
        }
        if (env.random() < 0.005) {
          this.state = SEAGULL_STOPPED
          this.loop = false
          this.frames = null
          this.currentFrame = 0
        }
        break
      }
      case SEAGULL_SWIMMING:
        // Bob handled in updateSwimBob(totalMs); splash TemporaryAnimatedSprite omitted (no animations sheet).
        this.currentFrame = this.baseFrame + 9
        break
      case SEAGULL_FLYING_AWAY: {
        this.positionX += this.moveLeft ? -FLY_SPEED : FLY_SPEED
        this.yOffset -= 2
        break
      }
      case SEAGULL_STOPPED: {
        if (env.random() < 0.003 && this.frames == null) {
          this.loop = false
          switch (Math.floor(env.random() * 4)) {
            case 0: {
              const frames: AnimFrame[] = [
                { frame: this.baseFrame + 2, ms: 100 },
                { frame: this.baseFrame + 3, ms: 100 },
                { frame: this.baseFrame + 4, ms: 200 },
                { frame: this.baseFrame + 5, ms: 200 },
              ]
              const extra = Math.floor(env.random() * 5)
              for (let i = 0; i < extra; i++) {
                frames.push({ frame: this.baseFrame + 4, ms: 200 })
                frames.push({ frame: this.baseFrame + 5, ms: 200 })
              }
              this.setCurrentAnimation(frames)
              break
            }
            case 1:
              this.setCurrentAnimation([
                { frame: 6, ms: 500 + Math.floor(env.random() * 3500) },
              ])
              break
            case 2: {
              const frames: AnimFrame[] = [
                { frame: this.baseFrame + 6, ms: 500 },
                { frame: this.baseFrame + 7, ms: 100, onStart: this.hop },
                { frame: this.baseFrame + 8, ms: 100 },
              ]
              const extra = Math.floor(env.random() * 3)
              for (let i = 0; i < extra; i++) {
                frames.push({ frame: this.baseFrame + 7, ms: 100 })
                frames.push({ frame: this.baseFrame + 8, ms: 100 })
              }
              this.setCurrentAnimation(frames)
              break
            }
            case 3:
              this.state = SEAGULL_WALKING
              this.setCurrentAnimation([
                { frame: this.baseFrame, ms: 200 },
                { frame: this.baseFrame + 1, ms: 200 },
              ])
              this.loop = true
              this.moveLeft = env.nextBool()
              if (env.random() < 0.33) {
                this.moveLeft = this.positionX > this.startingX
              }
              break
          }
        } else if (this.frames == null) {
          this.currentFrame = this.baseFrame
        }
        break
      }
    }

    this.flip = !this.moveLeft
    this.animateOnce(elapsedMs)

    if (this.gravityAffectedDY < 0 || this.yJumpOffset < 0) {
      this.yJumpOffset += this.gravityAffectedDY
      this.gravityAffectedDY += GRAVITY
    }

    const mapWpx = env.mapW * env.tileSize
    const mapHpx = env.mapH * env.tileSize
    if (
      this.positionX < -128 ||
      this.positionY < -128 ||
      this.positionX > mapWpx ||
      this.positionY > mapHpx
    ) {
      return true
    }
    return false
  }

  /** Call each frame before update for swimming bob (needs total game ms). */
  updateSwimBob(totalMs: number) {
    if (this.state !== SEAGULL_SWIMMING) return
    this.currentFrame = this.baseFrame + 9
    if ((totalMs + Math.floor(this.positionX) * 4) % 2000 < 1000) {
      this.yOffset = 2
    } else {
      this.yOffset = 0
    }
  }

  draw(ctx: CanvasRenderingContext2D, sheet: HTMLImageElement) {
    const cols = Math.max(1, Math.floor(sheet.naturalWidth / SPRITE_W))
    const frame = this.currentFrame
    const sx = (frame % cols) * SPRITE_W
    const sy = Math.floor(frame / cols) * SPRITE_H
    const dx = this.positionX - 64
    const dy = this.positionY - 128 + this.yJumpOffset + this.yOffset
    const dw = SPRITE_W * DRAW_SCALE
    const dh = SPRITE_H * DRAW_SCALE

    // Soft feet shadow (Critter.draw shadowTexture stand-in)
    const shadowAlpha = 1 - Math.min(1, Math.abs((this.yJumpOffset + this.yOffset) / 64))
    const shadowScale = 3 + Math.max(-3, (this.yJumpOffset + this.yOffset) / 64)
    ctx.save()
    ctx.globalAlpha = 0.35 * shadowAlpha
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.ellipse(this.positionX, this.positionY - 4, 6 * shadowScale, 3 * shadowScale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    ctx.save()
    if (this.flip) {
      ctx.translate(dx + dw, dy)
      ctx.scale(-1, 1)
      ctx.drawImage(sheet, sx, sy, SPRITE_W, SPRITE_H, 0, 0, dw, dh)
    } else {
      ctx.drawImage(sheet, sx, sy, SPRITE_W, SPRITE_H, dx, dy, dw, dh)
    }
    ctx.restore()
  }
}

function getPositionsInClusterAroundThisTile(
  startX: number,
  startY: number,
  number: number,
): { x: number; y: number }[] {
  // Utility.getPositionsInClusterAroundThisTile — BFS; Contains only checks `tiles` (vanilla).
  const open: { x: number; y: number }[] = [{ x: startX, y: startY }]
  const tiles: { x: number; y: number }[] = []
  const inTiles = (x: number, y: number) => tiles.some((t) => t.x === x && t.y === y)
  while (tiles.length < number && open.length) {
    const current = open.shift()!
    tiles.push(current)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = current.x + dx
      const ny = current.y + dy
      if (!inTiles(nx, ny)) open.push({ x: nx, y: ny })
    }
  }
  return tiles
}

/**
 * Beach.resetLocalState seagull spawn.
 * Cluster around random tile; keep only x<23 or x>46; land placeable or water.
 */
export function spawnBeachSeagulls(env: Omit<SeagullEnv, 'farmerX' | 'farmerY'>): Seagull[] {
  const out: Seagull[] = []
  const numSeagulls = Math.floor(env.random() * 6) // Next(6) → 0..5
  const startX = Math.floor(env.random() * env.mapW)
  const startY = 12 + Math.floor(env.random() * Math.max(1, env.mapH - 12))
  const cluster = getPositionsInClusterAroundThisTile(startX, startY, Math.max(1, numSeagulls))

  for (const tile of cluster) {
    if (tile.x < 0 || tile.y < 0 || tile.x >= env.mapW || tile.y >= env.mapH) continue
    const onWater = env.isWaterTile(tile.x, tile.y)
    const placeable = env.canPlaceItem(tile.x, tile.y)
    if (!placeable && !onWater) continue
    // Skip middle band 23..46 inclusive
    if (!(tile.x < 23) && !(tile.x > 46)) continue

    let state = SEAGULL_STOPPED
    if (onWater && !env.buildingsPassable(tile.x, tile.y)) {
      state = SEAGULL_SWIMMING
      if (env.nextBool()) continue
    }
    const px = tile.x * 64 + 32
    const py = tile.y * 64 + 32
    out.push(new Seagull(px, py, state, env.nextBool()))
  }
  return out
}
