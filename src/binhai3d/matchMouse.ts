type MouseInput = 'mousedown' | 'mouseup' | 'mousemove' | 'pointerdown' | 'pointermove' | 'pointerup' | 'auxclick' | 'contextmenu'

// Keep game drags out of document-level gesture recognizers. Browser chrome
// can still recognize a native gesture before the page gets any input.
export function matchMouse(canvas: HTMLCanvasElement, active: () => boolean, signal: AbortSignal) {
  // In WebKit, cancelling a traversal can still move the history cursor,
  // skipping an entry on the next Back. Keep only the input guard there.
  const navigation = navigator.vendor.startsWith('Apple') ? undefined : window.navigation
  let drag: { x: number; y: number; dx: number; dy: number; released?: number } | undefined
  function reset() {
    drag = undefined
  }
  window.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.key === 'Escape' || e.key === 'BrowserBack' || e.key === 'BrowserForward') reset()
  }, { capture: true, signal })
  window.addEventListener('blur', reset, { signal })
  document.addEventListener('pointerlockchange', reset, { signal })
  canvas.addEventListener('pointercancel', reset, { signal })
  // A gesture may request a history traversal just after releasing the
  // button. Only consume a matching, cancellable traversal once. Never
  // insert history entries, redirect back, or prompt on ordinary exits.
  navigation?.addEventListener('navigate', e => {
    if (!drag) return
    const { dx, dy, released } = drag
    reset()
    const current = navigation.currentEntry
    if (active() && e.cancelable && e.navigationType === 'traverse' && current &&
        (released === undefined || performance.now() - released < 250) &&
        Math.abs(dx) >= 20 && Math.abs(dx) > Math.abs(dy) &&
        e.destination.index >= 0 && e.destination.index - current.index === Math.sign(dx)) {
      e.preventDefault()
    }
  }, { signal })

  return function listen<K extends MouseInput>(name: K, handle: (e: GlobalEventHandlersEventMap[K]) => void) {
    // Keep the canvas target phase for ordinary input, including the first
    // left click reserved for pointer lock. A release can also land outside.
    if (name === 'mouseup') window.addEventListener(name, handle, { signal })
    else canvas.addEventListener(name, handle, { signal })
    const moving = name === 'mousemove' || name === 'pointermove'
    window.addEventListener(name, e => {
      if (moving && !(e.buttons & 6) && e.button !== 1 && e.button !== 2) return
      if (name === 'mousedown') reset()
      if (e.target !== canvas || !active()) {
        if (name === 'mouseup') reset()
        return
      }
      if ('pointerType' in e && e.pointerType && e.pointerType !== 'mouse') return
      if (!moving && e.button !== 1 && e.button !== 2) return
      if (name === 'mousedown' && e.button === 2 && navigation) {
        drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
      }
      if (name === 'mousemove' && drag && drag.released === undefined && (e.buttons & 2)) {
        // Locked coordinates stay fixed. Use client positions for a free
        // cursor because relative movement isn't reliable across browsers.
        if (document.pointerLockElement === canvas) {
          drag.dx += e.movementX
          drag.dy += e.movementY
        } else {
          drag.dx = e.clientX - drag.x
          drag.dy = e.clientY - drag.y
        }
      }
      if (name === 'mouseup' && e.button === 2 && drag) drag.released = performance.now()
      e.stopImmediatePropagation()
      // Cancelling pointerdown would also suppress the compatibility mouse
      // events we need for simultaneous buttons and locked movement.
      if (!name.startsWith('pointer')) e.preventDefault()
      handle(e)
    }, { capture: true, signal })
  }
}
