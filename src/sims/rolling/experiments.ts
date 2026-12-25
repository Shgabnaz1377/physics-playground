import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The race',
    look: 'Same slope, same start, and mass and size make no difference. Only the shape matters: the solid ball wins among the rollers and the hoop comes last, because it puts the most of its energy into spinning.',
    query: { angle: '20', mu: '0.6' },
  },
  {
    title: 'Half the energy goes into spin',
    look: 'Watch the bars at the bottom. The hoop splits its energy evenly between moving and turning; the solid ball keeps 5/7 for moving along. The ice block cannot turn, so it keeps it all and wins.',
    query: { angle: '15', length: '3' },
  },
  {
    title: 'Too steep to roll',
    look: 'On a steep, slippery slope friction cannot spin the bodies up fast enough, so they skid, and the red part of the bars is energy lost as heat. Skidding bodies all feel the same friction, so they arrive together, whatever their shape. Only the solid ball still rolls.',
    query: { angle: '40', mu: '0.25' },
  },
  {
    title: 'On ice',
    look: 'With no friction at all, nothing turns: every body slides down like the block, and they all arrive together.',
    query: { mu: '0', angle: '25' },
  },
]
