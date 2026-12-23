import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Steer a beam with no moving parts',
    look: 'Each antenna lags its neighbour by 90°, so the wavefronts line up along sin θ = Δφ/(kd), 30° here. Drag the phase and the beam swings: this is how phased-array radar and 5G masts aim.',
    query: { scene: 'array', elements: '10', spacing: '0.5', phase: '90' },
  },
  {
    title: 'Grating lobes',
    look: 'Space the antennas more than half a wavelength apart and a second beam appears, here near −70°, where sin θ = (Δφ − 2π)/(kd). Pull them back to λ/2 and it goes away.',
    query: { scene: 'array', elements: '8', spacing: '0.8', phase: '90' },
  },
  {
    title: 'A guide that cuts off',
    look: 'The lowest mode needs a wavelength shorter than twice the gap. Here it fits and travels; narrow the gap below 8 cells and the wave dies away within a few cells.',
    query: { scene: 'waveguide', wavelength: '16', width: '12' },
  },
  {
    title: 'A microwave-oven door',
    look: 'Bars much closer than half a wavelength reflect almost everything back in. Widen the gaps past λ/2 and the wave walks out.',
    query: { scene: 'cage', wavelength: '24', gap: '4' },
  },
]
