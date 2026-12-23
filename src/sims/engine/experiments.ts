import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A slow engine',
    look: 'Run the piston slowly and each cycle turns close to half the heat it takes in into work, as Carnot’s 1 − Tc/Th = 0.5 allows.',
    query: { Th: '2', Tc: '1', speed: '0.006', rate: '50' },
  },
  {
    title: 'Too fast to be efficient',
    look: 'Push the piston at a tenth of the thermal speed. The gas lags behind the bath and the piston, the loop on the P–A diagram thins, and the efficiency falls far below Carnot’s.',
    query: { Th: '2', Tc: '1', speed: '0.06' },
  },
  {
    title: 'Bigger temperature gap',
    look: 'With Th = 5 and Tc = 1 the limit rises to 80 %. The adiabats now span a factor of 5 in area.',
    query: { Th: '5', Tc: '1', ratio: '1.5', speed: '0.008', rate: '60' },
  },
]
