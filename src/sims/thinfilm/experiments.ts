import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'A soap film drains',
    look: 'Gravity pulls the soap down, so the film is a wedge: thin at the top, thick below. The bands of colour slide down as it thins, and the top turns black just before it pops, where the film is far thinner than a wavelength.',
    query: { mode: 'soap', n: '1.33', angle: '0', drain: 'true' },
  },
  {
    title: 'The black film',
    look: 'Put the probe at the top. A film a few nanometres thick reflects almost nothing: the reflection off the front picks up an extra half wave and cancels the one from the back.',
    query: { mode: 'soap', at: '0.02', drain: 'false' },
  },
  {
    title: 'Tilt and the colours shift blue',
    look: 'At 60° the light crosses the film at a slant and the path difference shrinks, so every band moves to where the film is thicker: the same as the colours of a soap bubble changing as you look at its edge.',
    query: { mode: 'soap', angle: '60', drain: 'false', at: '0.4' },
  },
  {
    title: "Newton's rings",
    look: 'A curved lens resting on flat glass leaves a wedge of air that grows as the square of the radius, so the rings crowd together outwards. The centre is dark: where the glass touches, the reflections cancel.',
    query: { mode: 'rings', angle: '0', at: '0.3' },
  },
  {
    title: 'Coated lenses look purple',
    look: 'A magnesium fluoride layer a quarter-wave thick for green light cuts the glass reflection from 4% to about 1% in the middle of the spectrum. What is left is red and blue, which is why camera lenses glint purple.',
    query: { mode: 'coating', n: '1.38', at: '0.25' },
  },
  {
    title: 'Thick films turn white',
    look: 'Far down a thick film many orders overlap: some wavelengths are bright and some dark all across the spectrum, the eye sees pale pinks and greens, then white. Interference colours need films only a few wavelengths thick.',
    query: { mode: 'soap', at: '0.95', drain: 'false' },
  },
]
