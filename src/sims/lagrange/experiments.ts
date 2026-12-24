import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Jupiter clears its lane',
    look: 'Start with a ring of asteroids. Those near the planet are flung away or swallowed, but two clouds survive 60° ahead and behind it, at L4 and L5: the Trojans.',
    query: { logMu: '-3', start: 'ring' },
  },
  {
    title: 'Tadpoles around L4',
    look: 'Trojans do not sit still at L4: each one swings round it on a tadpole-shaped loop, held by the Coriolis force on top of a hill of potential.',
    query: { start: 'trojans' },
  },
  {
    title: 'A horseshoe orbit',
    look: 'Start near L3 and the body creeps round the whole orbit, turning back each time it nears the planet. Saturn’s moons Janus and Epimetheus swap places like this every four years.',
    query: { start: 'horseshoe', speed: '40' },
  },
  {
    title: 'Too heavy for Trojans',
    look: 'Above a mass ratio of 0.0385, Routh’s limit, L4 and L5 stop being stable and the Trojans scatter. Earth and Moon (log μ ≈ −1.9) are just under it.',
    query: { logMu: '-1.2', start: 'trojans' },
  },
  {
    title: 'Through the neck at L1',
    look: 'Drop bodies at rest just inside L1 and they leak through the gap between the two masses, the route comets take when they are briefly captured by Jupiter.',
    query: { start: 'l1', logMu: '-2' },
  },
]
