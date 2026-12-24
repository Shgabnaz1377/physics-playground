import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The four lines you can see',
    look: 'Hydrogen glows with just four visible lines: red, blue-green and two violet. They are the Balmer series, every jump that ends on level 2. Jumps to level 1 give ultraviolet, jumps to level 3 infrared.',
    query: { atom: 'H', top: '6', rate: '6' },
  },
  {
    title: 'Crowding at the series limit',
    look: 'Kick the atoms higher and the Balmer lines crowd together towards 365 nm, the series limit, where an electron falling from far away lands on level 2.',
    query: { atom: 'H', top: '10', rate: '20' },
  },
  {
    title: 'Ionised helium',
    look: 'Two protons in the nucleus make every level four times deeper, so the lines move four times further into the ultraviolet. Every other line still lands almost on a hydrogen line, which once fooled astronomers into thinking it was hydrogen.',
    query: { atom: 'He', top: '10', rate: '20' },
  },
  {
    title: 'Deuterium',
    look: 'Heavy hydrogen has the same charge, so its lines look the same. The heavier nucleus recoils less, which moves each line by a fraction of a nanometre: that tiny shift is how deuterium was discovered in 1931.',
    query: { atom: 'D', top: '6' },
  },
]
