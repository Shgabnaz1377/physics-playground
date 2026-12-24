import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Brighter red light does nothing',
    look: 'Shine red light on sodium at full power: not a single electron. Light comes in packets, and a red photon has too little energy to free one, however many arrive.',
    query: { metal: 'sodium', nm: '650', power: '100' },
  },
  {
    title: 'Find the stopping voltage',
    look: 'Make the collector negative until the current just dies. That voltage measures the fastest electrons’ energy, hf − φ, and it does not change with brightness.',
    query: { metal: 'potassium', nm: '350', V: '-1.2' },
  },
  {
    title: "Millikan's straight line",
    look: 'Step the wavelength and watch the dot on the right-hand plot: the stopping voltage climbs along a straight line whose slope is Planck’s constant over e, the same for every metal.',
    query: { metal: 'zinc', nm: '200' },
  },
  {
    title: 'Ultraviolet for the hard metals',
    look: 'Copper and platinum hold their electrons tightly: only far ultraviolet gets them out, which is why Hertz first saw the effect with the ultraviolet from sparks.',
    query: { metal: 'platinum', nm: '180' },
  },
]
