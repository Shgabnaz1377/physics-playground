<script setup lang="ts">
// The maths is rendered to HTML at build time (build/katex-prerender.ts), so KaTeX's
// JavaScript never reaches the browser; only its stylesheet does.
import 'katex/dist/katex.min.css'
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    /** TeX source, as written in templates. */
    expr: string
    /** Rendered HTML, filled in by the build plugin from `expr`. */
    html?: string
    display?: boolean
  }>(),
  { html: '', display: false },
)

// A display equation wider than a phone scrolls sideways; it must then take keyboard focus,
// or keyboard users cannot scroll it.
const box = ref<HTMLElement | null>(null)
const scrolls = ref(false)
let observer: ResizeObserver | undefined
onMounted(() => {
  if (!props.display || !box.value || typeof ResizeObserver === 'undefined') return
  const el = box.value
  const check = () => {
    scrolls.value = el.scrollWidth > el.clientWidth
  }
  // Watch the equation as well as its box: the box keeps its width when the maths font loads
  // and the equation inside grows.
  observer = new ResizeObserver(check)
  observer.observe(el)
  if (el.firstElementChild) observer.observe(el.firstElementChild)
  void document.fonts?.ready.then(check)
  check()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <!-- eslint-disable vue/no-v-html -->
  <div
    v-if="display"
    ref="box"
    class="tex display"
    :tabindex="scrolls ? 0 : undefined"
    :role="scrolls ? 'group' : undefined"
    :aria-label="scrolls ? 'Equation, scrolls sideways' : undefined"
    v-html="html"
  />
  <span v-else class="tex" v-html="html" />
  <!-- eslint-enable vue/no-v-html -->
</template>

<style scoped>
.tex.display {
  overflow-x: auto;
  overflow-y: hidden;
  padding: 0.25rem 0;
}
.tex.display:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
</style>
