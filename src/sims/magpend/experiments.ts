import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Which magnet wins?',
    look: 'Each point of the map is coloured by the magnet the bob ends up over if released there at rest. Near the magnets the answer is simple; further out the colours braid into ever finer stripes.',
    query: { n: '3', gamma: '0.15', basins: 'true' },
  },
  {
    title: 'Two starts a hair apart',
    look: 'Release the bob here and then 1 cm to the right: in the striped region the two land on different magnets. The motion is deterministic, yet the outcome cannot be predicted without knowing the start almost exactly.',
    query: { n: '3', x: '0.12', y: '-2.2' },
  },
  {
    title: 'Less friction, more chaos',
    look: 'With less friction the bob makes many more passes before it is caught, and each pass can be decided by a whisker: the striped regions spread until nearly all of the map is a fine mixture.',
    query: { n: '3', gamma: '0.08' },
  },
  {
    title: 'Plenty of friction',
    look: 'Heavy friction stops the bob on its first or second pass, so the basins become large smooth wedges: the chaos needs the bob to wander.',
    query: { n: '3', gamma: '0.45' },
  },
  {
    title: 'Four and five magnets',
    look: 'The map keeps the symmetry of the magnets, and with more magnets the boundaries between basins have more neighbours to braid with.',
    query: { n: '5', gamma: '0.15' },
  },
]
