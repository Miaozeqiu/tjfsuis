// Inspect local compiled world animation graphs. Only follow references
// in the RERL table, not stray strings, unattached clips or preview files.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const directory = process.argv[2]
assert(directory, 'Pass the extracted animation/graphs/worldmodel directory')
const root = 'animation/graphs/worldmodel/worldmodel.vnmgraph'
const graphs = new Set([root]), clips = new Set()
function externalReferences(asset) {
  const data = readFileSync(join(directory, basename(asset) + '_c'))
  const table = 8 + data.readUInt32LE(8), n = data.readUInt32LE(12)
  for (let i = 0; i < n; i++) {
    const pos = table + i * 12
    if (data.toString('ascii', pos, pos + 4) !== 'RERL') continue
    const start = pos + 4 + data.readUInt32LE(pos + 4)
    const end = start + data.readUInt32LE(pos + 8)
    const first = start + data.readUInt32LE(start), count = data.readUInt32LE(start + 4)
    assert(end <= data.length && first + count * 16 <= end, asset)
    return Array.from({ length: count }, (_, j) => {
      const pointer = first + j * 16 + 8
      const name = pointer + Number(data.readBigInt64LE(pointer))
      const stop = data.indexOf(0, name)
      assert(name >= start && stop > name && stop <= end, asset)
      return data.toString('utf8', name, stop)
    })
  }
  throw new Error('Missing RERL in ' + asset)
}
// Set iteration also visits a newly discovered graph once.
for (const graph of graphs) {
  for (const ref of externalReferences(graph)) {
    if (ref.endsWith('.vnmgraph')) graphs.add(ref)
    if (ref.endsWith('.vnmclip')) clips.add(ref)
  }
}
console.log({
  graphs: graphs.size, clips: clips.size,
  flinches: [...clips].filter(name => basename(name).startsWith('flinch_')).length,
  deathReferences: [...clips].filter(name => /death|ragdoll/i.test(name)),
})
