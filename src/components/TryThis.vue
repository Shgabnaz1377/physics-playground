<script setup lang="ts">
import type { LocationQueryRaw } from 'vue-router'

export interface Experiment {
  /** Short imperative title, e.g. "Push past the stability limit". */
  title: string
  /** One sentence on what to look for. */
  look: string
  /** Parameters to set; anything not listed goes back to its default. */
  query: LocationQueryRaw
}

defineProps<{ items: Experiment[] }>()

function toTop() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}
</script>

<template>
  <section class="try" aria-labelledby="try-heading">
    <h2 id="try-heading">Try this</h2>
    <ul>
      <li v-for="e in items" :key="e.title">
        <RouterLink :to="{ query: e.query }" @click="toTop">{{ e.title }}</RouterLink>
        <span class="look">{{ e.look }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.try {
  max-width: 75ch;
}
h2 {
  margin: 0 0 0.6rem;
  font-size: 1.15rem;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.5rem;
}
li {
  display: grid;
  gap: 0.1rem;
  padding: 0.55rem 0.8rem;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-elev);
}
a {
  font-weight: 600;
  text-decoration: none;
}
a:hover {
  text-decoration: underline;
}
.look {
  color: var(--fg-muted);
  font-size: 0.9rem;
}
</style>
