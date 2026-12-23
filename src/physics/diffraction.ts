/**
 * Fraunhofer (far-field) diffraction.
 *
 * Far from an aperture with transmission t(x, y), light of wavelength λ arrives at direction
 * (sin θx, sin θy) with an amplitude proportional to the Fourier transform of t at spatial
 * frequency (sin θx/λ, sin θy/λ). So one 2D FFT of the aperture gives the pattern for every
 * wavelength at once: a wavelength only sets how spatial frequency maps to angle. That is why
 * white light through a grating fans out into spectra.
 *
 * Lengths are in micrometres. The aperture plane is N × N cells of DX µm; the transform's
 * frequency spacing is 1/(N DX) per µm.
 */

import { fft2 } from '@/lib/fft'

export const N = 512
export const DX = 10

export type Shape = 'slit' | 'double' | 'grating' | 'circle' | 'square'

export interface ApertureParams {
  shape: Shape
  /** Slit width, or the circle's diameter, or the square's side (µm). */
  a: number
  /** Distance between slit centres (µm). */
  d: number
  /** Number of slits in the grating. */
  slits: number
}

/** Length of the overlap of [x0, x1] with [a, b]. */
function overlap(x0: number, x1: number, a: number, b: number): number {
  return Math.max(0, Math.min(x1, b) - Math.max(x0, a))
}

/** Centres of the slits for each slit shape. */
export function slitCentres(p: ApertureParams): number[] {
  if (p.shape === 'slit') return [0]
  if (p.shape === 'double') return [-p.d / 2, p.d / 2]
  if (p.shape === 'grating') return Array.from({ length: p.slits }, (_, i) => (i - (p.slits - 1) / 2) * p.d)
  return []
}

/** Slits are this tall, much taller than wide, so their pattern spreads only sideways. */
export const SLIT_HEIGHT = 2000

/**
 * Transmission of each cell, as the fraction of the cell that is open (circles are supersampled
 * 8 × 8). Edges that fall on cell boundaries, multiples of DX, are represented exactly; an edge
 * inside a cell becomes a half-open cell, which dims the far field slightly at large angles.
 */
export function aperture(p: ApertureParams): Float64Array {
  const t = new Float64Array(N * N)
  // Cell edges fall on multiples of DX, so slits whose edges are too are represented exactly.
  const c = (i: number) => (i - N / 2 + 0.5) * DX
  const centres = slitCentres(p)
  for (let j = 0; j < N; j++) {
    const y0 = c(j) - DX / 2
    const y1 = y0 + DX
    for (let i = 0; i < N; i++) {
      const x0 = c(i) - DX / 2
      const x1 = x0 + DX
      let v = 0
      if (p.shape === 'circle') {
        const r = p.a / 2
        if (Math.hypot(c(i), c(j)) > r + DX) continue
        let inside = 0
        for (let sy = 0; sy < 8; sy++) {
          for (let sx = 0; sx < 8; sx++) {
            const x = x0 + ((sx + 0.5) * DX) / 8
            const y = y0 + ((sy + 0.5) * DX) / 8
            if (x * x + y * y <= r * r) inside++
          }
        }
        v = inside / 64
      } else if (p.shape === 'square') {
        v = (overlap(x0, x1, -p.a / 2, p.a / 2) * overlap(y0, y1, -p.a / 2, p.a / 2)) / (DX * DX)
      } else {
        const fy = overlap(y0, y1, -SLIT_HEIGHT / 2, SLIT_HEIGHT / 2) / DX
        if (!fy) continue
        let fx = 0
        for (const xc of centres) fx += overlap(x0, x1, xc - p.a / 2, xc + p.a / 2) / DX
        v = Math.min(1, fx) * fy
      }
      t[j * N + i] = v
    }
  }
  return t
}

/**
 * Far-field intensity |T(fx, fy)|², shifted so that zero frequency sits at (N/2, N/2) and scaled
 * so that the central value is 1 when the aperture is open there.
 */
export function farField(t: Float64Array): Float64Array {
  const re = Float64Array.from(t)
  const im = new Float64Array(N * N)
  // Multiplying by (−1)^(i+j) centres the transform.
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if ((i + j) & 1) re[j * N + i] = -re[j * N + i]!
  fft2(re, im, N)
  // The aperture is piecewise constant over cells of width DX, so its continuous transform is the
  // DFT times each cell's own transform, DX sinc(π f DX) along each axis. Including that factor
  // removes most of the error of treating the cells as points.
  const cell = new Float64Array(N)
  for (let k = 0; k < N; k++) cell[k] = sinc(Math.PI * frequencyAt(k) * DX) ** 2
  const out = new Float64Array(N * N)
  let peak = 0
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i
      out[k] = (re[k]! * re[k]! + im[k]! * im[k]!) * cell[i]! * cell[j]!
      peak = Math.max(peak, out[k]!)
    }
  }
  if (peak > 0) for (let k = 0; k < out.length; k++) out[k] = out[k]! / peak
  return out
}

