import definitions from './arsenal.json'

export const weapons = definitions
export type WeaponSpec = (typeof weapons)[number]
export const utility = weapons.find((w) => w.slot === 3)!
export const classes = [
  ['rifle', '步枪'],
  ['sniper', '狙击步枪'],
  ['smg', '冲锋枪'],
  ['shotgun', '霰弹枪'],
  ['mg', '机枪'],
  ['pistol', '手枪'],
  ['shock', '电击枪'],
  ['knife', '匕首'],
  ['utility', '投掷物'],
] as const

// Store URL strings only. No texture, animation or audio is decoded upon
// entering the campus. Missing private packs leave the original kit usable.
const sources = import.meta.glob<string>('@campus-project/Arsenal/*.{glb,bin,webp}', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
})
// Keep keys independent of the developer's asset directory.
const files = new Map(Object.entries(sources).map(([path, url]) => [path.split('/').slice(-2).join('/'), url]))
export function arsenalURL(name: string) {
  return files.get('Arsenal/' + name)
}
export const hasArsenal = !!arsenalURL('awp.glb')
export const defaultLoadout = [0, 1, 2]
export const slotNames = ['主武器', '副武器', '近战', '投掷物']
export function readLoadout() {
  const selected = defaultLoadout.slice()
  try {
    const data: unknown = JSON.parse(localStorage.getItem('campus.arsenal.v1') ?? '[]')
    if (Array.isArray(data))
      for (const [slot, id] of data.slice(0, 4).entries()) {
        const entry = Number.isInteger(id) && weapons[id]
        if (entry && entry.slot === slot && (id < 3 || arsenalURL(entry.key + '.glb'))) selected[slot] = id
      }
  } catch {
    /* optional storage */
  }
  return selected
}
export function saveLoadout(next: number[]) {
  try {
    localStorage.setItem('campus.arsenal.v1', JSON.stringify(next))
  } catch {
    /* session only */
  }
}
