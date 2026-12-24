import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Throwing across a carousel',
    look: 'From the ground (left) the ball flies dead straight; it is the carousel that turns beneath it. On the carousel (right) the ball curves to the right of where it was aimed and misses the catcher opposite.',
    query: { mode: 'carousel', rpm: '8', speed: '6', aim: '0', from: 'edge' },
  },
  {
    title: 'Aim off to hit',
    look: 'Thrown straight across, the ball lands about 60° round the rim from the friend opposite. Aim 33° to their left and it reaches them: on the ground the ball still flies straight, but it now meets them where they will be.',
    query: { mode: 'carousel', rpm: '8', speed: '6', aim: '33', from: 'edge' },
  },
  {
    title: 'A slow ball loops',
    look: 'Throw gently from the centre and, seen from the carousel, the ball curls round in a spiral: the Coriolis force bends it and the centrifugal force flings it outwards.',
    query: { mode: 'carousel', rpm: '15', speed: '0.8', aim: '0', from: 'centre' },
  },
  {
    title: 'The other way round',
    look: 'Spin the carousel clockwise and the ball curves to the left instead, as winds do in the southern hemisphere.',
    query: { mode: 'carousel', rpm: '-8', speed: '6', aim: '0', from: 'edge' },
  },
  {
    title: "Foucault's pendulum in Paris",
    look: 'In 1851 Foucault hung a 67 m pendulum in the Panthéon. Its swing turned clockwise by about 11° an hour, all the way round in 32 hours: the floor turning under it with the Earth.',
    query: { mode: 'foucault', lat: '48.85', hours: '0.5' },
  },
  {
    title: 'At the pole and at the equator',
    look: 'At the North Pole the plane turns once a sidereal day, 23 h 56 min. At the equator it does not turn at all, and south of it the turning goes the other way.',
    query: { mode: 'foucault', lat: '90', hours: '1' },
  },
]
