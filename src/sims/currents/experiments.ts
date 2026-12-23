import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: "Ampère's law",
    look: 'Drag the dashed circle around. The line integral of B around it equals the current it encloses, whatever its size or position: drag it off the wire and it drops to zero.',
    query: { scene: 'two-wires', ampere: '1', r: '0.8' },
  },
  {
    title: 'Helmholtz coils',
    look: 'Two coils one radius apart: the field in the middle is uniform to fourth order. The plot of the field along the axis is flat in the centre. Change the spacing and a bump or a dip appears.',
    query: { scene: 'helmholtz', spacing: '1' },
  },
  {
    title: 'A magnetic trap',
    look: 'Reverse one coil (anti-Helmholtz): the field cancels at the centre and grows in every direction. Cold atoms are trapped in exactly this field.',
    query: { scene: 'helmholtz', opposite: '1', spacing: '1.2' },
  },
  {
    title: 'A solenoid',
    look: 'Many turns close together: inside, the field lines run straight and the field is μ0 n I; outside, almost nothing. At each open end it falls to half.',
    query: { scene: 'solenoid', turns: '30', length: '5' },
  },
  {
    title: 'Antiparallel wires',
    look: 'Two wires with opposite currents, like the two halves of a power cord: the fields add between the wires and cancel far away.',
    query: { scene: 'two-wires', opposite: '1', spacing: '1.2', ampere: '0' },
  },
]
