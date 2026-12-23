<script setup lang="ts">
// The maths is rendered to HTML at build time (build/katex-prerender.ts), so KaTeX's
// JavaScript never reaches the browser; only its stylesheet does.
import 'katex/dist/katex.min.css'

withDefaults(
  defineProps<{
    /** TeX source, as written in templates. */
    expr: string
    /** Rendered HTML, filled in by the build plugin from `expr`. */
    html?: string
    display?: boolean
  }>(),
  { html: '', display: false },
)
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div v-if="display" class="tex display" v-html="html" />
  <!-- eslint-disable-next-line vue/no-v-html -->
  <span v-else class="tex" v-html="html" />
</template>

<style scoped>
.tex.display {
  overflow-x: auto;
  overflow-y: hidden;
  padding: 0.25rem 0;
}
</style>
