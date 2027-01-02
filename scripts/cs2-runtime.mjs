// Only these runtime outputs may enter a package. Never recurse into a game installation.
import { createHash } from 'node:crypto'
import { closeSync, lstatSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
export const runtime = join(root, 'assets/cs2')
export const checksums = join(root, 'assets/cs2.sha256')
const required = [
  'viewmodels.glb', 'kit-sounds.bin', 'muzzle.webp',
  ...['bureau', 'diver', 'field', 'rescue'].map(id => `Actors/${id}.glb`),
  ...['ak-anubis', 'ak-asiimov', 'ak-bloodsport', 'ak-empress', 'ak-nightwish', 'ak-point',
    'ak-serpent', 'de-code', 'de-enigma', 'de-fennec', 'knife-auto', 'knife-black', 'knife-lore']
    .map(id => `Finishes/${id}.webp`),
  ...['de-code-normal', 'de-enigma-orm', 'de-fennec-normal', 'knife-black-orm']
    .map(id => `Surfaces/${id}.webp`),
]
const cards = required.filter(f => /^(Actors|Finishes)\//.test(f))
  .map(f => f.split('/')[1].split('.')[0])
cards.push('glove-bureau', 'glove-diver', 'glove-field', 'glove-fingerless', 'glove-full',
  'original-0', 'original-1', 'original-2')
required.push(...cards.map(id => `Cards/${id}.webp`))

// First three viewmodels and their audio live in the shared kit.
const weapons = JSON.parse(readFileSync(new URL('../src/real3d/arsenal.json', import.meta.url), 'utf8'))
if (weapons.length !== 63 || weapons.some((w, i) => w.id !== i || !/^[a-z0-9_-]+$/.test(w.key)) || new Set(weapons.map(w => w.key)).size !== 63) {
  throw new Error('Invalid weapon manifest')
}
for (const {id, key} of weapons) {
  required.push(`Arsenal/${key}.webp`)
  if (id >= 3) required.push(`Arsenal/${key}.glb`, `Arsenal/${key}.bin`)
}
required.push(...[
  'marks.webp', 'reports.bin', 'squad.bin', 'equipment.bin', 'ordnance.bin',
  'contacts.bin', 'squad-physics.bin',
].map(f => `Arsenal/${f}`))

export const files = required.sort()
if (new Set(files).size !== files.length) throw Error('Duplicate CS2 runtime path')
const allowed = new Set(files)
const folders = new Set(files.filter(name => name.includes('/')).map(name => name.split('/')[0]))
const sha256 = data => createHash('sha256').update(data).digest('hex')

// Refuse other files even when they would happen to match a Vite glob.
// Check directory entries before reading, including on case-insensitive volumes.
export function inventory(dir) {
  if (!lstatSync(dir).isDirectory()) throw Error(`预期为常规目录 ${dir}`)
  const seen = new Set()
  function scan(prefix) {
    for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
      if (entry.isFile() && entry.name === '.DS_Store') continue
      const name = prefix + entry.name
      if (entry.isDirectory() && folders.has(name)) scan(name + '/')
      else if (entry.isFile() && allowed.has(name)) seen.add(name)
      else throw Error(`运行目录含有清单外文件或链接 ${name}`)
    }
  }
  scan('')
  return files.map(name => {
    if (!seen.has(name)) throw Error(`缺少 CS2 运行文件 ${name}`)
    return `${sha256(readFileSync(join(dir, name)))}  ${name}\n`
  }).join('')
}

export function verifyRuntime(dir = runtime) {
  const locked = readFileSync(checksums, 'utf8').replaceAll('\r\n', '\n')
  const actual = inventory(dir)
  if (locked !== actual) {
    const lines = locked.split('\n')
    const index = actual.split('\n').findIndex((line, i) => line !== lines[i])
    throw Error(`CS2 素材校验失败 ${files[index] || 'cs2.sha256'}，请检查素材和校验表是否来自同一提交。`)
  }
  console.log(`CS2 ${sha256(locked).slice(0, 16)} · ${files.length} 个运行文件校验通过`)
  return locked
}

function verifyBuild(locked) {
  const assets = join(root, 'dist/assets')
  const emitted = new Set(readdirSync(assets, { withFileTypes: true })
    .filter(file => file.isFile() && /\.(glb|bin|webp)$/.test(file.name))
    .map(file => sha256(readFileSync(join(assets, file.name)))))
  for (const line of locked.trimEnd().split('\n')) {
    const [hash, name] = line.split('  ')
    if (!emitted.has(hash)) throw Error(`构建缺失或改变了 CS2 素材 ${name}`)
  }
  console.log(`dist/assets 已包含全部 ${files.length} 个运行文件`)
}

// Stream in a fixed order, with a fixed ZIP date. No source directory is
// taken from the caller and no local output archive is included in Git.
async function pack(locked) {
  const { Zip, ZipPassThrough } = await import('three/addons/libs/fflate.module.js')
  const target = join(root, `cs2-runtime-${sha256(locked).slice(0, 16)}.zip`)
  const temp = target + '.' + process.pid + '.local'
  const fd = openSync(temp, 'wx')
  try {
    try {
      const zip = new Zip((error, chunk) => {
        if (error) throw error
        writeFileSync(fd, chunk)
      })
      function add(name, data) {
        const file = new ZipPassThrough('assets/' + name)
        file.mtime = new Date(2000, 0, 1)
        zip.add(file)
        file.push(data, true)
      }
      add('cs2.sha256', Buffer.from(locked))
      for (const line of locked.trimEnd().split('\n')) {
        const [hash, name] = line.split('  ')
        const data = readFileSync(join(runtime, name))
        if (sha256(data) !== hash) throw Error(`打包期间文件发生变化 ${name}`)
        add('cs2/' + name, data)
      }
      zip.end()
    } finally {
      closeSync(fd)
    }
    renameSync(temp, target)
    console.log(target)
  } finally {
    rmSync(temp, { force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [option, ...extra] = process.argv.slice(2)
    if (extra.length || ![undefined, '--dist', '--zip'].includes(option)) {
      throw Error('node scripts/cs2-runtime.mjs [--dist | --zip]')
    }
    const locked = verifyRuntime()
    if (option === '--dist') verifyBuild(locked)
    if (option === '--zip') await pack(locked)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
