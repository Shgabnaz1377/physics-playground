import { getCurrentInstance, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

export interface LoopCallbacks {
  /** Advance the simulation by dt seconds of wall time (only while running). */
  step?: (dt: number) => void
  /** Render the current state. Called every running frame, or once after invalidate(). */
  draw: () => void
}

/**
 * requestAnimationFrame loop that steps a simulation while `running` is true
 * and otherwise only redraws on demand, so a paused simulation costs nothing.
 */
export function useAnimationLoop(running: Ref<boolean>, cb: LoopCallbacks) {
  const fps = ref(0)
  let raf = 0
  let last = 0
  let dirty = true
  let frames = 0
  let fpsWindowStart = 0

  // While the picture is scrolled right out of view (reading the text below it on a phone, or an
  // embed further down a page) the loop sleeps; the simulation carries on when it comes back.
  let onScreen = true

  function frame(now: number) {
    raf = 0
    if (!onScreen) {
      last = 0
      return
    }
    if (running.value) {
      // Clamp dt so a backgrounded tab does not produce one enormous step.
      const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60
      last = now
      cb.step?.(dt)
      cb.draw()
      frames++
      if (now - fpsWindowStart >= 500) {
        fps.value = Math.round((frames * 1000) / (now - fpsWindowStart))
        frames = 0
        fpsWindowStart = now
      }
      schedule()
    } else {
      last = 0
      if (dirty) cb.draw()
    }
    dirty = false
  }

  let alive = true
  function schedule() {
    // After unmount nothing may start the loop again: a late invalidate() (from a timer, an idle
    // callback or a simulation's own requestAnimationFrame) would otherwise keep a hidden page drawing.
    if (!raf && alive) raf = requestAnimationFrame(frame)
  }

  /** Request a redraw on the next frame, e.g. after a parameter change while paused. */
  function invalidate() {
    dirty = true
    schedule()
  }

  watch(running, (r) => {
    frames = 0
    fpsWindowStart = performance.now()
    if (!r) fps.value = 0
    schedule()
  })

  const instance = getCurrentInstance()
  let observer: IntersectionObserver | undefined
  onMounted(() => {
    fpsWindowStart = performance.now()
    invalidate()
    const root = instance?.proxy?.$el as Element | undefined
    const stage = root?.querySelector?.('.stage') ?? (root instanceof Element ? root : null)
    if (stage && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          const was = onScreen
          onScreen = !!entry?.isIntersecting
          if (onScreen && !was) {
            frames = 0
            fpsWindowStart = performance.now()
            dirty = true
            schedule()
          }
        },
        { rootMargin: '64px' },
      )
      observer.observe(stage)
    }
  })

  onBeforeUnmount(() => {
    alive = false
    observer?.disconnect()
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  })

  return { fps, invalidate }
}
