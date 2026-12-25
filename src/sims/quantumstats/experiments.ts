import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A cold Fermi sea',
    look: 'Cold fermions cannot all drop to the bottom: one to a level, they fill a sea up to the Fermi level. Only the few near its surface can move, so the occupation stays a sharp step.',
    query: { stats: 'fermions', N: '20', T: '0.6' },
  },
  {
    title: 'Bosons pile into the ground state',
    look: 'Cool bosons and a large share of them sit in the lowest level, far more than classical particles would at the same temperature. That crowding is the seed of Bose–Einstein condensation.',
    query: { stats: 'bosons', N: '30', T: '2' },
  },
  {
    title: 'Hot and sparse, all the same',
    look: 'Two particles spread over two dozen warm levels: each level holds far less than one, so the exclusion and the crowding hardly matter. Switch between the three kinds and the lowest level barely changes, 0.19 to 0.23, all close to Boltzmann\'s law.',
    query: { stats: 'fermions', N: '2', T: '10' },
  },
]
