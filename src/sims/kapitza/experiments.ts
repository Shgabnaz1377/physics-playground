import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Balanced upside down',
    look: 'Released 15° from the top, the pendulum does not fall: shaken 40 times a second it rocks gently about the upright position, as if the top were a valley. The effective potential (right) shows that valley.',
    query: { freq: '40', amp: '2', len: '20', start: '165' },
  },
  {
    title: 'Too slow, and it falls',
    look: 'Below the threshold, about 16 Hz here, the shaking cannot hold it: the pendulum topples and swings about the bottom. The peak at the top of the potential reappears.',
    query: { freq: '12', amp: '2', len: '20', start: '170' },
  },
  {
    title: 'In slow motion',
    look: 'Slowed down 25 times you can see the trick: each time the pivot jerks the pendulum, the force has a component that pushes it back towards the vertical, on both the upward and downward strokes.',
    query: { freq: '40', amp: '2', len: '20', start: '160', slow: '0.04' },
  },
  {
    title: 'A longer pendulum needs a harder shake',
    look: 'The threshold is aω > √(2gl): at 50 cm the same 2 cm shake needs about 25 Hz. Lower the frequency until it falls.',
    query: { freq: '30', amp: '2', len: '50', start: '170' },
  },
  {
    title: 'Shaking it loose from the bottom',
    look: 'Hanging down, the pendulum swings at about 1.1 Hz. Shake it at twice that, 2.2 Hz, and the swing grows by itself: parametric resonance, the way a child pumps a swing by standing and squatting.',
    query: { freq: '2.25', amp: '1.5', len: '20', start: '5', damp: '0.05' },
  },
]
