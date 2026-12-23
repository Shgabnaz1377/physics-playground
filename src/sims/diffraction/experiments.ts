import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Young’s double slit',
    look: 'Bright fringes every λ/d, inside the single-slit envelope whose first zero is at λ/a. Here d = 5a, so the 5th fringe is missing.',
    query: { shape: 'double', a: '60', d: '300', light: 'laser', lambda: '532', range: '20' },
  },
  {
    title: 'Red spreads more than blue',
    look: 'Slide the wavelength from 450 to 650 nm: the whole pattern grows in proportion to λ.',
    query: { shape: 'slit', a: '100', light: 'laser', lambda: '650', range: '20' },
  },
  {
    title: 'A grating splits white light',
    look: 'Eight slits make sharp orders at sin θ = mλ/d. With white light each order fans into a spectrum, violet inside and red outside; the centre stays white.',
    query: { shape: 'grating', a: '40', d: '120', slits: '8', light: 'white', range: '20' },
  },
  {
    title: 'The Airy disc',
    look: 'A round hole gives a bright disc ringed by faint circles. The first dark ring at 1.22 λ/D sets the sharpest detail a telescope of diameter D can resolve. Try the log scale to see the faint rings.',
    query: { shape: 'circle', a: '200', light: 'laser', lambda: '532', range: '10', scale: 'log' },
  },
]
