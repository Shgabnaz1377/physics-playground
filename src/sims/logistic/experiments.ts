import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A stable cycle of 4',
    look: 'The cobweb spirals into a square that repeats every 4 steps; λ is negative, so nearby starts are pulled together.',
    query: { r: '3.5' },
  },
  {
    title: 'The edge of chaos',
    look: 'Zoomed in on the end of the cascade: each doubling arrives about 4.67 times sooner than the last, and at r∞ ≈ 3.5699 λ reaches zero.',
    query: { r: '3.5699', lo: '3.54', hi: '3.575' },
  },
  {
    title: 'Period 3 inside chaos',
    look: 'A clear window where the orbit locks onto 3 points. Zoom in: the window holds a small copy of the whole diagram.',
    query: { r: '3.835', lo: '3.82', hi: '3.86' },
  },
  {
    title: 'Fully chaotic',
    look: 'At r = 4 the orbit wanders over all of [0, 1] and λ = ln 2: every step doubles a small error.',
    query: { r: '4' },
  },
]
