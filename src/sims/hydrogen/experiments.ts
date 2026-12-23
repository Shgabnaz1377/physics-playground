import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The ground state',
    look: 'A fuzzy ball, densest at the nucleus, but the radial plot peaks at one Bohr radius: there is more room at larger r.',
    query: { n: '1', l: '0', m: '0' },
  },
  {
    title: 'Nodes in 3s',
    look: 'Two spherical shells where ψ changes sign (warm to cool) and the probability is zero: n − l − 1 = 2 radial nodes.',
    query: { n: '3', l: '0', m: '0', view: 'slice' },
  },
  {
    title: 'A d orbital',
    look: 'The four-leaf 3d xy orbital in the x–y plane, with lobes of alternating sign between the axes. Switch to the point cloud and drag to see it in 3D.',
    query: { n: '3', l: '2', m: '-2', view: 'slice', plane: 'xy' },
  },
  {
    title: 'Same energy, different shapes',
    look: 'Step through l and m at n = 3: every one of the 9 states has exactly the same energy, −13.6/9 eV. That accidental degeneracy is special to the 1/r potential.',
    query: { n: '3', l: '1', m: '1', view: 'slice' },
  },
]
