import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Single slit, short waves',
    look: 'Switch on the intensity view: dark bands appear where a·sinθ is a whole number of wavelengths.',
    query: { scene: 'single-slit', slit: '20', wavelength: '8', view: 'intensity', speed: '8' },
  },
  {
    title: 'Halve the wavelength',
    look: 'Double-slit fringes squeeze together: their spacing is proportional to λ/d.',
    query: { wavelength: '7', view: 'intensity', speed: '8' },
  },
  {
    title: 'Two coherent point sources',
    look: 'Hyperbolic nodal lines fan out where the path difference is an odd number of half-wavelengths.',
    query: { scene: 'two-sources', speed: '4' },
  },
  {
    title: 'Run at the stability limit',
    look: 'C = 0.70 is just under 1/√2 and still stable; the slider stops there because leapfrog blows up above it.',
    query: { courant: '0.7' },
  },
]
