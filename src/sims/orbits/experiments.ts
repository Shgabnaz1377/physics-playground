import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Euler spirals out',
    look: 'Explicit Euler gains energy on every orbit, so the planet drifts away from the ellipse.',
    query: { integrator: 'euler' },
  },
  {
    title: 'RK4 drifts, leapfrog does not',
    look: 'With a coarse step, RK4’s energy error creeps up orbit after orbit; switch to Verlet and it stays bounded.',
    query: { integrator: 'rk4', logDt: '-1.2', speed: '4' },
  },
  {
    title: 'A grazing orbit',
    look: 'At e = 0.95 the periapsis pass is so fast that a fixed time step is where errors happen.',
    query: { ecc: '0.95', logDt: '-2.5' },
  },
  {
    title: 'Beyond Routh’s limit',
    look: 'With μ = 0.06 the Trojan asteroid can no longer stay near L4.',
    query: { scenario: 'trojan', logMu: '-1.2', speed: '6' },
  },
]
