import type { Volume } from './volume'
import type { Disruption } from './events'

export type Projectile = {
  volume?: Volume
  cuts?: Disruption
  fieldClock?: number
  id: number
  weapon: number
  owner: number
  x: number
  y: number
  z: number
  active: boolean
  remaining: number
  age: number
}
