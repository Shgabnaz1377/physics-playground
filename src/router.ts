import { createRouter, createWebHistory } from 'vue-router'
import GalleryView from './views/GalleryView.vue'
import SimView from './views/SimView.vue'
import NotFoundView from './views/NotFoundView.vue'
import { findSim } from './sims/registry'
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from './sims/meta'

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'gallery', component: GalleryView },
    { path: '/sim/:slug', name: 'sim', component: SimView, props: true },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView },
  ],
  scrollBehavior(to, from) {
    // Query-only changes come from sliders writing state into the URL; keep scroll position.
    if (to.path === from.path) return false
    return { top: 0 }
  },
})

function setHeadTag(selector: string, attr: 'content' | 'href', value: string) {
  document.head.querySelector(selector)?.setAttribute(attr, value)
}

// Static per-page HTML (generated at build time) covers crawlers that do not run JavaScript;
// this keeps the tags right during in-app navigation as well.
router.afterEach((to) => {
  const sim = to.name === 'sim' ? findSim(String(to.params.slug)) : undefined
  const missing = to.name === 'not-found' || (to.name === 'sim' && !sim)
  const title = sim ? `${sim.title} · ${SITE_TITLE}` : missing ? `Page not found · ${SITE_TITLE}` : SITE_TITLE
  const description = sim ? sim.tagline : SITE_DESCRIPTION
  document.title = title
  setHeadTag('meta[name="description"]', 'content', description)
  setHeadTag('meta[property="og:title"]', 'content', title)
  setHeadTag('meta[property="og:description"]', 'content', description)
  if (to.name !== 'not-found') {
    const url = SITE_URL + to.path
    setHeadTag('link[rel="canonical"]', 'href', url)
    setHeadTag('meta[property="og:url"]', 'content', url)
  }
})
