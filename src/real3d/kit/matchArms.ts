import * as T from 'three'
import { attach, cradle, hold, outfit, rotation } from './arms'
import { belt, type Item } from '../strafe'
import type { FieldKit } from './rack'

// Rigid rest sockets for a standalone prop. No authored finger tracks,
// sway or gait. A supplied first-person character replaces these entirely.
const sockets = {
  'AK-47': [
    hold(2.951, -7.926, 13.327, rotation(-0.109, 0.076, -0.002), 'walnut'),
    hold(-5.24, -1.78, -14.1, cradle(), 'forestock'),
  ],
  沙漠之鹰: [
    hold(3.103, -7.119, 9.154, rotation(0.067, 0.083, 0.006), 'eagle'),
    hold(-4.39, -10.32, 8.11, rotation(0.145, -0.226, 0.19), 'brace'),
  ],
  蝴蝶刀: [
    hold(2.54, -6.22, 7.997, rotation(0.064, 0.064, 0.016), 'hilt'),
    hold(-17.27, -14.84, -32.2, rotation(0.192, -0.372, -1.22), 'guard'),
  ],
} as const

export function fixedGrips(scene: T.Object3D, data: FieldKit) {
  const { main, support, timepiece } = outfit(scene, data)
  function place(hand: typeof main, socket: ReturnType<typeof hold>, parent?: T.Group) {
    const { wrist } = hand.h
    wrist.position.copy(socket.p)
    wrist.quaternion.copy(socket.q)
    hand.h.curl(socket.shape, socket.shape, 0)
    if (parent) attach(wrist, parent)
    hand.fit()
  }
  let lastItem: Item | undefined,
    lastPreview = false
  const lastPosition = new T.Vector3()
  return (rig: T.Group, item: Item, preview: boolean) => {
    if (item === '投掷物') return
    if (lastItem !== item || preview !== lastPreview || !lastPosition.equals(rig.position)) {
      const [a, b] = sockets[item]
      place(main, a, rig)
      place(support, b, item === belt[2] ? undefined : rig)
      lastItem = item
      lastPreview = preview
      lastPosition.copy(rig.position)
    }
    timepiece.tick()
  }
}
