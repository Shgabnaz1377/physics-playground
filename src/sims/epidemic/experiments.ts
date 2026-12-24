import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A wave across the town',
    look: 'When almost every contact is with a neighbour, the epidemic spreads as rings that grow from each seed, burning out behind the front. The curve is slow and flat compared with the mean-field one.',
    query: { R0: '2.5', mixing: '0.01', vaccinated: '0' },
  },
  {
    title: 'Everyone meets everyone',
    look: 'With every contact a random person, there is no front: the whole grid flickers at once and the simulation follows the smooth SIR curve, ending with about 89 % ever infected at R0 = 2.5.',
    query: { R0: '2.5', mixing: '1', vaccinated: '0' },
  },
  {
    title: 'A little travel goes a long way',
    look: 'Only 5 % of contacts are random, yet they plant new outbreaks far ahead of the front. The epidemic is over in about half the time it takes with purely local contacts.',
    query: { R0: '2.5', mixing: '0.05', vaccinated: '0' },
  },
  {
    title: 'Local contacts, smaller epidemic',
    look: 'At R0 = 2 with only neighbours, infectious people keep meeting people who already caught it. Fewer than the mean-field 80 % are ever infected, and the epidemic takes several times as long.',
    query: { R0: '2', mixing: '0', vaccinated: '0' },
  },
  {
    title: 'Herd immunity',
    look: 'With R0 = 2.5 the threshold is 1 − 1/R0 = 60 %. Vaccinate 65 % at random and each case causes fewer than one more on average, so the seeds die out without a big outbreak.',
    query: { R0: '2.5', mixing: '1', vaccinated: '0.65' },
  },
  {
    title: 'Just below the threshold',
    look: 'At 50 % vaccinated the effective R0 is 1.25: the epidemic still happens, slowly, but only about a third of the unvaccinated catch it instead of nine in ten.',
    query: { R0: '2.5', mixing: '1', vaccinated: '0.5' },
  },
  {
    title: 'Overshoot',
    look: 'At R0 = 4 the infections peak when 1/R0 = 25 % are still susceptible, but those already infectious go on infecting: the epidemic ends with only about 2 % never infected.',
    query: { R0: '4', mixing: '1', vaccinated: '0' },
  },
]
