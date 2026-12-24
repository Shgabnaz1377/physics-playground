import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Equal blocks: three clacks',
    look: 'With equal masses the big block stops, the small one bounces off the wall and hands its speed back: 3 collisions, the first digit of π.',
    query: { digits: '1', speed: '0.5' },
  },
  {
    title: 'A hundred times heavier: 31',
    look: 'Make the big block 100 times heavier and the small one rattles between it and the wall 31 times before both drift away.',
    query: { digits: '2', speed: '0.5' },
  },
  {
    title: 'Ten billion times heavier',
    look: 'Six digits: 314,159 collisions, too fast to see, crowded into a moment near the wall. Watch the counter and the point racing round the circle.',
    query: { digits: '6' },
  },
  {
    title: 'Why π? Watch the circle',
    look: 'The lower plot uses √m·v as coordinates, so energy is a circle. Each block collision steps the point round by the same angle, each wall bounce flips it, and they stop once a half-turn is used up.',
    query: { digits: '2', speed: '0.3' },
  },
]
