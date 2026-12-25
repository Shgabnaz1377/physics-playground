import { onBeforeUnmount, onMounted, reactive, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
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

  const query = () => {
    // Keep query keys that are not simulation parameters (such as embed=1).
    const extra = Object.fromEntries(Object.entries(route.query).filter(([k]) => !(k in specs)))
    return { ...extra, ...serializeParams(specs, values) }
  }

  watch(
    () => ({ ...values }),
    () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        router.replace({ query: query() }).catch(() => undefined)
      }, 150)
    },
  )

  /**
   * Write a pending change into the current history entry straight away, without a navigation:
   * used when the page is being left, so coming Back to it brings the last setting.
   */
  function flush() {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    // On Back or Forward the browser has already moved to the other entry, so writing now would
    // put this page's settings on the wrong one. The router numbers its entries; only write to ours.
    if (window.history.state?.position !== entry) return
    // Through the router's own history, so it records the new address too: a push saves the
    // current entry again before moving on, and would otherwise put the old address back.
    router.options.history.replace(router.resolve({ path: route.path, query: query(), hash: route.hash }).fullPath)
  }
  let entry: unknown
  // Leaving for another page, or for another simulation (the same route with a new slug).
  onBeforeRouteLeave(flush)
  onBeforeRouteUpdate(flush)
  onMounted(() => {
    entry = window.history.state?.position
    // A hand-edited link with a value that could not be used (out of range, not a number, an unknown
    // choice) shows the value actually in use, so Copy link never shares the bad one.
    const given = Object.fromEntries(Object.entries(route.query).filter(([k]) => k in specs))
    const used = serializeParams(specs, values)
    const bad = Object.keys(given).some((k) => String(given[k]) !== String(used[k] ?? ''))
    if (bad) router.replace({ query: query(), hash: route.hash }).catch(() => undefined)
  })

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
