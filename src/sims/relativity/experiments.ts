import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Who is younger?',
    look: 'At v = 0.6c the traveller comes home 8 years older while the twin who stayed is 10 years older. Count the yearly flashes: the stay-at-home twin receives slow ones for 8 years and fast ones only at the end.',
    query: { scene: 'twins', v: '0.6', frame: '0' },
  },
  {
    title: 'The traveller’s view, outbound',
    look: 'Ride along with the outbound traveller (frame = 0.6). Their worldline is now vertical, and the home twin’s clock runs slow, until the turnaround.',
    query: { scene: 'twins', v: '0.6', frame: '0.6' },
  },
  {
    title: 'Not at the same time',
    look: 'Lightning strikes both ends of a train at the same time on the platform. In the train’s frame the front is struck first, and the observer on the train sees that flash first.',
    query: { scene: 'simultaneity', v: '0.6', frame: '0.6' },
  },
  {
    title: 'A pole in a barn',
    look: 'A 4 m pole fits in a 3 m barn at 0.8c, because it is contracted to 2.4 m. In the pole’s frame the barn is only 1.8 m long. Both are right: the two door events swap order between frames.',
    query: { scene: 'ladder', v: '0.8', frame: '0' },
  },
]
