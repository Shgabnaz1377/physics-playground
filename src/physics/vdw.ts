/**
 * The van der Waals gas in reduced units (p, v, t measured in units of the
 * critical pressure, volume and temperature):
 *   p = 8t / (3v − 1) − 3 / v².
 * Below t = 1 each isotherm has a loop; the real fluid instead boils at a fixed
 * pressure p_s found by Maxwell's equal-area rule, between the liquid volume v_l
 * and the gas volume v_g.
 */

export const pressure = (v: number, t: number) => (8 * t) / (3 * v - 1) - 3 / (v * v)
export const dpdv = (v: number, t: number) => (-24 * t) / (3 * v - 1) ** 2 + 6 / (v * v * v)
/** ∫ p dv along an isotherm. */
export const work = (v: number, t: number) => ((8 * t) / 3) * Math.log(3 * v - 1) + 3 / v

/** Where the isotherm turns (dp/dv = 0), below t = 1: [v_min-pressure-side, v_max-pressure-side] = [liquid spinodal, gas spinodal]. */
export function spinodals(t: number): [number, number] | null {
  if (t >= 1) return null
  // dp/dv = 0 ⇔ 4 t v³ = (3v − 1)²; one root in (1/3, 1), one in (1, ∞).
  const g = (v: number) => 4 * t * v ** 3 - (3 * v - 1) ** 2
  const bis = (lo: number, hi: number) => {
    let glo = g(lo)
    for (let k = 0; k < 100; k++) {
      const m = (lo + hi) / 2
      const gm = g(m)
      if (gm * glo <= 0) hi = m
      else {
        lo = m
        glo = gm
      }
    }
    return (lo + hi) / 2
  }
  return [bis(1 / 3 + 1e-9, 1), bis(1, 50)]
}

/** The smallest and largest volume at which the isotherm t has pressure p (outer roots of the cubic). */
export function outerRoots(p: number, t: number): [number, number] {
  const sp = spinodals(t)!
  const f = (v: number) => pressure(v, t) - p
  const bis = (lo: number, hi: number) => {
    let flo = f(lo)
    for (let k = 0; k < 100; k++) {
      const m = (lo + hi) / 2
      const fm = f(m)
      if (fm * flo <= 0) hi = m
      else {
        lo = m
        flo = fm
      }
    }
    return (lo + hi) / 2
  }
  // Liquid branch: p falls steeply from +∞ at v = 1/3 to its minimum at the liquid spinodal.
  const vl = bis(1 / 3 + 1e-12, sp[0])
  // Gas branch: from the maximum at the gas spinodal p falls to 0 as v → ∞.
  let hi = sp[1] * 2
  while (f(hi) > 0) hi *= 2
  const vg = bis(sp[1], hi)
  return [vl, vg]
}

export interface Coexistence {
  p: number
  vl: number
  vg: number
}

/** Maxwell's construction at t < 1: the pressure where the areas above and below the line are equal. */
export function maxwell(t: number): Coexistence | null {
  const sp = spinodals(t)
  if (!sp) return null
  let lo = Math.max(1e-9, pressure(sp[0], t))
  let hi = pressure(sp[1], t)
  // Net area between the isotherm and the line p from v_l to v_g: positive when p is too low.
  const net = (p: number) => {
    const [vl, vg] = outerRoots(p, t)
    return work(vg, t) - work(vl, t) - p * (vg - vl)
  }
  for (let k = 0; k < 100; k++) {
    const m = (lo + hi) / 2
    if (net(m) > 0) lo = m
    else hi = m
  }
  const p = (lo + hi) / 2
  const [vl, vg] = outerRoots(p, t)
  return { p, vl, vg }
}

/** The pressure the real fluid has at (v, t): the isotherm, flattened to p_s inside the coexistence region. */
export function equilibriumPressure(v: number, t: number): number {
  const c = maxwell(t)
  if (c && v > c.vl && v < c.vg) return c.p
  return pressure(v, t)
}

/** Fraction of the substance that is liquid at overall volume v (lever rule): 0 or 1 outside the region, NaN above t = 1. */
export function liquidFraction(v: number, t: number): number {
  const c = maxwell(t)
  if (!c) return NaN
  if (v <= c.vl) return 1
  if (v >= c.vg) return 0
  return (c.vg - v) / (c.vg - c.vl)
}

/** The coexistence dome (binodal) and the spinodal, sampled from t = tMin up to the critical point. */
export function phaseCurves(tMin = 0.5, n = 60) {
  const binodal: { t: number; p: number; vl: number; vg: number }[] = []
  const spinodal: { t: number; v1: number; p1: number; v2: number; p2: number }[] = []
  for (let k = 0; k < n; k++) {
    // Denser near t = 1 where the dome closes.
    const t = 1 - (1 - tMin) * (1 - k / n) ** 2
    const c = maxwell(t)!
    binodal.push({ t, ...c })
    const [v1, v2] = spinodals(t)!
    spinodal.push({ t, v1, p1: pressure(v1, t), v2, p2: pressure(v2, t) })
  }
  binodal.push({ t: 1, p: 1, vl: 1, vg: 1 })
  spinodal.push({ t: 1, v1: 1, p1: 1, v2: 1, p2: 1 })
  return { binodal, spinodal }
}
