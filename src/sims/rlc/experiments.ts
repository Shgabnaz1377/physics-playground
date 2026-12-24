import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Tune to resonance',
    look: 'At 503 Hz the inductor and capacitor voltages are equal and opposite and cancel: only the resistor limits the current, which peaks and moves in step with the source. The capacitor then sees six times the source voltage.',
    query: { R: '5', L: '10', C: '10', freq: '503' },
  },
  {
    title: 'Below resonance the current leads',
    look: 'At 200 Hz the capacitor dominates: the current peaks a quarter cycle before the voltage, and the phasor diagram swings anticlockwise of the source.',
    query: { R: '5', L: '10', C: '10', freq: '200' },
  },
  {
    title: 'Above resonance it lags',
    look: 'At 1500 Hz the inductor dominates and the current trails the voltage by nearly 90°. Little power is delivered: it sloshes back and forth between the source and the coil.',
    query: { R: '5', L: '10', C: '10', freq: '1500' },
  },
  {
    title: 'A sharper resonance',
    look: 'Drop the resistance to 1 Ω and the peak becomes thirty times taller than it is wide: Q = 32. A radio tunes to one station this way.',
    query: { R: '1', L: '10', C: '10', freq: '503' },
  },
  {
    title: 'Beats while it settles',
    look: 'Driven a little off resonance with low resistance, the switch-on transient rings at the natural frequency and beats against the drive before it dies away over a few hundredths of a second.',
    query: { R: '2', L: '10', C: '10', freq: '450' },
  },
]
