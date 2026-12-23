<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import type { SimEntry, Thumb } from '@/sims/registry'
import { runWhenIdle } from '@/lib/idleQueue'

const props = defineProps<{ entry: SimEntry }>()

const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => paint())
const { ctx, size } = useCanvas2D(canvas, () => paint())

let thumb: Thumb | null = null
let raf = 0
let last = 0
let visible = false
let observer: IntersectionObserver | undefined
const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function paint() {
  if (thumb && ctx.value && size.width > 0) {
    thumb.draw(ctx.value, size.width, size.height, colors.value)
  }
}

function frame(now: number) {
  raf = 0
  if (!thumb || !visible) return
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60
  last = now
  thumb.step(dt)
  paint()
  raf = requestAnimationFrame(frame)
}

function start() {
  if (reducedMotion || raf || !thumb) return
  last = 0
  raf = requestAnimationFrame(frame)
}

/**
 * Thumbnails are built in idle time, a few at a time, rather than all at once
 * on page load: each runs a couple of simulated seconds of warm-up, and
 * building all of them together blocked the main thread for over a second on
 * a slow phone. Cards on screen jump the queue; the rest are built in the
 * background so they are ready before they are scrolled to.
 */
let built = false
let disposed = false

async function init() {
  if (disposed || built) return
  built = true
  const mod = await props.entry.thumb()
  if (disposed) return
  const w = Math.max(1, size.width)
  const h = Math.max(1, size.height)
  thumb = mod.createThumb(w, h)
  // Advance up to a couple of simulated seconds before the first paint, so a card never shows an
  // empty starting state (a single dot, no trails). With reduced motion this is also the still it
  // keeps. The warm-up is capped in time: a few thumbnails (fluid flow, heat) cost several ms a step.
  const t0 = performance.now()
  // With reduced motion the still is all there is, so it gets the full warm-up.
  const budget = reducedMotion ? Infinity : 12
  for (let i = 0; i < 120 && performance.now() - t0 < budget; i++) thumb.step(1 / 60)
  paint()
  if (visible) start()
}

onMounted(() => {
  runWhenIdle(init)
  observer = new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting
      if (!visible) return
      if (thumb) start()
      else runWhenIdle(init, true)
    },
    { rootMargin: '300px 0px' },
  )
  if (canvas.value) observer.observe(canvas.value)
})

onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  if (raf) cancelAnimationFrame(raf)
  thumb = null
})
</script>

<template>
  <canvas ref="canvas" class="thumb" aria-hidden="true" />
</template>

<style scoped>
.thumb {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  background: var(--canvas-bg);
}
</style>
