import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Soft X-rays: like light off a charge',
    look: 'At 5 keV the photon barely notices the electron\'s recoil. It comes out with almost its old energy, and the pattern is Thomson\'s, as much backwards as forwards.',
    query: { energy: '5', rate: '200' },
  },
  {
    title: 'The Compton edge',
    look: 'Caesium-137\'s 662 keV gamma rays hand the electron anything from nothing up to 477 keV, never more: the sharp edge every gamma-ray detector shows. The pile at the top is the photons sent straight back.',
    query: { energy: '662', rate: '400' },
  },
  {
    title: 'Hard gamma rays go forwards',
    look: 'At 3 MeV most photons glance off at small angles, and the ones sent back keep less than a fifth of an MeV, whatever their start.',
    query: { energy: '3000', rate: '400' },
  },
]