/** Spatial frequency (cycles per µm) of index k along either axis of the shifted transform. */
export function frequencyAt(k: number): number {
  return (k - N / 2) / (N * DX)
}

/** Bilinear sample of the shifted intensity at spatial frequency (fx, fy) per µm; 0 outside. */
export function sample(I: Float64Array, fx: number, fy: number): number {
  const u = fx * N * DX + N / 2
  const v = fy * N * DX + N / 2
  const i = Math.floor(u)
  const j = Math.floor(v)
  if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0
  const a = u - i
  const b = v - j
  const k = j * N + i
  return (I[k]! * (1 - a) + I[k + 1]! * a) * (1 - b) + (I[k + N]! * (1 - a) + I[k + N + 1]! * a) * b
}

/**
 * `sample` over a whole grid, out[y·W + x] = I(fx[x], fy[y]). The interpolation indices and weights
 * along each axis are worked out once, so a screen costs four reads and a few multiplies per pixel.
 */
export function sampleGrid(I: Float64Array, fx: ArrayLike<number>, fy: ArrayLike<number>, out: Float64Array): Float64Array {
  const W = fx.length
  const H = fy.length
  const ix = new Int32Array(W)
  const ax = new Float64Array(W)
  for (let x = 0; x < W; x++) {
    const u = fx[x]! * N * DX + N / 2
    const i = Math.floor(u)
    ix[x] = i < 0 || i >= N - 1 ? -1 : i
    ax[x] = u - i
  }
  for (let y = 0; y < H; y++) {
    const v = fy[y]! * N * DX + N / 2
    const j = Math.floor(v)
    const row = y * W
    if (j < 0 || j >= N - 1) {
      out.fill(0, row, row + W)
      continue
    }
    const b = v - j
    const r0 = j * N
    for (let x = 0; x < W; x++) {
      const i = ix[x]!
      if (i < 0) {
        out[row + x] = 0
        continue
      }
      const a = ax[x]!
      const k = r0 + i
      out[row + x] = (I[k]! * (1 - a) + I[k + 1]! * a) * (1 - b) + (I[k + N]! * (1 - a) + I[k + N + 1]! * a) * b
    }
  }
  return out
}

function sinc(x: number): number {
  return Math.abs(x) < 1e-12 ? 1 : Math.sin(x) / x
}

/** Bessel function J1, by its series for small x and Hankel's asymptotic form for large x. */
export function besselJ1(x: number): number {
  const ax = Math.abs(x)
  if (ax < 12) {
    let term = x / 2
    let sum = term
    for (let k = 1; k < 60; k++) {
      term *= -(x * x) / (4 * k * (k + 1))
      sum += term
      if (Math.abs(term) < 1e-17) break
    }
    return sum
  }
  const z = 8 / ax
  const y = z * z
  const xx = ax - 2.356194491
  const p = 1 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * -0.240337019e-6)))
  const q = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)))
  const ans = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * p - z * Math.sin(xx) * q)
  return x < 0 ? -ans : ans
}

/**
 * Theoretical intensity along the horizontal axis, relative to the centre, at spatial frequency
 * s = sin θ/λ. Single slit sinc², double slit with cos² fringes, N-slit grating, Airy disc.
 */
export function theory(p: ApertureParams, s: number): number {
  const env = sinc(Math.PI * p.a * s) ** 2
  if (p.shape === 'slit' || p.shape === 'square') return env
  if (p.shape === 'double') return env * Math.cos(Math.PI * p.d * s) ** 2
  if (p.shape === 'grating') {
    const ph = Math.PI * p.d * s
    const den = p.slits * Math.sin(ph)
    const arr = Math.abs(den) < 1e-12 ? 1 : Math.sin(p.slits * ph) / den
    return env * arr * arr
  }
  const x = Math.PI * p.a * s
  return Math.abs(x) < 1e-12 ? 1 : ((2 * besselJ1(x)) / x) ** 2
}

/** First zero of the Airy pattern, in units of λ/D. */
export const AIRY_FIRST_ZERO = 3.8317059702 / Math.PI

/** Approximate sRGB colour of a spectral wavelength (nm), for drawing; [0, 1] channels. */
export function wavelengthRGB(nm: number): [number, number, number] {
  let r = 0
  let g = 0
  let b = 0
  if (nm < 440) {
    r = (440 - nm) / 60
    b = 1
  } else if (nm < 490) {
    g = (nm - 440) / 50
    b = 1
  } else if (nm < 510) {
    g = 1
    b = (510 - nm) / 20
  } else if (nm < 580) {
    r = (nm - 510) / 70
    g = 1
  } else if (nm < 645) {
    r = 1
    g = (645 - nm) / 65
  } else r = 1
  // Fade at the ends of the visible range, where the eye is less sensitive.
  const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (780 - nm)) / 80 : 1
  return [r * f, g * f, b * f]
}
