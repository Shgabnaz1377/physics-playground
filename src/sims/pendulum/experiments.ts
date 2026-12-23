import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A normal mode',
    look: 'Small angles in the ratio 1 : √2 swing together at one frequency, and the twin never drifts away.',
    query: { theta1: '10', theta2: '14' },
  },
  {
    title: 'Full chaos',
    look: 'Started near the top, the separation grows exponentially; its slope on the log plot is the Lyapunov exponent.',
    query: { theta1: '170', theta2: '170' },
  },
  {
    title: 'Make RK4 struggle',
    look: 'A large time step makes the energy error climb many orders of magnitude above the default.',
    query: { dt: '0.03' },
  },
  {
    title: 'A heavy lower bob',
    look: 'With m₂ = 5 the inner rod is dragged around by the outer one.',
    query: { mass: '5', theta1: '90', theta2: '0' },
  },
]
