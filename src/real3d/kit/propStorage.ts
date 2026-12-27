import { modelSlots, type ModelSlot } from '../strafe'
import type { ClipFile } from './clipLibrary'
import { readProp, type LocalProp, type SavedProp } from './localProp'

const dbName = 'campus.personalProps'
const storeName = 'models'

type Settings = Pick<SavedProp, 'fit' | 'anchor' | 'origin' | 'choices'>
type Stored = Omit<SavedProp, 'file' | 'files'> & {
  file: Blob | ArrayBuffer
  files?: (Omit<ClipFile, 'file'> & { file: Blob | ArrayBuffer })[]
}
const blob = (data: ArrayBuffer | Blob) =>
  data instanceof Blob ? data : new Blob([data], { type: 'model/gltf-binary' })
const persisted = new WeakMap<LocalProp, ClipFile[]>()
let writes = Promise.resolve()

// Keep model data local. Read the file and the small, frequently edited
// settings in one transaction. Never put an entire GLB on each slider change.
async function access<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => () => T) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, mode)
      transaction.onabort = () => reject(transaction.error)
      try {
        const result = run(transaction.objectStore(storeName))
        transaction.oncomplete = () => resolve(result())
      } catch (e) {
        transaction.abort()
        reject(e)
      }
    })
  } finally {
    db.close()
  }
}

export function saveProp(item: ModelSlot, model?: LocalProp) {
  const files = model?.library.files.slice() ?? []
  const settings: Settings | undefined = model && {
    fit: { ...model.fit },
    ...model.rig,
    choices: structuredClone(model.library.selection),
  }
  // Snapshot before the editor can close, dispose the rig or reopen. Order
  // writes across dialog lifetimes, including replacement and reset.
  const job = writes.then(async () => {
    const previous = model && persisted.get(model)
    const changed = !previous || previous.length !== files.length || files.some((file, i) => previous[i] !== file)
    let record: Stored | undefined
    if (model && settings && changed) {
      // Some WebKit contexts reject Blob/File values in IndexedDB. Store
      // the original binary bytes, also accepting old Blob records on read.
      record = {
        ...settings,
        name: model.name,
        file: await model.file.arrayBuffer(),
        files: await Promise.all(files.map(async f => ({ ...f, file: await f.file.arrayBuffer() }))),
      }
    }
    await access('readwrite', s => {
      if (settings) {
        if (record) s.put(record, item)
        s.put(settings, [item, 'settings'])
      } else {
        s.delete(item)
        s.delete([item, 'settings'])
      }
      return () => undefined
    })
    const key = dbName + '.' + item
    if (model) {
      persisted.set(model, files)
      localStorage.setItem(key, '1')
    } else localStorage.removeItem(key)
  })
  writes = job.catch(() => {})
  return job
}

export async function restoreProps(models: Map<ModelSlot, LocalProp>) {
  await writes
  for (const item of modelSlots) {
    try {
      if (!localStorage.getItem(dbName + '.' + item)) continue
      const record = await access('readonly', store => {
        const data = store.get(item)
        const settings = store.get([item, 'settings'])
        return (): Stored | undefined => data.result && { ...data.result, ...settings.result }
      })
      if (!record?.file) continue
      const saved: SavedProp = {
        ...record,
        file: blob(record.file),
        files: record.files?.map(f => ({ ...f, file: blob(f.file) })),
      }
      const prop = await readProp(saved.file, item, saved.name, saved)
      models.set(item, prop)
      persisted.set(prop, prop.library.files.slice())
    } catch {
      // A bad record must not prevent a fresh load of another slot.
    }
  }
}
