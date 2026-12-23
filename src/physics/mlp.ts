/**
 * A small fully connected neural network (multilayer perceptron) for binary
 * classification of points in the plane, trained by backpropagation and Adam.
 *
 *   h₀ = features(x, y),  h_{l+1} = f(W_l h_l + b_l),  p = σ(w·h_L + b)
 *
 * Loss: mean binary cross-entropy plus an L2 penalty ½λ‖W‖² on the weights
 * (not the biases). Gradients are exact (checked against finite differences
 * in the tests).
 */

import { gaussian, mulberry32 } from '@/lib/random'

export type Activation = 'tanh' | 'relu'
export type FeatureSet = 'xy' | 'xy2'

export interface Mlp {
  /** Layer sizes, input first, output (1) last. */
  readonly sizes: readonly number[]
  readonly activation: Activation
  readonly features: FeatureSet
  /** All weights and biases, layer by layer: W_l (out × in, row-major) then b_l. */
  readonly params: Float64Array
  /** Offsets of W_l and b_l in params. */
  readonly wOff: readonly number[]
  readonly bOff: readonly number[]
}

export function featureCount(f: FeatureSet): number {
  return f === 'xy' ? 2 : 5
}

export function featurize(f: FeatureSet, x: number, y: number, out: Float64Array): void {
  out[0] = x
  out[1] = y
  if (f === 'xy2') {
    out[2] = x * x
    out[3] = y * y
    out[4] = x * y
  }
}

export function createMlp(hidden: readonly number[], activation: Activation, features: FeatureSet, seed = 1): Mlp {
  const sizes = [featureCount(features), ...hidden, 1]
  const wOff: number[] = []
  const bOff: number[] = []
  let n = 0
  for (let l = 0; l + 1 < sizes.length; l++) {
    wOff.push(n)
    n += sizes[l]! * sizes[l + 1]!
    bOff.push(n)
    n += sizes[l + 1]!
  }
  const params = new Float64Array(n)
  const rnd = mulberry32(seed)
  for (let l = 0; l + 1 < sizes.length; l++) {
    const fanIn = sizes[l]!
    // Glorot-style scale for tanh, He for ReLU.
    const s = activation === 'relu' ? Math.sqrt(2 / fanIn) : Math.sqrt(1 / fanIn)
    for (let i = 0; i < fanIn * sizes[l + 1]!; i++) params[wOff[l]! + i] = s * gaussian(rnd)
    if (activation === 'relu') for (let i = 0; i < sizes[l + 1]!; i++) params[bOff[l]! + i] = 0.1
  }
  return { sizes, activation, features, params, wOff, bOff }
}

function act(a: Activation, z: number): number {
  return a === 'tanh' ? Math.tanh(z) : z > 0 ? z : 0
}

/** Derivative of the activation, written in terms of its output h. */
function dact(a: Activation, h: number): number {
  return a === 'tanh' ? 1 - h * h : h > 0 ? 1 : 0
}

/** Scratch buffers for one forward/backward pass. */
export interface Workspace {
  readonly h: Float64Array[]
  readonly d: Float64Array[]
}

export function workspace(m: Mlp): Workspace {
  return { h: m.sizes.map((n) => new Float64Array(n)), d: m.sizes.map((n) => new Float64Array(n)) }
}

/** Probability of class 1 at (x, y). Fills ws.h with every layer's activations. */
export function predict(m: Mlp, x: number, y: number, ws: Workspace = workspace(m)): number {
  const { sizes, params: P } = m
  featurize(m.features, x, y, ws.h[0]!)
  const L = sizes.length - 1
  for (let l = 0; l < L; l++) {
    const nin = sizes[l]!
    const nout = sizes[l + 1]!
    const hin = ws.h[l]!
    const hout = ws.h[l + 1]!
    const w = m.wOff[l]!
    const b = m.bOff[l]!
    for (let j = 0; j < nout; j++) {
      let z = P[b + j]!
      const row = w + j * nin
      for (let i = 0; i < nin; i++) z += P[row + i]! * hin[i]!
      hout[j] = l === L - 1 ? 1 / (1 + Math.exp(-z)) : act(m.activation, z)
    }
  }
  return ws.h[L]![0]!
}

export interface Dataset {
  x: Float64Array
  y: Float64Array
  label: Uint8Array
}

/** Clamped log so a confident wrong answer costs a lot but never infinity. */
function safeLog(p: number): number {
  return Math.log(Math.max(p, 1e-12))
}

/**
 * Loss over the given samples, and its gradient (added into grad, which must
 * be zeroed by the caller if a fresh gradient is wanted).
 */
