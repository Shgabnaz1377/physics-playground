import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Open end: the pulse bounces back the same way up',
    look: 'With nothing on the end the current has nowhere to go, so the pulse returns upright and the voltage doubles where the two overlap.',
    query: { source: 'pulse', load: 'open', Z2: '50' },
  },
  {
    title: 'Short circuit: it comes back upside down',
    look: 'A short holds the voltage at zero, so the reflected pulse must be the exact opposite of the arriving one.',
    query: { source: 'pulse', load: 'short', Z2: '50' },
  },
  {
    title: 'Matched: no echo at all',
    look: 'A 50 Ω load on a 50 Ω line takes the pulse as if the cable went on for ever. This is why antenna cables and network ports are matched.',
    query: { source: 'pulse', load: 'resistor', RL: '50', Z2: '50' },
  },
  {
    title: 'Standing waves',
    look: 'Feed a sine into a 150 Ω load and the forward and backward waves add to a pattern that stays put: peaks and dips in the ratio VSWR = 3, here.',
    query: { source: 'sine', load: 'resistor', RL: '150', Z2: '50', period: '60' },
  },
  {
    title: 'A step and its echoes',
    look: 'Switch on a battery through 10 Ω into a 200 Ω load. The voltage climbs in stairs as the step bounces between the ends, and settles at the plain resistor divider, 200/210.',
    query: { source: 'step', Rs: '10', load: 'resistor', RL: '200', Z2: '50', speed: '6' },
  },
]
