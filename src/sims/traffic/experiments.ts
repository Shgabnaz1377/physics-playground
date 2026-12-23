import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A jam from nowhere',
    look: 'No accident, no bottleneck: one driver brakes for no reason, the one behind brakes harder, and a jam forms. In the space–time picture it is a stripe leaning back: the jam drifts against the traffic while cars pass through it.',
    query: { density: '0.15', p: '0.25' },
  },
  {
    title: 'Perfect drivers',
    look: 'With no dawdling (p = 0) the cars settle into a perfectly smooth flow, J = min(ρ·vmax, 1 − ρ), and every jam dissolves, until density passes 1/(vmax + 1).',
    query: { density: '0.15', p: '0' },
  },
  {
    title: 'Too many cars',
    look: 'Past the peak of the flow–density curve, adding cars lowers the traffic carried: stop-and-go everywhere.',
    query: { density: '0.4', p: '0.25' },
  },
  {
    title: 'One slow truck',
    look: 'A single vehicle limited to 2 cells per step caps the whole road: a queue builds behind it and empty road opens up ahead.',
    query: { density: '0.1', p: '0.1', truck: '1' },
  },
]
