import { onBeforeUnmount, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  defaults,
  parseParams,
  serializeParams,
  type ParamSpecs,
  type ParamValues,
} from '@/lib/params'

/**
 * Reactive simulation parameters backed by the query string. Editing a value
 * updates the URL (router.replace, debounced) so the address bar is always a
 * shareable link to the current configuration.
 */
export function useUrlParams<S extends ParamSpecs>(specs: S) {
  const route = useRoute()
  const router = useRouter()
  const values = reactive(parseParams(specs, route.query)) as ParamValues<S>
  let timer: ReturnType<typeof setTimeout> | undefined

  watch(
    () => ({ ...values }),
    () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        // Keep query keys that are not simulation parameters (such as embed=1).
        const extra = Object.fromEntries(Object.entries(route.query).filter(([k]) => !(k in specs)))
        router.replace({ query: { ...extra, ...serializeParams(specs, values) } }).catch(() => undefined)
      }, 150)
    },
  )

  // Follow navigations that change the query without remounting the page: browser back/forward
  // and the "Try this" experiment links. Our own router.replace calls round-trip to the same
  // serialised values and are ignored.
  watch(
    () => route.query,
    (query) => {
      const next = parseParams(specs, query)
      const same =
        JSON.stringify(serializeParams(specs, next)) === JSON.stringify(serializeParams(specs, values))
      if (!same) Object.assign(values, next)
    },
  )

  // A write still pending when the page is left would land on the next page's URL.
  onBeforeUnmount(() => clearTimeout(timer))

  function resetParams() {
    Object.assign(values, defaults(specs))
  }

  return { values, resetParams }
}
