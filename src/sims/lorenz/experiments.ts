import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A bigger starting ball',
    look: 'Starting 0.01 across instead of 10⁻⁶ cuts the time to fill the attractor by about 10 units: ln(10⁴)/λ.',
    query: { logR: '-2' },
  },
  {
    title: 'Below the Hopf bifurcation',
    look: 'At ρ = 20 the steady convection states are stable; the cloud wanders, then settles on the crosses.',
    query: { rho: '20', speed: '2' },
  },
  {
    title: 'No convection',
    look: 'With ρ = 0.8 the fluid stays still: every point slides to the origin.',
    query: { rho: '0.8' },
  },
  {
    title: 'Strong heating',
    look: 'At ρ = 60 the attractor grows and the cloud spreads even faster.',
    query: { rho: '60' },
  },
]
