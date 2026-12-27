import { skyline } from './skyline'
import { west } from './west'
import { shuttle } from '../binhai3d/shuttle'
import { X, Z, town } from './layout'
import { gates, publicStop } from './gates'
import { planting } from './planting'
import { courtGardens } from './gardens'
import { services } from './services'
import { dormitories } from './residences'
import { library } from './library'
import { exchange } from './exchange'
import { halls } from './halls'
import { athletics, trackNavigation } from './stadium'
import { gym } from './gym'
import { yifu } from './yifu'
import { museum } from './museum'
import { fountain, gardenPlan } from './fountain'
import type { TownScene } from '../binhai3d/tour'
import { clock } from './clock'
import { places, driving } from './layout'
import { height, ground } from './surface'
export const city: TownScene = {
  campus: town,
  places,
  driving,
  height,
  build(m) {
    // Keep the stonework and painted joinery of each monument together
    // so its finish can be culled independently of the rest of the street.
    const batch = m.boxBatch
    if (m.finishMaps) m.boxBatch = 'box:clock'
    const refresh = clock(m)
    if (m.finishMaps) m.boxBatch = 'box:museum'
    museum(m)
    m.boxBatch = batch
    yifu(m)
    gym(m)
    halls(m)
    exchange(m)
    library(m)
    dormitories(m)
    services(m)
    west(m)
    gates(m)
    publicStop(m)
    shuttle(m, X(100), Z(92), false, 0.138)
    skyline(m)
    const nav = ground(m, (c) => {
      gardenPlan(c, !!m.finishMaps)
      courtGardens(m, c)
      athletics(m, c)
    })
    trackNavigation(nav)
    return { nav, trees: planting(m), animate: fountain(m), refresh }
  },
}
