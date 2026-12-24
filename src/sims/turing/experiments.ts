import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Dividing spots',
    look: 'Each blob of catalyst grows until it runs short of food in its middle, then pinches in two. The dish fills with spots that keep the same size and spacing, like cells dividing.',
    query: { F: '0.0367', k: '0.0649', start: 'seeds' },
  },
  {
    title: 'A maze',
    look: 'Slightly less feed and the spots stretch into stripes that wind round each other until the whole dish is a labyrinth. The stripes still have one fixed width, set by the two diffusion rates.',
    query: { F: '0.029', k: '0.057', start: 'seeds' },
  },
  {
    title: 'Coral',
    look: 'Fingers grow out from the seeds and branch as they go, filling the dish with a coral or fingerprint pattern.',
    query: { F: '0.0545', k: '0.062', start: 'seeds' },
  },
  {
    title: 'Holes',
    look: 'Now the catalyst covers almost everything and the pattern is the gaps: round holes, packed at an even spacing.',
    query: { F: '0.039', k: '0.058', start: 'seeds' },
  },
  {
    title: 'Ripples out of a flat mixture',
    look: 'Start from the evenly mixed state with a whisper of noise. On the parameter map this point is stable to even changes, but ripples about 13 cells long grow: Turing’s instability. The spacing comes out of the equations, not the noise.',
    query: { F: '0.058', k: '0.062', start: 'flat' },
  },
  {
    title: 'Turbulence',
    look: 'Spots and stripes are born, collide and die without ever settling. Drag on the dish to add catalyst anywhere and watch it get swept into the churn.',
    query: { F: '0.026', k: '0.051', start: 'seeds' },
  },
]
