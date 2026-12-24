import { skyProfile, wavelengthRgb, waterIndex } from '@/physics/rainbow'

export const LAMBDAS = [405, 430, 455, 480, 505, 530, 555, 580, 605, 630, 655, 680]

/** CSS colour of a wavelength, for drawing rays. */
export function spectrumColour(l: number): string {
  const [r, g, b] = wavelengthRgb(l)
  const gam = (x: number) => Math.round(255 * Math.min(1, x) ** (1 / 2.2))
  return `rgb(${gam(r)}, ${gam(g)}, ${gam(b)})`
}

/** Refractive index for a medium; glass is water's dispersion shifted up to n ≈ 1.52. */
export function indexOf(medium: 'water' | 'glass', l: number): number {
  return medium === 'water' ? waterIndex(l) : waterIndex(l) * 1.142
}

/**
 * Colour of the light reaching the eye against angle from the antisolar point,
 * in 0.1° bins from 0 to 180°, as linear RGB scaled so the brightest bow peaks at 1.
 */
export function bowTable(medium: 'water' | 'glass', ks: number[]): Float32Array {
  const bins = 1800
  const out = new Float32Array(bins * 3)
  for (const l of LAMBDAS) {
    const prof = skyProfile(indexOf(medium, l), ks, bins, 12000)
    const [r, g, b] = wavelengthRgb(l)
    for (let j = 0; j < bins; j++) {
      const v = prof[j]!
      out[3 * j] = out[3 * j]! + v * r
      out[3 * j + 1] = out[3 * j + 1]! + v * g
      out[3 * j + 2] = out[3 * j + 2]! + v * b
    }
  }
  // Smooth over 0.5° (the Sun's width blurs every bow by that much) and normalise.
  const sm = new Float32Array(bins * 3)
  const half = 3
  for (let j = 0; j < bins; j++)
    for (let c = 0; c < 3; c++) {
      let s = 0
      let n = 0
      for (let d = -half; d <= half; d++) {
        const q = j + d
        if (q >= 0 && q < bins) {
          s += out[3 * q + c]!
          n++
        }
      }
      sm[3 * j + c] = s / n
    }
  let peak = 0
  for (let j = 0; j < bins; j++) peak = Math.max(peak, sm[3 * j]! + sm[3 * j + 1]! + sm[3 * j + 2]!)
  for (let j = 0; j < sm.length; j++) sm[j] = sm[j]! / peak
  return sm
}
