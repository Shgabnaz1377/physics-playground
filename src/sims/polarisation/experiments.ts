import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: "Malus's law",
    look: 'Unpolarised light loses half its intensity in the first polariser. The second passes cos² of the angle between them: three quarters at 30°, half at 45°, nothing at 90°.',
    query: { setup: 'malus', a1: '30' },
  },
  {
    title: 'Three polarisers',
    look: 'Crossed polarisers let nothing through. Put a third between them at 45° and an eighth of the light appears: the middle one does not just filter, it re-points what passes.',
    query: { setup: 'three', a1: '45' },
  },
  {
    title: 'Many small steps',
    look: 'Forty polarisers, each turned 2.25° from the last, rotate the light by 90° and keep 94 % of what got through the first. In the limit of infinitely many, none is lost.',
    query: { setup: 'many', n: '40' },
  },
  {
    title: 'Circular light',
    look: 'A quarter-wave plate at 45° delays one component by a quarter cycle: the field now turns in a circle. Turn the analyser: the brightness stays at half whatever its angle.',
    query: { setup: 'quarter', a1: '45', a2: '30' },
  },
  {
    title: 'Elliptical light',
    look: 'With the quarter-wave plate at 20° instead, the light comes out elliptical. The analyser now finds a brightest and a darkest angle, but never total darkness.',
    query: { setup: 'quarter', a1: '20', a2: '0' },
  },
  {
    title: 'Rotating with a half-wave plate',
    look: 'A half-wave plate at angle θ turns linear light by 2θ, without absorbing any. At 45° the light is rotated by 90° and passes the crossed analyser completely.',
    query: { setup: 'half', a1: '45', a2: '90' },
  },
]
