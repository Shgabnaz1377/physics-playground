import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Next-door neighbours: exactly half an ohm',
    look: 'Feed one amp into a node and take it out next door. Half the current takes the direct resistor, half spreads round the whole grid, and on an endless grid the resistance is exactly ½ Ω.',
    query: { n: '41', cut: '0', ax: '20', ay: '20', bx: '21', by: '20' },
  },
  {
    title: 'Across a square: 2/π',
    look: 'Diagonal neighbours have no resistor between them, yet the answer for an endless grid is the strange number 2/π ≈ 0.637 Ω.',
    query: { n: '41', cut: '0', ax: '20', ay: '20', bx: '21', by: '21' },
  },
  {
    title: 'Far apart, it barely grows',
    look: 'Move B ten times further away and the resistance only roughly doubles: in two dimensions it grows like the logarithm of the distance.',
    query: { n: '51', cut: '0', ax: '15', ay: '25', bx: '35', by: '25' },
  },
  {
    title: 'Cut resistors at random',
    look: 'Remove 40% of the resistors and the current crowds into the few remaining paths. Close to half removed, the grid stops conducting across: a percolation threshold.',
    query: { n: '31', cut: '0.4', ax: '5', ay: '15', bx: '25', by: '15', seed: '4' },
  },
]
