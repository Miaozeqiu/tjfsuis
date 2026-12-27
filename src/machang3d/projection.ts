import type { XZ } from '../binhai3d/model'
export const unit = 3.25
export const X = (i: number) => 10 + (i - 62) * unit
export const Z = (j: number) => -240 + (j - 52) * unit
export const coords = (i: number, j: number): XZ => [X(i), Z(j)]
export const tile = (x: number, z: number): XZ => [
  Math.round((x - 10) / unit + 62),
  Math.round((z + 240) / unit + 52),
]
