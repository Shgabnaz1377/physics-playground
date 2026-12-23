import { bool, num, oneOf } from '@/lib/params'

export const neuralSpecs = {
  dataset: oneOf(['spiral', 'circles', 'xor', 'moons'] as const, 'spiral'),
  noise: num(0.05, 0, 0.3, 0.01),
  /** Training points (the test set always has 200). */
  points: num(200, 20, 400, 10),
  /** Hidden layers (0 = logistic regression). */
  layers: num(2, 0, 3, 1),
  /** Neurons per hidden layer. */
  width: num(8, 1, 16, 1),
  activation: oneOf(['tanh', 'relu'] as const, 'tanh'),
  /** Inputs: x and y, or also x², y², xy. */
  features: oneOf(['xy', 'xy2'] as const, 'xy'),
  lr: num(0.03, 0.001, 0.3, 0.001),
  /** L2 weight decay λ. */
  lambda: num(0, 0, 0.05, 0.001),
  /** Training steps per frame. */
  speed: num(4, 1, 30, 1),
  test: bool(false),
}
