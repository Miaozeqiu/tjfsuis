// The 2025 residence equipment guide (M47) lists service on floor 14 of
// dorms 3 and 5. Heights and treatment of the shorter west blocks are
// estimates. Keep both renderers on the same massing and palette.
export const residence = [
  { floors: 3, tint: '#b27853', depth: 4 },
  { floors: 3, tint: '#aa6348', depth: 11 },
  { floors: 14, tint: '#b65d4c', depth: 5 },
  { floors: 6, tint: '#ab573e', depth: 11 },
  { floors: 14, tint: '#b56252', depth: 7 },
  { floors: 6, tint: '#bc694b', depth: 5 },
]
export function residenceNumber(name: string) {
  return Number(name.match(/^第(\d+)学生公寓$/)?.[1])
}
