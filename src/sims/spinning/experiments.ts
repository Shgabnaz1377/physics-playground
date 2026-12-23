import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The wing nut in orbit',
    look: 'Spun about its middle axis, the T-handle runs smoothly for a while, then turns over half a turn, and back, again and again. Nothing pushes it: the flips are in the free equations.',
    query: { shape: 'tbar', axis: 'intermediate', spin: '5', tilt: '0.5' },
  },
  {
    title: 'Two stable axes',
    look: 'About the axis with the largest or the smallest moment the tilt just makes a small, steady wobble. Only the middle axis is unstable.',
    query: { shape: 'book', axis: 'largest', spin: '5', tilt: '5' },
  },
  {
    title: 'Throw a phone, or a book',
    look: 'A book tossed about its middle axis always comes back flipped. A smaller tilt does not cure it; it only delays the turn, which comes after a time ∝ ln(1/tilt).',
    query: { shape: 'book', axis: 'intermediate', spin: '6', tilt: '0.05' },
  },
  {
    title: 'The tennis racket',
    look: 'Throw a racket spinning about the axis across its face and it lands with the face turned over. Watch the path of L on the sphere hug the separatrix.',
    query: { shape: 'racket', axis: 'intermediate', spin: '6', tilt: '2' },
  },
]
