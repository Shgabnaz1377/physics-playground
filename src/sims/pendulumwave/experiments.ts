import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Watch the whole show',
    look: 'Released together, the pendulums drift apart into a travelling wave, then two snakes, three, and apparent chaos, before falling back in line after exactly one cycle. Speed it up to see it all.',
    query: { speed: '4' },
  },
  {
    title: 'Halfway: two lines',
    look: 'Half a cycle in, every pendulum is half a swing ahead of its neighbour, so the row splits into two lines swinging in opposite directions.',
    query: { cycle: '20', speed: '1' },
  },
  {
    title: 'Swing wider',
    look: 'Big swings take longer, by a factor set by an elliptic integral. All the pendulums slow by the same factor, so the line still comes back, just later than the cycle time.',
    query: { amp: '70', speed: '4' },
  },
  {
    title: 'More pendulums',
    look: 'With thirty pendulums the wave patterns are finer and the moments of order stand out more sharply from the jumble between them.',
    query: { N: '30', speed: '4' },
  },
]
