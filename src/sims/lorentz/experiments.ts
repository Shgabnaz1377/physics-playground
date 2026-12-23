import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Same period at every speed',
    look: 'Launch a slow and a fast particle: the fast one makes a bigger circle but both come round in the same time, 2π/(qB/m). That is what makes a cyclotron work.',
    query: { B: '1', E: '0', species: 'positive' },
  },
  {
    title: 'E × B drift',
    look: 'Add an electric field: every particle, positive or negative, heavy or light, drifts the same way at E/B, at right angles to both fields.',
    query: { B: '1', E: '0.4', species: 'both' },
  },
  {
    title: 'Grad-B drift',
    look: 'A field that gets stronger towards the bottom bends the orbits more there. Positive and negative charges drift in opposite directions, which drives currents in the Earth’s radiation belts.',
    query: { B: '1', gradB: '0.06', v0: '1.5', species: 'both', speed: '8' },
  },
  {
    title: 'Opposite charges turn opposite ways',
    look: 'The positive particle circles clockwise, the negative one counter-clockwise and four times faster, because its q/m is four times larger.',
    query: { B: '1.5', species: 'both', v0: '1.5' },
  },
]
