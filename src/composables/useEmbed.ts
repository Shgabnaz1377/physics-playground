import { computed } from 'vue'
import { useRoute } from 'vue-router'

/** True when the page is shown inside another site's iframe via `?embed=1`. */
export function useEmbed() {
  const route = useRoute()
  return computed(() => route.query.embed === '1')
}
