import { describe, expect, it } from 'vitest'
import { simMeta } from '@/sims/meta'
import { related } from '@/sims/related'

describe('related simulations', () => {
  const slugs = new Set(simMeta.map((s) => s.slug))
  it('every simulation links to at least two others', () => {
    for (const s of slugs) expect(related[s]?.length ?? 0, s).toBeGreaterThanOrEqual(2)
  })
  it('links point at real simulations, never at the page itself, without repeats', () => {
    for (const [from, list] of Object.entries(related)) {
      expect(slugs.has(from), from).toBe(true)
      const to = list.map((r) => r.slug)
      for (const t of to) expect(slugs.has(t) && t !== from, `${from} -> ${t}`).toBe(true)
      expect(new Set(to).size).toBe(to.length)
    }
  })
})
