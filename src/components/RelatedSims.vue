<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { simMeta } from '@/sims/meta'
import { related } from '@/sims/related'

const route = useRoute()
const items = computed(() => {
  const slug = String(route.params.slug ?? '')
  return (related[slug] ?? []).flatMap((r) => {
    const m = simMeta.find((s) => s.slug === r.slug)
    return m ? [{ ...r, title: m.title }] : []
  })
})
</script>

<template>
  <section v-if="items.length" class="related" aria-labelledby="related-heading">
    <h2 id="related-heading">Related simulations</h2>
    <ul>
      <li v-for="r in items" :key="r.slug">
        <RouterLink :to="`/sim/${r.slug}`">{{ r.title }}</RouterLink>
        <span class="why">{{ r.why }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.related {
  max-width: 75ch;
  margin-top: 1.5rem;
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
.why {
  color: var(--fg-muted);
  font-size: 0.9rem;
}
</style>
