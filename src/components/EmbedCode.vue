<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const copied = ref(false)

/** iframe markup for the current simulation and settings, for teachers' pages and slides. */
const code = computed(() => {
  const url = new URL(route.fullPath, window.location.origin)
  url.searchParams.set('embed', '1')
  const title = document.title.replace(/ · .*$/, '')
  return `<iframe src="${url.toString()}" title="${title} simulation" width="100%" height="720" style="border:0;border-radius:12px" loading="lazy" allow="clipboard-write; fullscreen"></iframe>`
})

async function copy() {
  try {
    await navigator.clipboard.writeText(code.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  } catch {
    // The code is selectable in the box below.
  }
}
</script>

<template>
  <details class="embed-code">
    <summary>Embed this simulation on your own page</summary>
    <p>
      Paste this into a web page, a course site or a slide tool that accepts HTML. It shows the
      simulation with its current settings, without the site's header and explanations.
    </p>
    <textarea readonly rows="3" aria-label="Embed code" :value="code" @focus="($event.target as HTMLTextAreaElement).select()" />
    <button type="button" class="btn" @click="copy">{{ copied ? 'Copied' : 'Copy embed code' }}</button>
  </details>
</template>

<style scoped>
.embed-code {
  max-width: 75ch;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-elev);
}
summary {
  cursor: pointer;
  font-weight: 600;
}
p {
  color: var(--fg-muted);
  font-size: 0.9rem;
}
textarea {
  display: block;
  width: 100%;
  margin-bottom: 0.5rem;
  padding: 0.5rem;
  font-family: var(--mono);
  font-size: 0.8rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-sunken);
  color: var(--fg);
  resize: vertical;
}
</style>
