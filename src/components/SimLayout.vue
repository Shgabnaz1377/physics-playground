<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import TryThis, { type Experiment } from './TryThis.vue'
import EmbedCode from './EmbedCode.vue'
import RelatedSims from './RelatedSims.vue'
import { useEmbed } from '@/composables/useEmbed'
import { useKeyboardPointer } from '@/composables/useKeyboardPointer'

defineProps<{
  title: string
  lede: string
  fps?: number
  /** Guided experiments: links that load a configuration worth looking at. */
  experiments?: Experiment[]
  /** The picture responds to the mouse: let the keyboard drive a pointer over it too. */
  keyboardPointer?: boolean
}>()

const running = defineModel<boolean>('running', { required: true })
const emit = defineEmits<{ reset: [] }>()

const embed = useEmbed()
const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    copied.value = true
  } catch {
    // Clipboard can be blocked (insecure context, permissions); the URL bar still has the link.
    copied.value = false
    window.prompt('Copy this link', window.location.href)
  }
  clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => (copied.value = false), 1800)
}

const stage = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
const kb = useKeyboardPointer(stage)
function cursorStyle() {
  const el = kb.picture()
  if (!el) return {}
  return { left: `${el.offsetLeft + kb.cursor.x}px`, top: `${el.offsetTop + kb.cursor.y}px` }
}

// Full screen shows the simulation and its controls, for projectors and classrooms.
const canFullscreen = typeof document !== 'undefined' && !!document.fullscreenEnabled
const isFullscreen = ref(false)
const fsButton = ref<HTMLButtonElement | null>(null)
function onFullscreenChange() {
  const wasInside = !!body.value?.contains(document.activeElement)
  isFullscreen.value = document.fullscreenElement === body.value && !!body.value
  // Leaving full screen from its own button removes that button: keep keyboard focus on the
  // toolbar's full-screen button instead of letting it fall back to the page.
  if (!isFullscreen.value && wasInside && document.activeElement?.closest('.fs-transport')) {
    void nextTick(() => fsButton.value?.focus())
  }
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await body.value?.requestFullscreen()
  } catch {
    // Refused (e.g. an iframe without allow="fullscreen"): stay as we are.
  }
}

/**
 * Download the picture as a PNG. Low-resolution canvases (the Ising lattice is drawn at one pixel
 * per spin) are scaled up without smoothing so the saved image stays sharp. When the stage holds
 * more than one canvas (a spectrum under a scene, a plot beside a lattice), they are saved together,
 * laid out as they are on screen.
 */
function saveImage() {
  const root = stage.value
  const src = root?.querySelector<HTMLCanvasElement>('canvas.main')
  if (!root || !src) return
  const all = Array.from(root.querySelectorAll<HTMLCanvasElement>('canvas')).filter(
    (c) => c.width > 0 && c.height > 0 && c.getClientRects().length > 0,
  )
  let out: HTMLCanvasElement
  if (all.length <= 1) {
    const scale = Math.max(1, Math.ceil(1200 / src.width))
    out = document.createElement('canvas')
    out.width = src.width * scale
    out.height = src.height * scale
    const c = out.getContext('2d')
    if (!c) return
    c.imageSmoothingEnabled = false
    c.drawImage(src, 0, 0, out.width, out.height)
  } else {
    const rects = all.map((c) => c.getBoundingClientRect())
    const left = Math.min(...rects.map((r) => r.left))
    const top = Math.min(...rects.map((r) => r.top))
    const right = Math.max(...rects.map((r) => r.right))
    const bottom = Math.max(...rects.map((r) => r.bottom))
    const main = rects[all.indexOf(src)]!
    // Keep the main canvas at its own resolution, at least the screen's, and at least 1200 px wide.
    const k = Math.max(window.devicePixelRatio || 1, src.width / Math.max(1, main.width), 1200 / (right - left))
    out = document.createElement('canvas')
    out.width = Math.round((right - left) * k)
    out.height = Math.round((bottom - top) * k)
    const c = out.getContext('2d')
    if (!c) return
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--canvas-bg').trim() || '#fff'
    c.fillRect(0, 0, out.width, out.height)
    all.forEach((cv, i) => {
      const r = rects[i]!
      // Pixel-art canvases (fewer pixels than they are drawn at) stay crisp.
      c.imageSmoothingEnabled = cv.width >= r.width * k * 0.9
      c.drawImage(cv, (r.left - left) * k, (r.top - top) * k, r.width * k, r.height * k)
    })
  }
  const slug = window.location.pathname.split('/').filter(Boolean).pop() ?? 'simulation'
  const a = document.createElement('a')
  a.download = `${slug}.png`
  a.href = out.toDataURL('image/png')
  a.click()
}

