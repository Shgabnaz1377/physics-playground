import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A dilute gas',
    look: 'Few collisions: particles fly in straight lines, and the pressure follows the ideal-gas law closely.',
    query: { density: '0.08' },
  },
  {
    title: 'Cool it into droplets',
    look: 'With the thermostat at T = 0.3, attraction wins and the gas condenses into liquid clusters.',
    query: { thermostat: '1', T: '0.3' },
  },
  {
    title: 'A dense liquid',
    look: 'At high density particles jostle in cages and the speed histogram is still Maxwell–Boltzmann.',
    query: { density: '0.7', T: '0.6' },
  },
  {
    title: 'A hot gas',
    look: 'At T = 3 the repulsive core dominates and the pressure rises well above the ideal-gas value.',
    query: { T: '3', thermostat: '1' },
  },
]
