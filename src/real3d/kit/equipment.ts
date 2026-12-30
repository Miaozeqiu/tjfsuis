import type { MobileBudget } from '../mobile'
import type { KitMode } from '../firstPerson'
import { armSlot, modelSlots, type Item, type ModelSlot } from '../strafe'
import type { LocalProp } from './localProp'
import { loadProjectRig, projectURL } from './projectRig'
import { loadField, type FieldKit } from './rack'

export type Equipment = Awaited<ReturnType<typeof loadEquipment>>

export async function loadEquipment(mode: KitMode, signal?: AbortSignal, budget?: MobileBudget) {
  const personal = new Map<ModelSlot, LocalProp>()
  const labels: Partial<Record<Item, string>> = {}
  const project = mode === 'cs2' && projectURL ? await loadProjectRig(projectURL, signal, budget) : undefined
  let closed = false
  let stock: FieldKit | undefined
  let pending: Promise<void> | undefined
  function prepare() {
    // The older static grips are only needed for a standalone user upload,
    // or on a checkout without the project models. Don't fetch both sets.
    return (pending ??= loadField(mode, personal, budget, signal)
      .then(data => {
        if (closed) data.dispose()
        else stock = data
      })
      .catch(e => {
        pending = undefined
        throw e
      }))
  }
  function dispose() {
    closed = true
    stock?.dispose()
    project?.dispose()
    for (const prop of personal.values()) prop.dispose()
    personal.clear()
  }
  try {
    signal?.throwIfAborted()
    if (mode === 'cs2') {
      try {
        if (modelSlots.some(item => localStorage.getItem('campus.personalProps.' + item))) {
          await (await import('./propStorage')).restoreProps(personal)
        }
      } catch {
        /* Browser storage is optional. */
      }
    }
    if (!project || personal.size) await prepare()
    signal?.throwIfAborted()
    return {
      project,
      personal,
      labels,
      mode,
      budget,
      prepare,
      dispose,
      get stock() {
        return stock
      },
      builtIn(item: Item) {
        return personal.has(item) || personal.has(armSlot(item)) ? undefined : project?.forItem(item)
      },
    }
  } catch (e) {
    dispose()
    throw e
  }
}