/** This page without embed=1, for the "Open full page" link shown inside iframes. */
function fullPageUrl(): string {
  const url = new URL(window.location.href)
  url.searchParams.delete('embed')
  return url.toString()
}

/** Whether the key belongs to the focused element: text entry, or Space and Enter on a button. */
function isTypingTarget(t: EventTarget | null, e: KeyboardEvent): boolean {
  if (!(t instanceof HTMLElement)) return false
  if (t.tagName === 'BUTTON') return e.code === 'Space' || e.key === 'Enter'
  return t.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)
}

function onKey(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target, e)) return
  if (e.code === 'Space' || e.key === 'k') {
    e.preventDefault()
    running.value = !running.value
  } else if (e.key === 'r' || e.key === 'R') {
    e.preventDefault()
    emit('reset')
  } else if ((e.key === 'f' || e.key === 'F') && canFullscreen) {
    e.preventDefault()
    void toggleFullscreen()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  document.addEventListener('fullscreenchange', onFullscreenChange)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  if (isFullscreen.value) void document.exitFullscreen().catch(() => {})
  clearTimeout(copiedTimer)
})
</script>

<template>
  <article class="sim">
    <header class="sim-head">
      <div>
        <h1>{{ title }}</h1>
        <p v-if="!embed" class="lede">{{ lede }}</p>
      </div>
      <div class="transport" role="toolbar" aria-label="Simulation controls">
        <button
          type="button"
          class="btn primary"
          aria-keyshortcuts="Space"
          @click="running = !running"
        >
          <svg v-if="running" aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><rect x="2" y="1" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="8.5" y="1" width="3.5" height="12" rx="1" fill="currentColor" /></svg>
          <svg v-else aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M3 1.5v11l9.5-5.5z" fill="currentColor" /></svg>
          {{ running ? 'Pause' : 'Play' }}
        </button>
        <button type="button" class="btn" aria-keyshortcuts="R" @click="emit('reset')">Reset</button>
        <template v-if="embed">
          <a class="btn" :href="fullPageUrl()" target="_blank" rel="noopener">Open full page<span class="sr-only"> (opens in a new tab)</span></a>
        </template>
        <template v-else>
          <button type="button" class="btn" @click="copyLink">{{ copied ? 'Link copied' : 'Copy link' }}</button>
          <button type="button" class="btn" @click="saveImage">Save image</button>
        </template>
        <button
          v-if="canFullscreen"
          ref="fsButton"
          type="button"
          class="btn"
          aria-keyshortcuts="F"
          @click="toggleFullscreen"
        >
          {{ isFullscreen ? 'Exit full screen' : 'Full screen' }}
        </button>
        <span class="fps mono" aria-hidden="true">{{ running && fps ? `${fps} fps` : 'paused' }}</span>
      </div>
    </header>

    <div ref="body" class="body">
      <section
        ref="stage"
        class="stage"
        :class="{ pointable: keyboardPointer }"
        aria-label="Simulation view"
        :tabindex="keyboardPointer ? 0 : undefined"
        :aria-describedby="keyboardPointer ? 'pointer-keys' : undefined"
        @keydown="keyboardPointer && kb.onKeydown($event)"
        @focus="keyboardPointer && kb.onFocus()"
        @blur="keyboardPointer && kb.onBlur()"
      >
        <slot />
        <span v-if="keyboardPointer" id="pointer-keys" class="sr-only">Arrow keys move a pointer over the picture, Shift moves it further, Enter clicks, G picks up and puts down.</span>
        <span
          v-if="keyboardPointer && kb.cursor.shown"
          class="kb-cursor"
          :class="{ held: kb.cursor.held }"
          :style="cursorStyle()"
          aria-hidden="true"
        />
        <div v-if="$slots.readouts" class="readouts" aria-live="off">
          <slot name="readouts" />
        </div>
      </section>
      <aside class="panel" aria-label="Parameters">
        <h2 class="panel-title">Parameters</h2>
        <div class="controls">
          <slot name="controls" />
        </div>
        <p class="keys">
          <kbd>Space</kbd> play/pause · <kbd>R</kbd> reset<template v-if="canFullscreen"> · <kbd>F</kbd> full screen</template><template v-if="keyboardPointer"> · on the picture, <kbd>←↑→↓</kbd> point, <kbd>Enter</kbd> click, <kbd>G</kbd> drag</template>
        </p>
        <div v-if="isFullscreen" class="fs-transport">
          <button type="button" class="btn primary" @click="running = !running">{{ running ? 'Pause' : 'Play' }}</button>
          <button type="button" class="btn" @click="emit('reset')">Reset</button>
          <button type="button" class="btn" @click="toggleFullscreen">Exit full screen</button>
        </div>
      </aside>
    </div>

    <template v-if="!embed">
      <TryThis v-if="experiments?.length" :items="experiments" />
    </template>

    <section v-if="$slots.explainer && !embed" class="explainer" aria-labelledby="physics-heading">
      <h2 id="physics-heading">The physics</h2>
      <slot name="explainer" />
    </section>

    <RelatedSims v-if="!embed" />
    <EmbedCode v-if="!embed" />
  </article>
