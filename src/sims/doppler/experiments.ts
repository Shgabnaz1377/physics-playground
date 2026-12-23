import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A passing siren',
    look: 'The wavefronts bunch up ahead and spread out behind. The pitch at the microphone starts at f/(1 − M), slides down as the source passes, and ends near f/(1 + M). Turn on Sound to hear it.',
    query: { mach: '0.5', ox: '2', oy: '2' },
  },
  {
    title: 'At the speed of sound',
    look: 'At M = 1 every wavefront ahead of the source piles up at the source itself: the sound barrier.',
    query: { mach: '1', ox: '6', oy: '3' },
  },
  {
    title: 'A sonic boom',
    look: 'Faster than sound the wavefronts form a cone with sin α = 1/M. The microphone hears nothing until the cone sweeps over it, then the boom.',
    query: { mach: '2', ox: '4', oy: '3' },
  },
  {
    title: 'Standing in the path',
    look: 'Right on the line of motion the pitch jumps from the high to the low value at the instant the source passes, with no slide.',
    query: { mach: '0.5', ox: '3', oy: '0.1' },
  },
]
