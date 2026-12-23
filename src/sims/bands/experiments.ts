import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Free electrons',
    look: 'With no barriers the bands are just the parabola E = k²/2, folded back into −π…π at every zone edge. Nothing stops an electron at any energy.',
    query: { V0: '0', E: '8' },
  },
  {
    title: 'Gaps open at the zone edges',
    look: 'Weak barriers barely bend the parabola, except at k = ±π where waves reflected from every cell add up. There the bands split and a gap opens, of size close to twice the barrier’s Fourier component.',
    query: { V0: '12', b: '0.3', E: '5' },
  },
  {
    title: 'Inside a gap',
    look: 'Pick an energy in a shaded gap: no wave can travel. The only solutions grow or shrink by the same factor every cell, so an electron sent in is reflected.',
    query: { V0: '20', b: '0.25', E: '9' },
  },
  {
    title: 'Tight binding',
    look: 'Tall barriers isolate each well. The lowest band shrinks to a thin line at the energy of one well on its own, and its shape turns into the cosine of tight binding.',
    query: { V0: '300', b: '0.35', E: '9' },
  },
  {
    title: 'Metal or insulator',
    look: 'Two electrons per cell fill the first band exactly: the Fermi level sits at the top of a gap, and it costs a finite energy to move any electron. Try 1 or 3: a half-filled band, and a metal.',
    query: { V0: '20', b: '0.25', electrons: '2' },
  },
]
