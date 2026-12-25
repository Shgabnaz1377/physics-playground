import { reactive, type Ref } from 'vue'

/**
 * Keyboard access to a simulation's picture. Many simulations are played with the mouse:
 * click to drop a body, drag a bob. With the picture focused, the arrow keys move a pointer
 * over it, Enter clicks there, and G picks up and puts down (a drag), so everything the mouse
 * can do the keyboard can do too. The simulation sees ordinary pointer events, so it needs
 * no code of its own for this.
 */
export function useKeyboardPointer(stage: Ref<HTMLElement | null>) {
  /** Pointer position over the picture in CSS pixels, and whether it is shown and held. */
  const cursor = reactive({ x: 0, y: 0, shown: false, held: false, placed: false })
  let moved = false

  function picture(): HTMLElement | null {
    return stage.value?.querySelector<HTMLElement>('canvas.main') ?? stage.value?.querySelector('canvas') ?? null
  }

  function place() {
    const el = picture()
    if (!el || cursor.placed) return
    cursor.x = el.clientWidth / 2
    cursor.y = el.clientHeight / 2
    cursor.placed = true
  }

  function send(type: string) {
    const el = picture()
    if (!el) return
    const r = el.getBoundingClientRect()
    const init: PointerEventInit = {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: r.left + cursor.x,
      clientY: r.top + cursor.y,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: type === 'pointermove' ? -1 : 0,
      buttons: cursor.held ? 1 : 0,
    }
    // A simulation may capture the pointer on pointerdown; there is no real pointer to capture,
    // so let those calls pass quietly while the event is handled.
    const proto = Element.prototype
    const set = proto.setPointerCapture
    const release = proto.releasePointerCapture
    proto.setPointerCapture = () => {}
    proto.releasePointerCapture = () => {}
    try {
      el.dispatchEvent(type === 'click' ? new MouseEvent('click', init) : new PointerEvent(type, init))
    } finally {
      proto.setPointerCapture = set
      proto.releasePointerCapture = release
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.target !== stage.value || e.ctrlKey || e.metaKey || e.altKey) return
    const el = picture()
    if (!el) return
    place()
    const stepPx = e.shiftKey ? 40 : 8
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-stepPx, 0],
      ArrowRight: [stepPx, 0],
      ArrowUp: [0, -stepPx],
      ArrowDown: [0, stepPx],
    }
    const d = moves[e.key]
    if (d) {
      e.preventDefault()
      cursor.x = Math.min(el.clientWidth - 1, Math.max(0, cursor.x + d[0]))
      cursor.y = Math.min(el.clientHeight - 1, Math.max(0, cursor.y + d[1]))
      cursor.shown = true
      moved = true
      send('pointermove')
      return
    }
    if (e.key === 'Enter' && !cursor.held) {
      e.preventDefault()
      cursor.shown = true
      cursor.held = true
      send('pointerdown')
      cursor.held = false
      send('pointerup')
      send('click')
    } else if (e.key === 'g' || e.key === 'G' || (e.key === 'Enter' && cursor.held)) {
      e.preventDefault()
      cursor.shown = true
      if (!cursor.held) {
        cursor.held = true
        moved = false
        send('pointerdown')
      } else {
        cursor.held = false
        send('pointerup')
        if (!moved) send('click')
      }
    } else if (e.key === 'Escape' && cursor.held) {
      e.preventDefault()
      cursor.held = false
      send('pointercancel')
    }
  }

  function onFocus() {
    place()
    cursor.shown = true
  }

  function onBlur() {
    if (cursor.held) {
      cursor.held = false
      send('pointercancel')
    }
    cursor.shown = false
  }

  return { cursor, onKeydown, onFocus, onBlur, picture }
}
