// Shared by the production texture builder and the development image loader.
// Shop panels use measured source-pixel coordinates, including a 640px crop.
export const roomSheet = 'binhai-rooms-v1.webp'

export function textureEdge(name: string, lite: boolean) {
  if (name === roomSheet) return lite ? 512 : 1024
  if (/^(?:P36|P41|G05|G06)\.jpg$/.test(name)) return Infinity
  if (/^(?:branchlets-|leaf-frames-|binhai-facades|[BM][0-9]{2}\.)/.test(name)) return lite ? 512 : 768
  return lite ? 256 : 512
}

export type MobileSheet = { mobile: string; lite: string; width: number; height: number }
