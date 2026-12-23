import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Stuck in a local minimum',
    look: 'With random starting centres, two centres often end up sharing one blob while another centre straddles two. The algorithm has converged, but to a worse answer. Watch the tally of how often each fresh start finds the best clustering.',
    query: { data: 'blobs', k: '5', init: 'random', rate: '4' },
  },
  {
    title: 'k-means++',
    look: 'Seed each new centre far from the ones already chosen (with probability ∝ distance²). Almost every start now finds the five blobs, in fewer iterations.',
    query: { data: 'blobs', k: '5', init: 'plusplus', rate: '4' },
  },
  {
    title: 'Clusters that are not round',
    look: 'Three long thin stripes: k-means cuts them across, because its clusters are always the convex cells of nearest-centre regions and it prefers round, equal-sized groups.',
    query: { data: 'stretched', k: '3', init: 'plusplus' },
  },
  {
    title: 'Uneven clusters',
    look: 'One big spread-out cluster and two small tight ones. k-means would rather split the big one than give each small one its own centre.',
    query: { data: 'uneven', k: '3', init: 'plusplus' },
  },
  {
    title: 'Interlocking moons',
    look: 'Two crescents that any eye can separate. k-means cannot: its boundary between two centres is always a straight line.',
    query: { data: 'moons', k: '2', init: 'plusplus' },
  },
]
