import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The race',
    look: 'Five beads let go together. The straight ramp is the shortest path but loses: the cycloid dives steeply first, picks up speed early, and wins. The circular arc, which Galileo thought was fastest, comes a close second.',
    query: { mode: 'race', bx: '2' },
  },
  {
    title: 'Dipping below the finish',
    look: 'When B is far across, more than π/2 times its depth, the fastest curve goes lower than B and climbs back up to it. Losing height costs nothing: the bead gets it all back as speed.',
    query: { mode: 'race', bx: '3.5' },
  },
  {
    title: 'Steep and short',
    look: 'With B almost below A, every sensible curve is close to a fall and the times bunch together. The cycloid still wins, by a little.',
    query: { mode: 'race', bx: '0.6' },
  },
  {
    title: 'Beat the cycloid',
    look: 'Drag the two handles of your own curve to try. You can get within a fraction of a percent but never below it: that is what the calculus of variations proves.',
    query: { mode: 'race', bx: '2', h1x: '0.05', h1y: '0.9', h2x: '0.9', h2y: '1.35' },
  },
  {
    title: 'The tautochrone',
    look: 'Four beads let go at different heights in a cycloid bowl all reach the bottom at the same instant, and keep swinging in step. In the round bowl beside it, the ones started higher arrive later.',
    query: { mode: 'tautochrone' },
  },
]