export function lossAndGrad(m: Mlp, data: Dataset, idx: ArrayLike<number>, lambda: number, grad: Float64Array | null, ws: Workspace = workspace(m)): number {
  const { sizes, params: P } = m
  const L = sizes.length - 1
  const n = idx.length
  let loss = 0
  for (let k = 0; k < n; k++) {
    const s = idx[k]!
    const t = data.label[s]!
    const p = predict(m, data.x[s]!, data.y[s]!, ws)
    loss -= t ? safeLog(p) : safeLog(1 - p)
    if (!grad) continue
    // Output layer: d(loss)/dz = p − t for sigmoid with cross-entropy.
    ws.d[L]![0] = (p - t) / n
    for (let l = L - 1; l >= 0; l--) {
      const nin = sizes[l]!
      const nout = sizes[l + 1]!
      const hin = ws.h[l]!
      const dout = ws.d[l + 1]!
      const din = ws.d[l]!
      const w = m.wOff[l]!
      const b = m.bOff[l]!
      din.fill(0)
      for (let j = 0; j < nout; j++) {
        const dj = dout[j]!
        if (dj === 0) continue
        grad[b + j] = grad[b + j]! + dj
        const row = w + j * nin
        for (let i = 0; i < nin; i++) {
          grad[row + i] = grad[row + i]! + dj * hin[i]!
          din[i] = din[i]! + dj * P[row + i]!
        }
      }
      if (l > 0) for (let i = 0; i < nin; i++) din[i] = din[i]! * dact(m.activation, hin[i]!)
    }
  }
  loss /= n
  if (lambda > 0) {
    let w2 = 0
    for (let l = 0; l < L; l++) {
      const start = m.wOff[l]!
      const end = m.bOff[l]!
      for (let i = start; i < end; i++) {
        w2 += P[i]! * P[i]!
        if (grad) grad[i] = grad[i]! + lambda * P[i]!
      }
    }
    loss += 0.5 * lambda * w2
  }
  return loss
}

/** Classification accuracy on a dataset. */
export function accuracy(m: Mlp, data: Dataset, ws: Workspace = workspace(m)): number {
  let ok = 0
  for (let i = 0; i < data.label.length; i++) if (predict(m, data.x[i]!, data.y[i]!, ws) > 0.5 === (data.label[i] === 1)) ok++
  return ok / data.label.length
}

export interface Adam {
  m: Float64Array
  v: Float64Array
  t: number
}

export function createAdam(n: number): Adam {
  return { m: new Float64Array(n), v: new Float64Array(n), t: 0 }
}

/** One Adam update of the parameters with the given gradient. */
export function adamStep(P: Float64Array, g: Float64Array, s: Adam, lr: number, b1 = 0.9, b2 = 0.999, eps = 1e-8): void {
  s.t++
  const c1 = 1 - b1 ** s.t
  const c2 = 1 - b2 ** s.t
  for (let i = 0; i < P.length; i++) {
    s.m[i] = b1 * s.m[i]! + (1 - b1) * g[i]!
    s.v[i] = b2 * s.v[i]! + (1 - b2) * g[i]! * g[i]!
    P[i] = P[i]! - (lr * (s.m[i]! / c1)) / (Math.sqrt(s.v[i]! / c2) + eps)
  }
}

export type DatasetName = 'circles' | 'xor' | 'moons' | 'spiral'

/** n points (half of each class) in roughly [−1, 1]², with Gaussian noise. */
export function makeDataset(name: DatasetName, n: number, noise: number, seed: number): Dataset {
  const rnd = mulberry32(seed)
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  const label = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const c = i % 2
    let px: number
    let py: number
    if (name === 'circles') {
      const r = c ? 0.25 + 0.15 * rnd() : 0.65 + 0.2 * rnd()
      const a = 2 * Math.PI * rnd()
      px = r * Math.cos(a)
      py = r * Math.sin(a)
    } else if (name === 'xor') {
      // Keep clear of the axes so the classes are separable before noise.
      const sx = rnd() < 0.5 ? -1 : 1
      const sy = c ? -sx : sx
      px = sx * (0.1 + 0.8 * rnd())
      py = sy * (0.1 + 0.8 * rnd())
    } else if (name === 'moons') {
      // Two interlocking half circles, centred on the origin.
      const a = Math.PI * rnd()
      px = 0.75 * ((c ? 1 - Math.cos(a) : Math.cos(a)) - 0.5)
      py = 0.75 * ((c ? 0.5 - Math.sin(a) : Math.sin(a)) - 0.25)
    } else {
      // Two interleaved arms, each turning 1.5 times.
      const t = rnd()
      const r = 0.1 + 0.8 * t
      const a = 3 * Math.PI * t + c * Math.PI
      px = r * Math.cos(a)
      py = r * Math.sin(a)
    }
    x[i] = px + noise * gaussian(rnd)
    y[i] = py + noise * gaussian(rnd)
    label[i] = c
  }
  return { x, y, label }
}

/** Number of trainable parameters. */
export function paramCount(m: Mlp): number {
  return m.params.length
}
