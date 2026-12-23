/**
 * Plain data about each simulation, with no imports, so build tooling (the per-page HTML
 * and sitemap generator in vite.config.ts) can read it without loading Vue components.
 */
export interface SimMeta {
  slug: string
  title: string
  tagline: string
  topics: string[]
}

/** Every simulation in the gallery, in display order. */
export const simMeta: SimMeta[] = [
  {
    slug: 'wave',
    title: 'Wave interference',
    tagline: 'The 2D wave equation through single and double slits, with a far-field comparison.',
    topics: ['PDE', 'leapfrog', 'CFL'],
  },
  {
    slug: 'double-pendulum',
    title: 'Double pendulum',
    tagline: 'RK4 integration, energy-drift readout and two nearby trajectories diverging.',
    topics: ['ODE', 'RK4', 'chaos'],
  },
  {
    slug: 'ising',
    title: '2D Ising model',
    tagline: 'Metropolis Monte Carlo in a Web Worker, with a temperature scan against Onsager.',
    topics: ['Monte Carlo', 'phase transition', 'Web Worker'],
  },
  {
    slug: 'heat',
    title: 'Heat diffusion',
    tagline: 'Draw walls, radiators and windows; total heat is conserved when the box is closed.',
    topics: ['PDE', 'FTCS', 'conservation'],
  },
  {
    slug: 'lennard-jones',
    title: 'Lennard-Jones gas',
    tagline: 'Molecular dynamics with velocity Verlet; speeds relax to Maxwell–Boltzmann.',
    topics: ['molecular dynamics', 'Verlet', 'statistical mechanics'],
  },
  {
    slug: 'optimizers',
    title: 'Optimizer race',
    tagline: 'SGD, momentum, RMSProp and Adam on Rosenbrock, saddles and multimodal surfaces.',
    topics: ['optimisation', 'Adam', 'machine learning'],
  },
  {
    slug: 'fourier',
    title: 'Fourier epicycles',
    tagline: 'Draw any closed curve and rebuild it from rotating circles; watch the error fall.',
    topics: ['Fourier series', 'DFT', 'Parseval'],
  },
  {
    slug: 'quantum-tunnelling',
    title: 'Quantum tunnelling',
    tagline: 'A wave packet tunnels through barriers; the transmitted fraction matches the exact T(E).',
    topics: ['quantum mechanics', 'Crank–Nicolson', 'resonance'],
  },
  {
    slug: 'orbits',
    title: 'Gravity and orbits',
    tagline: 'Kepler orbits, a three-body figure-eight and Trojans; symplectic vs non-symplectic integrators.',
    topics: ['N-body', 'symplectic', 'celestial mechanics'],
  },
  {
    slug: 'lorenz',
    title: 'Lorenz attractor',
    tagline: 'A million-times-smaller cloud of points smeared over the butterfly; Lyapunov exponent λ ≈ 0.906.',
    topics: ['chaos', 'strange attractor', 'Lyapunov exponent'],
  },
]

export const SITE_URL = 'https://physics-playground-shabnaz.vercel.app'
export const SITE_TITLE = 'Physics Playground'
export const SITE_DESCRIPTION =
  'Interactive physics simulations in the browser: waves, chaos, a phase transition, diffusion, molecular dynamics, optimisation, Fourier series, quantum tunnelling, orbital mechanics and the Lorenz attractor. Every numerical core is unit-tested against theory.'
