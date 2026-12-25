import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Let go without a push: cusps',
    look: 'Released at rest, the axis first falls a little, then swings sideways and climbs back to where it started, stopping dead each time. The tip draws a row of sharp cusps.',
    query: { tilt: '35', spin: '30', push: '0' },
  },
  {
    title: 'Push along: smooth waves',
    look: 'Give the axis a sideways shove matching the steady precession and the nodding almost vanishes: the tip glides round in a circle.',
    query: { tilt: '35', spin: '40', push: '1.4' },
  },
  {
    title: 'Push backwards: loops',
    look: 'Shove it the wrong way and the axis runs backwards at the top of each nod before gravity drags it on, tracing loops.',
    query: { tilt: '35', spin: '30', push: '-1.5' },
  },
  {
    title: 'Spin it fast',
    look: 'At 150 rad/s the nodding is a tiny fast shiver and the precession is slow and steady, close to the gyroscope formula M g l / I₃ω.',
    query: { tilt: '50', spin: '150', push: '0' },
  },
]
