import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'No hidden layer, no chance',
    look: 'With no hidden layer the network is logistic regression: it can only draw a straight line, and the circles defeat it at about 50%.',
    query: { dataset: 'circles', layers: '0', features: 'xy' },
  },
  {
    title: 'Or give it better inputs',
    look: 'The same straight-line model, now fed x², y² and xy as well, separates the circles easily: the right features can stand in for depth.',
    query: { dataset: 'circles', layers: '0', features: 'xy2', lr: '0.1' },
  },
  {
    title: 'Overfitting',
    look: 'A big network on 40 noisy points: the training loss keeps falling while the test loss turns up, and the boundary grows wiggles around single points. Add weight decay to calm it.',
    query: { dataset: 'moons', noise: '0.25', points: '40', layers: '3', width: '16', lr: '0.03', test: '1' },
  },
  {
    title: 'Learning rate too high',
    look: 'At a learning rate of 0.3 Adam overshoots: the loss jumps around and the boundary flickers instead of settling.',
    query: { dataset: 'spiral', lr: '0.3' },
  },
]
