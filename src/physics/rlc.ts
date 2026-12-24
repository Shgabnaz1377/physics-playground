/**
 * A series RLC circuit driven by V(t) = V₀ cos ωt:
 *   L q'' + R q' + q/C = V(t),  i = q'.
 * In the steady state the current is V₀/|Z| with Z = R + i(ωL − 1/ωC),
 * lagging the source by φ = atan((ωL − 1/ωC)/R).
 */

export interface Circuit {
  /** Ω */
  R: number
  /** H */
  L: number
  /** F */
  C: number
}

export const resonance = (c: Circuit) => 1 / Math.sqrt(c.L * c.C)
export const qualityFactor = (c: Circuit) => Math.sqrt(c.L / c.C) / c.R
export const reactance = (c: Circuit, w: number) => w * c.L - 1 / (w * c.C)
export const impedance = (c: Circuit, w: number) => Math.hypot(c.R, reactance(c, w))
/** How far the current lags the source voltage, radians (negative: it leads). */
export const phase = (c: Circuit, w: number) => Math.atan2(reactance(c, w), c.R)
export const currentAmplitude = (c: Circuit, w: number, V0: number) => V0 / impedance(c, w)
/** Mean power delivered: ½ V₀ I cos φ = ½ I² R. */
export const meanPower = (c: Circuit, w: number, V0: number) => 0.5 * currentAmplitude(c, w, V0) ** 2 * c.R

/** The two half-power angular frequencies ω±, which bracket the resonance and are R/L apart. */
export function halfPower(c: Circuit): [number, number] {
  const a = c.R / (2 * c.L)
  const w0 = resonance(c)
  const s = Math.sqrt(a * a + w0 * w0)
  return [s - a, s + a]
}

/** Steady-state source, resistor, inductor and capacitor voltages at time t. */
export function steadyVoltages(c: Circuit, w: number, V0: number, t: number) {
  const I = currentAmplitude(c, w, V0)
  const ph = phase(c, w)
  const arg = w * t - ph
  return {
    source: V0 * Math.cos(w * t),
    i: I * Math.cos(arg),
    R: I * c.R * Math.cos(arg),
    L: -I * w * c.L * Math.sin(arg),
    C: (I / (w * c.C)) * Math.sin(arg),
  }
}

export interface CircuitState {
  q: number
  i: number
  t: number
}

/** One RK4 step of the full equation, transients included. */
export function rk4(s: CircuitState, dt: number, c: Circuit, w: number, V0: number): void {
  const f = (q: number, i: number, t: number) => (V0 * Math.cos(w * t) - c.R * i - q / c.C) / c.L
  const { q, i, t } = s
  const a1 = f(q, i, t)
  const a2 = f(q + 0.5 * dt * i, i + 0.5 * dt * a1, t + 0.5 * dt)
  const a3 = f(q + 0.5 * dt * (i + 0.5 * dt * a1), i + 0.5 * dt * a2, t + 0.5 * dt)
  const a4 = f(q + dt * (i + 0.5 * dt * a2), i + dt * a3, t + dt)
  s.q = q + (dt / 6) * (i + 2 * (i + 0.5 * dt * a1) + 2 * (i + 0.5 * dt * a2) + (i + dt * a3))
  s.i = i + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4)
  s.t = t + dt
}

/** Angular frequency of the free, underdamped ringing: √(ω₀² − (R/2L)²), or 0 if overdamped. */
export const ringing = (c: Circuit) => Math.sqrt(Math.max(0, resonance(c) ** 2 - (c.R / (2 * c.L)) ** 2))
