import { assetUrl } from '../assetUrl'
import type { MobileSheet } from './textureLimits'

declare const __CAMPUS_SHEETS__: Record<string, MobileSheet>
export const sheets = typeof __CAMPUS_SHEETS__ === 'undefined' ? undefined : __CAMPUS_SHEETS__

export function campusAsset(name: string, budget?: MobileBudget) {
  const sheet = budget && sheets?.[name]
  return assetUrl(sheet ? (budget.lite ? sheet.lite : sheet.mobile) : '/game/real/' + name)
}

// Pick once per visit. A phone can have more CSS pixels across in landscape
// than a small laptop, and rotation must not allocate a second set of targets.
export type MobileBudget = {
  lite: boolean
  pixels: number
  ratio: number
  shadow: number
  atlasEdge: number
  gear: number
  sky: number
  atlasScale: number
}

export function mobileBudget(lite = false): MobileBudget | undefined {
  const { deviceMemory } = navigator as Navigator & { deviceMemory?: number }
  const handset =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && navigator.platform === 'MacIntel') ||
    matchMedia('(pointer: coarse)').matches
  const constrained = !!deviceMemory && deviceMemory <= 4
  if (lite || constrained)
    return {
      lite: true,
      pixels: 390000,
      ratio: 1,
      shadow: 768,
      atlasEdge: 512,
      gear: 384,
      sky: 512,
      atlasScale: 1,
    }
  if (handset)
    return {
      lite: false,
      pixels: 780000,
      ratio: 1.4,
      shadow: 1280,
      atlasEdge: 1024,
      gear: 768,
      sky: 1024,
      atlasScale: 2,
    }
}

export function drawingRatio(w: number, h: number, budget?: MobileBudget) {
  return budget
    ? Math.min(devicePixelRatio, budget.ratio, Math.sqrt(budget.pixels / (w * h)))
    : Math.min(devicePixelRatio, 1.75, 2100 / w)
}

// A phone can terminate the whole content process without delivering
// webglcontextlost. Keep a short, tab-local marker while the scene or
// equipment is actually starting. A clean navigation never counts.
export function realVisit(campus: string, requestLite: boolean) {
  const key = 'campus.real.starting.' + campus
  const initial = mobileBudget(requestLite)
  let interrupted = false
  let blocked = false
  let timer: number | undefined
  if (initial) {
    try {
      const prior = JSON.parse(sessionStorage.getItem(key) || 'null')
      const age = Date.now() - prior?.time
      interrupted = age >= 0 && age < 120000
      blocked = interrupted && prior?.lite === true
    } catch {
      // Restricted storage must not prevent entry.
    }
  }
  const budget = interrupted ? mobileBudget(true) : initial
  function clear() {
    if (!budget) return
    clearTimeout(timer)
    try {
      sessionStorage.removeItem(key)
    } catch {
      /* Storage is optional. */
    }
  }
  return {
    budget,
    blocked,
    begin() {
      if (!budget || blocked) return
      clearTimeout(timer)
      try {
        sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), lite: budget.lite }))
      } catch {
        /* Use the device budget alone. */
      }
    },
    stable() {
      // A resolved model still needs its first texture upload and shadow pass.
      if (!budget || blocked) return
      clearTimeout(timer)
      timer = window.setTimeout(clear, 12000)
    },
    clear,
  }
}
