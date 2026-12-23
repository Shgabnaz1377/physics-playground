import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Steady wake',
    look: 'At Re = 30 two vortices sit still behind the cylinder and nothing sheds: the probe trace goes flat.',
    query: { re: '30', obstacle: 'cylinder' },
  },
  {
    title: 'Kármán vortex street',
    look: 'Above Re ≈ 47 the wake starts to swing and sheds vortices of alternating sign. Compare the measured Strouhal number with experiment.',
    query: { re: '120', obstacle: 'cylinder' },
  },
  {
    title: 'A flat plate',
    look: 'A plate across the flow sheds bigger, slower vortices from its sharp edges, and its drag coefficient is much higher than a cylinder’s.',
    query: { re: '100', obstacle: 'plate' },
  },
  {
    title: 'A wing at an angle',
    look: 'A tilted ellipse deflects the flow downwards, so the fluid pushes it up: the lift coefficient is positive.',
    query: { re: '150', obstacle: 'wing', view: 'speed' },
  },
]
