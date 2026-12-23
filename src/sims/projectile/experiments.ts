import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A home run',
    look: 'A baseball hit at 45 m/s (100 mph) goes about 110 m, not the 194 m it would in a vacuum. Its path is lopsided: it climbs at a shallow slope and comes down steeply.',
    query: { ball: 'baseball', v0: '45', angle: '35' },
  },
  {
    title: 'The 45° rule fails',
    look: 'Find the best angle in the plot below. In a vacuum it is 45°; for a fast baseball it drops to about 40°, and for a ping-pong ball to about 32°.',
    query: { ball: 'ping-pong', v0: '30', angle: '30' },
  },
  {
    title: 'Shot put',
    look: 'A heavy, dense ball hardly notices the air: the two paths almost overlap, 21.7 m against 21.9 m. Its best angle is still a little under 45°, because it is launched from shoulder height.',
    query: { ball: 'shot-put', v0: '14', angle: '42', h0: '2' },
  },
  {
    title: 'A badminton clear',
    look: 'A shuttlecock has a terminal speed of only about 6 m/s. Hit at 60 m/s it goes 10 m instead of 367 m, then drops almost vertically: the trajectory ends in a wall.',
    query: { ball: 'shuttlecock', v0: '60', angle: '45' },
  },
]
