import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A coherent state',
    look: 'A displaced ground state swings back and forth like a classical mass, ⟨x⟩ = 2 cos t, and never spreads.',
    query: { well: 'harmonic', state: 'packet', x0: '2', sigma: '0.71' },
  },
  {
    title: 'A squeezed state',
    look: 'Narrower than the ground state, the packet breathes twice per period while its centre stays put.',
    query: { well: 'harmonic', state: 'packet', x0: '0', sigma: '0.3' },
  },
  {
    title: 'Quantum revival',
    look: 'A packet in a box spreads into a mess of interference, then reassembles exactly at t = 4π ≈ 12.57.',
    query: { well: 'box', state: 'packet', pos: '0.3', k0: '5', sigma: '0.15', speed: '0.5' },
  },
  {
    title: 'Two levels',
    look: 'An equal mix of levels 0 and 1 sloshes at the frequency E₁ − E₀ = 1. A single level never moves at all.',
    query: { well: 'harmonic', state: 'pair', m: '0', n: '1' },
  },
]
