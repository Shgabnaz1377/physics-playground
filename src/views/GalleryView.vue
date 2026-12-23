<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ThumbCanvas from '@/components/ThumbCanvas.vue'
import { sims } from '@/sims/registry'
import { AREAS, type Area } from '@/sims/meta'

const route = useRoute()
const router = useRouter()

// The filter lives in the URL (?area=…&q=…) so a filtered gallery can be shared.
const area = computed<Area | null>(() => {
  const a = route.query.area
  return typeof a === 'string' && (AREAS as readonly string[]).includes(a) ? (a as Area) : null
})
const query = computed(() => (typeof route.query.q === 'string' ? route.query.q : ''))

function setFilter(next: { area?: Area | null; q?: string }) {
  const a = next.area !== undefined ? next.area : area.value
  const q = next.q !== undefined ? next.q : query.value
  router.replace({ query: { ...(a ? { area: a } : {}), ...(q.trim() ? { q } : {}) } })
}

const counts = computed(() => Object.fromEntries(AREAS.map((a) => [a, sims.filter((s) => s.area === a).length])))

const shown = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  return sims.filter((s) => {
    if (area.value && s.area !== area.value) return false
    const text = `${s.title} ${s.tagline} ${s.topics.join(' ')} ${s.area}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
})
</script>

<template>
  <div class="gallery">
    <section class="hero">
      <h1>Physics Playground</h1>
      <p>
        {{ sims.length }} interactive simulations, from pendulums and planetary orbits to waves, electric
        and magnetic fields, phase transitions and quantum states, computed live in your browser. Every
        parameter is a slider, every configuration is a shareable link, and every numerical core is
        unit-tested against the physics it claims to model.
      </p>
    </section>

    <div class="filters">
      <div class="chips" role="group" aria-label="Filter by subject">
        <button type="button" class="chip" :aria-pressed="area === null" @click="setFilter({ area: null })">
          All <span class="n">{{ sims.length }}</span>
        </button>
        <button
          v-for="a in AREAS"
          :key="a"
          type="button"
          class="chip"
          :aria-pressed="area === a"
          @click="setFilter({ area: area === a ? null : a })"
        >
          {{ a }} <span class="n">{{ counts[a] }}</span>
        </button>
      </div>
      <input
        class="search"
        type="search"
        placeholder="Search, e.g. Verlet, chaos, Fourier"
        aria-label="Search simulations"
        :value="query"
        @input="setFilter({ q: ($event.target as HTMLInputElement).value })"
      />
    </div>

    <ul class="grid" aria-label="Simulations">
      <li v-for="s in shown" :key="s.slug">
        <RouterLink :to="`/sim/${s.slug}`" class="card">
          <ThumbCanvas :entry="s" />
          <div class="meta">
            <h2>{{ s.title }}</h2>
            <p>{{ s.tagline }}</p>
            <ul class="topics" aria-label="Topics">
              <li v-for="t in s.topics" :key="t">{{ t }}</li>
            </ul>
          </div>
        </RouterLink>
      </li>
    </ul>
    <p v-if="!shown.length" class="none" role="status">
      No simulation matches. <button type="button" class="link" @click="setFilter({ area: null, q: '' })">Show all</button>
    </p>
  </div>
</template>

<style scoped>
.hero {
  padding: 1.5rem 0 1.75rem;
  max-width: 70ch;
}
.hero h1 {
  margin: 0 0 0.5rem;
  font-size: clamp(2rem, 4.5vw, 2.9rem);
}
.hero p {
  margin: 0;
  color: var(--fg-muted);
  font-size: 1.05rem;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.1rem;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.chip {
  padding: 0.3rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg-elev);
  color: var(--fg);
  font-size: 0.85rem;
  cursor: pointer;
}
.chip[aria-pressed='true'] {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-fg);
}
.chip .n {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.search {
  flex: 1 1 220px;
  max-width: 320px;
  padding: 0.4rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-elev);
}
.none {
  color: var(--fg-muted);
}
.link {
  border: 0;
  background: none;
  padding: 0;
  color: var(--accent);
  text-decoration: underline;
  cursor: pointer;
}
.grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.1rem;
}
.card {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-elev);
  box-shadow: var(--shadow);
  transition:
    transform 0.15s ease,
    border-color 0.15s ease;
}
.card:hover,
.card:focus-visible {
  transform: translateY(-2px);
  border-color: var(--accent);
}
.meta {
  padding: 0.85rem 1rem 1rem;
  display: grid;
  gap: 0.35rem;
}
.meta h2 {
  margin: 0;
  font-size: 1.05rem;
}
.meta p {
  margin: 0;
  color: var(--fg-muted);
  font-size: 0.9rem;
}
.topics {
  list-style: none;
  padding: 0;
  margin: 0.25rem 0 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.topics li {
  font-size: 0.72rem;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--fg);
}
</style>
