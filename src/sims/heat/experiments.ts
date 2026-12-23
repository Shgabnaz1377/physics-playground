import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A conducting bar',
    look: 'With hot and cold ends the bar settles into a straight-line temperature profile.',
    query: { preset: 'bar', speed: '40' },
  },
  {
    title: 'Heat through a maze',
    look: 'Insulating walls force heat along the corridors; the total stays constant in the closed box.',
    query: { preset: 'maze', speed: '30' },
  },
  {
    title: 'A spreading blob',
    look: 'A hot spot spreads out with its width growing like √t, the signature of diffusion.',
    query: { preset: 'blob' },
  },
  {
    title: 'Slow it right down',
    look: 'r = 0.05 takes five times as many steps to diffuse the same distance as r = 0.25.',
    query: { r: '0.05' },
  },
]
