import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Watch pairs one by one',
    look: 'Each side alone sees a random +1 or −1, half and half. Nothing in Alice’s results tells her what Bob chose. The pattern only shows up when the two lists are compared.',
    query: { source: 'quantum', rate: '3' },
  },
  {
    title: 'Break the classical bound',
    look: 'At the CHSH angles (0°, 90° for Alice; 45°, 135° for Bob) S settles near −2.83. Any theory where each particle carries its answers with it is stuck between −2 and 2.',
    query: { source: 'quantum', a: '0', a2: '90', b: '45', b2: '135', rate: '3000' },
  },
  {
    title: 'Try hidden variables',
    look: 'Switch to the local hidden-variable source with the same angles: its correlation is a straight line instead of a cosine, and S stops at −2. Move the angles any way you like: it never gets past 2.',
    query: { source: 'hidden', a: '0', a2: '90', b: '45', b2: '135', rate: '3000' },
  },
  {
    title: 'Where the two agree',
    look: 'At 0°, 90° and 180° apart, the cosine and the straight line give the same correlation. Bell’s insight was to look in between, where they differ.',
    query: { source: 'quantum', a: '0', a2: '0', b: '90', b2: '180', rate: '3000' },
  },
]
