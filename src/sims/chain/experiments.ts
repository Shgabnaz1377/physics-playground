import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The FPUT recurrence',
    look: 'Energy leaks out of mode 1 into modes 2, 3, 4… then, near t ≈ 10,000, almost all of it comes back.',
    query: { start: 'mode', n: '32', k: '1', amp: '1', alpha: '0.25' },
  },
  {
    title: 'Perfectly harmonic springs',
    look: 'With α = 0 the modes are independent: mode 1 keeps 100 % of the energy forever.',
    query: { start: 'mode', k: '1', alpha: '0' },
  },
  {
    title: 'Pluck one mass',
    look: 'A pluck excites many modes at once. Without α each keeps its share, so the bars never change.',
    query: { start: 'pluck', k: '8', alpha: '0', logSpeed: '1.3' },
  },
  {
    title: 'Short waves travel slowly',
    look: 'A packet of short waves (k = 48 of 64) creeps along at about 40 % of the speed of a k = 8 packet: v = cos(q/2).',
    query: { start: 'packet', n: '64', k: '48', alpha: '0', logSpeed: '1' },
  },
]
