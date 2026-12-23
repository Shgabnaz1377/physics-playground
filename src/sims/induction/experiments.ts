import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Two pulses through a coil',
    look: 'The voltage swings one way as the magnet enters and the other way as it leaves. The second pulse is taller and shorter because the magnet is moving faster.',
    query: { scene: 'coil', turns: '300', R: '10', height: '0.25' },
  },
  {
    title: 'Close the circuit',
    look: 'With few ohms and many turns the current is large and the magnet is visibly slowed in the coil: the energy lost is exactly the heat in the wire.',
    query: { scene: 'coil', turns: '1000', R: '0.5', strength: '6', height: '0.1' },
  },
  {
    title: 'The slow magnet',
    look: 'Drop a strong magnet down a copper tube and it sinks at a few centimetres a second, held up by eddy currents circling the tube just above and below it.',
    query: { scene: 'tube', material: 'copper', slow: '1' },
  },
  {
    title: 'Copper, aluminium, plastic',
    look: 'Aluminium conducts about 60 % as well as copper, so the magnet falls about 1.7 times faster. In plastic it simply drops.',
    query: { scene: 'tube', material: 'aluminium', slow: '1' },
  },
]
