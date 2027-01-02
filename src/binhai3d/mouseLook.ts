import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import type { State } from './tour'

// The overview has clickable landmark pins.
export function freeView(state: State) {
  return !state.overview
}

export function usePointerLock(
  canvas: Readonly<Ref<HTMLCanvasElement | null>>,
  enabled: Readonly<Ref<boolean>>,
  pause: () => void,
) {
  const locked = ref(false)
  const blocked = ref(false)
  let pending = false
  let restore = false
  let mousePress = false
  const ownsLock = () => !!canvas.value && document.pointerLockElement === canvas.value

  function release() {
    pending = mousePress = locked.value = false
    if (ownsLock()) document.exitPointerLock()
  }
  function forget() {
    // Leaving the mode ends the capture session. A pause inside the
    // same mode only releases the pointer until play resumes.
    restore = blocked.value = false
    release()
  }
  function changed() {
    pending = false
    const wasLocked = locked.value
    locked.value = ownsLock()
    if (locked.value) {
      if (!enabled.value || document.hidden) return release()
      blocked.value = false
      restore = true
    } else if (wasLocked && enabled.value && document.hasFocus()) {
      // Escape can be consumed by the browser without a page keydown.
      pause()
    }
  }
  function failed() {
    if (!pending) return
    pending = false
    if (enabled.value && !ownsLock()) blocked.value = true
  }
  function request() {
    const el = canvas.value
    if (!enabled.value || !el || document.hidden || pending || document.pointerLockElement) return
    // A web view may only focus its document as the first click completes.
    // Focus the game within that gesture, before requesting native capture.
    el.focus({ preventScroll: true })
    pending = true
    if (!el.requestPointerLock) return failed()
    try {
      // WebKit versions without a Promise still send change/error events.
      el.requestPointerLock()?.catch(failed)
    } catch {
      failed()
    }
  }
  function down(e: PointerEvent) {
    // After a denial, left drag belongs to the player. A browser can emit
    // click even after a long drag, so only the explicit retry should relock.
    mousePress = enabled.value && !blocked.value && e.pointerType === 'mouse' && e.button === 0 && !ownsLock()
    // Reserve the first press for pointer lock so it cannot throw a punch.
    if (mousePress) e.stopImmediatePropagation()
  }
  function click(e: MouseEvent) {
    if (!mousePress || e.button !== 0) return
    mousePress = false
    request()
  }
  function resumeWithMouse() {
    // Clicking Continue is also a gameplay gesture, even on the first visit.
    if (window.matchMedia('(pointer: fine)').matches) restore = true
  }
  function keyboard(e: KeyboardEvent) {
    if (e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (!restore || blocked.value) return
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
      request()
  }

  // Do not inherit a gesture from a previous page or acquire on hover.
  // Wait for the dialog to leave the top layer before focusing the canvas.
  watch(enabled, (active) => {
    if (!active) release()
    else if (restore && !blocked.value && navigator.userActivation?.isActive) request()
  }, { flush: 'post' })
  const events = new AbortController()
  onMounted(() => {
    const opts = { signal: events.signal }
    canvas.value?.addEventListener('pointerdown', down, { ...opts, capture: true })
    canvas.value?.addEventListener('click', click, opts)
    window.addEventListener('keydown', keyboard, opts)
    window.addEventListener('blur', release, opts)
    window.addEventListener('pagehide', release, opts)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) release()
    }, opts)
    document.addEventListener('pointerlockchange', changed, opts)
    document.addEventListener('pointerlockerror', failed, opts)
  })
  onBeforeUnmount(() => {
    events.abort()
    release()
  })
  return { locked, blocked, request, resumeWithMouse, forget }
}
