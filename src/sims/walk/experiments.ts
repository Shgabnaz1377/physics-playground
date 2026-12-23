import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: "Einstein's relation",
    look: 'With Gaussian steps the measured D = ⟨r²⟩/4t stays at 0.50 however long you wait, while the cloud keeps growing.',
    query: { kind: 'gaussian', n: '10000' },
  },
  {
    title: 'Coin flips become a bell curve',
    look: 'Lattice walkers only ever step ±1, yet after about 50 steps the histogram of x sits on the Gaussian curve.',
    query: { kind: 'lattice', n: '20000' },
  },
  {
    title: 'Wind',
    look: 'A drift of 0.2 per step carries the whole cloud to the right, but its width grows exactly as without wind.',
    query: { drift: '0.2' },
  },
  {
    title: 'Lévy flights',
    look: 'Rare huge jumps dominate. ⟨r²⟩ is meaningless here; the median distance grows like t^(1/α) = t^0.77.',
    query: { kind: 'levy', alpha: '1.3' },
  },
  {
    title: 'A closed box',
    look: 'With reflecting walls ⟨r²⟩ levels off at 2L²/3 ≈ 1067 as the walkers fill the box evenly.',
    query: { walls: 'true', speed: '120' },
  },
]
