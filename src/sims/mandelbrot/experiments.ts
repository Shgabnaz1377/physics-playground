import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Seahorse valley',
    look: 'The gap between the main cardioid and the period-2 disc is full of spirals shaped like seahorses. Keep zooming: every tail is made of smaller seahorses.',
    query: { x: '-0.7453', y: '0.1127', z: '8', iter: '800' },
  },
  {
    title: 'A baby Mandelbrot',
    look: 'On the real axis near −1.75 sits a complete small copy of the whole set, about 1/30 of the size. It is the period-3 window of the logistic map seen from the complex plane.',
    query: { x: '-1.7549', y: '0', z: '6.2', iter: '800', cr: '-1.7549', ci: '0' },
  },
  {
    title: "Douady's rabbit",
    look: 'Click inside the bulb at the top of the cardioid: the orbit of 0 cycles through three points, and the Julia set beside it is a rabbit with three ears meeting at every junction.',
    query: { cr: '-0.123', ci: '0.745' },
  },
  {
    title: 'Dust',
    look: 'Click just outside the set. The orbit of 0 runs away, and the Julia set shatters into disconnected dust: connected Julia sets belong exactly to the c inside M.',
    query: { cr: '0.3', ci: '0.6' },
  },
  {
    title: 'A dendrite',
    look: 'At c = i, on the very edge of the set, the orbit of 0 lands on a 2-cycle after one step. The Julia set is a tree with no inside at all.',
    query: { cr: '0', ci: '1' },
  },
  {
    title: 'Elephant valley',
    look: 'On the other side of the cardioid, near its cusp, the spirals turn into trunks: a parade of elephants.',
    query: { x: '0.2925', y: '0.0149', z: '7', iter: '800' },
  },
]