</template>

<style scoped>
.sim {
  display: grid;
  /* minmax(0, …) stops wide children (canvases, readouts) from widening the page on phones. */
  grid-template-columns: minmax(0, 1fr);
  gap: 1.25rem;
}
.sim-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}
h1 {
  margin: 0 0 0.25rem;
  font-size: clamp(1.5rem, 2.6vw, 2rem);
}
.lede {
  margin: 0;
  color: var(--fg-muted);
  max-width: 60ch;
}
.transport {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.fps {
  min-width: 4.5rem;
  font-size: 0.8rem;
  color: var(--fg-muted);
}
.body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 1.25rem;
  align-items: start;
}
@media (max-width: 900px) {
  .body {
    grid-template-columns: minmax(0, 1fr);
  }
}
.body:fullscreen {
  padding: 1.25rem;
  background: var(--bg);
  overflow: auto;
  align-content: start;
}
.body:fullscreen .stage :deep(canvas.main) {
  max-height: 78vh;
}
.fs-transport {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}
.stage {
  position: relative;
  display: grid;
  gap: 0.75rem;
  min-width: 0;
}
.stage.pointable:focus {
  outline: none;
}
.stage.pointable:focus-visible :deep(canvas.main) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.kb-cursor {
  position: absolute;
  width: 18px;
  height: 18px;
  margin: -9px 0 0 -9px;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow:
    0 0 0 1.5px #000,
    inset 0 0 0 1.5px #000;
  pointer-events: none;
}
.kb-cursor.held {
  background: color-mix(in srgb, var(--accent) 60%, transparent);
}
.stage :deep(canvas.main) {
  display: block;
  width: 100%;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--canvas-bg);
  touch-action: none;
}
.readouts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  font-size: 0.85rem;
  color: var(--fg-muted);
}
.readouts :deep(b) {
  color: var(--fg);
  font-weight: 600;
  font-family: var(--mono);
  font-variant-numeric: tabular-nums;
}
.panel {
  position: sticky;
  top: 1rem;
  padding: 1rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-elev);
  box-shadow: var(--shadow);
}
@media (max-width: 900px) {
  .panel {
    position: static;
  }
}
.panel-title {
  margin: 0 0 0.75rem;
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--fg-muted);
}
.controls {
  display: grid;
  gap: 0.9rem;
}
.keys {
  margin: 1rem 0 0;
  font-size: 0.75rem;
  color: var(--fg-muted);
}
.explainer {
  max-width: 75ch;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border);
}
.explainer :deep(h3) {
  margin-top: 1.5rem;
  font-size: 1.05rem;
}
.explainer :deep(p),
.explainer :deep(li) {
  color: var(--fg);
}
</style>
