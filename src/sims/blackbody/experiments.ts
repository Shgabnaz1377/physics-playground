import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The Sun',
    look: 'At 5772 K the peak sits at 502 nm, in the green, yet the light looks white: the eye adds up the whole visible band.',
    query: { T: '5772' },
  },
  {
    title: 'An old light bulb',
    look: 'A tungsten filament at 2700 K puts about 90 % of its power into infrared you can feel but not see. Watch how few photons are coloured.',
    query: { T: '2700', sun: 'true' },
  },
  {
    title: 'The ultraviolet catastrophe',
    look: 'Classical physics gives each mode kT, so the dashed curve climbs without limit towards short wavelengths. Planck’s quanta cut it off.',
    query: { T: '5000', rj: 'true' },
  },
  {
    title: 'A blue giant',
    look: 'At 12 000 K the peak moves into the ultraviolet and each square metre emits 1.2 GW, (12 000/5772)⁴ ≈ 19 times the Sun’s surface.',
    query: { T: '12000', sun: 'true' },
  },
  {
    title: 'You, in the dark',
    look: 'At body temperature (310 K) the peak is near 9 µm. Thermal cameras see this; your eyes see nothing at all.',
    query: { T: '310' },
  },
]
