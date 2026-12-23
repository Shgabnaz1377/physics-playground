import { describe, expect, it } from 'vitest'
import { accuracy, adamStep, createAdam, createMlp, lossAndGrad, makeDataset, workspace, type Activation, type Dataset } from '@/physics/mlp'

const all = (d: Dataset) => Array.from(d.label, (_, i) => i)

function train(hidden: number[], act: Activation, feats: 'xy' | 'xy2', data: Dataset, steps: number, lr = 0.03, lambda = 0, seed = 3) {
  const m = createMlp(hidden, act, feats, seed)
  const g = new Float64Array(m.params.length)
  const opt = createAdam(m.params.length)
  const ws = workspace(m)
  const idx = all(data)
  const losses: number[] = []
  for (let k = 0; k < steps; k++) {
    g.fill(0)
    losses.push(lossAndGrad(m, data, idx, lambda, g, ws))
    adamStep(m.params, g, opt, lr)
  }
  return { m, losses }
}

describe('backpropagation', () => {
  it('matches central finite differences for every parameter', () => {
    const data = makeDataset('spiral', 30, 0.1, 7)
    for (const act of ['tanh', 'relu'] as const) {
      for (const feats of ['xy', 'xy2'] as const) {
        const m = createMlp([5, 4], act, feats, 11)
        const g = new Float64Array(m.params.length)
        const idx = all(data)
        lossAndGrad(m, data, idx, 0.01, g)
        const h = 1e-6
        for (let i = 0; i < m.params.length; i++) {
          const p0 = m.params[i]!
          m.params[i] = p0 + h
          const up = lossAndGrad(m, data, idx, 0.01, null)
          m.params[i] = p0 - h
          const dn = lossAndGrad(m, data, idx, 0.01, null)
          m.params[i] = p0
          const fd = (up - dn) / (2 * h)
          expect(Math.abs(fd - g[i]!)).toBeLessThan(1e-6 * Math.max(1, Math.abs(fd)))
        }
      }
    }
  })
})

describe('training', () => {
  it('solves XOR with one hidden layer, which logistic regression cannot', () => {
    const data = makeDataset('xor', 200, 0.05, 1)
    expect(accuracy(train([4], 'tanh', 'xy', data, 600).m, data)).toBeGreaterThan(0.97)
    expect(accuracy(train([], 'tanh', 'xy', data, 600).m, data)).toBeLessThan(0.7)
  })

  it('lets a linear model separate circles once it is given x², y² and xy', () => {
    const data = makeDataset('circles', 200, 0.05, 2)
    expect(accuracy(train([], 'tanh', 'xy', data, 800).m, data)).toBeLessThan(0.7)
    expect(accuracy(train([], 'tanh', 'xy2', data, 800, 0.1).m, data)).toBeGreaterThan(0.97)
  })

  it('learns the spiral with two hidden layers, with the loss falling', () => {
    const data = makeDataset('spiral', 300, 0.03, 4)
    const { m, losses } = train([16, 16], 'tanh', 'xy', data, 2500, 0.02)
    expect(accuracy(m, data)).toBeGreaterThan(0.95)
    expect(losses.at(-1)!).toBeLessThan(0.2 * losses[0]!)
  })

  it('shrinks the weights under L2 weight decay', () => {
    const data = makeDataset('moons', 200, 0.1, 5)
    const norm = (p: Float64Array) => Math.sqrt(p.reduce((a, v) => a + v * v, 0))
    const free = train([8], 'relu', 'xy', data, 800, 0.03, 0).m
    const decayed = train([8], 'relu', 'xy', data, 800, 0.03, 0.05).m
    expect(norm(decayed.params)).toBeLessThan(0.6 * norm(free.params))
    expect(accuracy(free, data)).toBeGreaterThan(0.95)
  })
})

describe('datasets', () => {
  it('are balanced, deterministic for a seed, and lie roughly in [−1, 1]²', () => {
    for (const name of ['circles', 'xor', 'moons', 'spiral'] as const) {
      const a = makeDataset(name, 200, 0.1, 9)
      const b = makeDataset(name, 200, 0.1, 9)
      expect(Array.from(a.x)).toEqual(Array.from(b.x))
      expect(a.label.reduce((s, v) => s + v, 0)).toBe(100)
      for (let i = 0; i < 200; i++) expect(Math.max(Math.abs(a.x[i]!), Math.abs(a.y[i]!))).toBeLessThan(1.4)
    }
  })
})
