import { createFdtd, paint, yeeOmega, type Fdtd } from '@/physics/maxwell'

export const NX = 320
export const NY = 240
export const ABSORB = 22
export const S = 0.5

export interface Antenna {
  x: number
  y: number
  /** Phase lag, radians. */
  phase: number
  amp: number
}

export interface EmScene {
  grid: Fdtd
  antennas: Antenna[]
  /** Angular frequency giving the chosen vacuum wavelength on this grid. */
  omega: number
  /** Lens geometry, for drawing and the focus prediction. */
  lens?: { cx: number; R: number; half: number; thick: number }
  /** Waveguide plates: rows of the two plates, and where the guide starts. */
  guide?: { y0: number; y1: number; x0: number }
  cage?: { cx: number; cy: number; r: number }
  /** Phased array: where the beam is measured (centre and arc radius). */
  arc?: { x: number; y: number; r: number }
}

export interface SceneParams {
  scene: 'antenna' | 'array' | 'waveguide' | 'lens' | 'cage'
  wavelength: number
  elements: number
  spacing: number
  phase: number
  width: number
  index: number
  gap: number
}

export function buildScene(p: SceneParams, nx = NX, ny = NY, absorb = ABSORB): EmScene {
  const grid = createFdtd(nx, ny, { S, absorb })
  const omega = yeeOmega((2 * Math.PI) / p.wavelength, 0, S)
  const cy = Math.floor(ny / 2)
  const sc: EmScene = { grid, antennas: [], omega }
  if (p.scene === 'antenna') {
    sc.antennas.push({ x: Math.round(nx * 0.3), y: cy, phase: 0, amp: 1 })
  } else if (p.scene === 'array') {
    const d = p.spacing * p.wavelength
    const x = absorb + 30
    for (let j = 0; j < p.elements; j++) {
      // Antenna j sits above antenna j − 1, so a positive phase step tilts the beam upwards.
      const y = Math.round(cy - (j - (p.elements - 1) / 2) * d)
      if (y > absorb && y < ny - absorb) sc.antennas.push({ x, y, phase: (j * p.phase * Math.PI) / 180, amp: 1 })
    }
    sc.arc = { x, y: cy, r: Math.min(nx - x - absorb - 8, cy - absorb - 8) }
  } else if (p.scene === 'waveguide') {
    // Plates p.width cells apart (centre to centre), so E_z = 0 a distance w apart.
    const y0 = cy - Math.floor(p.width / 2)
    const y1 = y0 + p.width
    const x0 = absorb + 20
    paint(grid, (x, y) => x >= x0 && y >= y0 && y <= y1 && (y === y0 || y === y1 || x === x0), { pec: true })
    for (let y = y0 + 1; y < y1; y++) sc.antennas.push({ x: x0 + 6, y, phase: 0, amp: Math.sin((Math.PI * (y - y0)) / (y1 - y0)) })
    sc.guide = { y0, y1, x0 }
  } else if (p.scene === 'lens') {
    const half = Math.min(50, cy - absorb - 10)
    const R = 100
    const sag = R - Math.sqrt(R * R - half * half)
    const lcx = Math.round(nx * 0.3)
    const n2 = p.index * p.index
    // A symmetric biconvex lens: inside both circles of radius R.
    const c1 = lcx + R - sag
    const c2 = lcx - R + sag
    paint(grid, (x, y) => (x - c1) ** 2 + (y - cy) ** 2 < R * R && (x - c2) ** 2 + (y - cy) ** 2 < R * R, { eps: n2 })
    for (let y = absorb + 2; y < ny - absorb - 2; y++) sc.antennas.push({ x: absorb + 6, y, phase: 0, amp: 0.6 })
    sc.lens = { cx: lcx, R, half, thick: 2 * sag }
  } else {
    const r = 46
    const cx = Math.round(nx * 0.4)
    const posts = Math.max(6, Math.round((2 * Math.PI * r) / (p.gap + 1)))
    const cells = new Set<number>()
    for (let k = 0; k < posts; k++) {
      const a = (2 * Math.PI * k) / posts
      cells.add(Math.round(cy + r * Math.sin(a)) * nx + Math.round(cx + r * Math.cos(a)))
    }
    paint(grid, (x, y) => cells.has(y * nx + x), { pec: true })
    sc.antennas.push({ x: cx, y: cy, phase: 0, amp: 1 })
    sc.cage = { cx, cy, r }
  }
  return sc
}

/**
 * Where a paraxial ray parallel to the axis crosses it behind a thick
 * biconvex lens: back vertex plus the back focal distance.
 */
export function lensFocusX(l: { cx: number; R: number; thick: number }, n: number): number {
  const d = l.thick
  const P = (n - 1) * (2 / l.R - ((n - 1) * d) / (n * l.R * l.R))
  const f = 1 / P
  const bfd = f * (1 - ((n - 1) * d) / (n * l.R))
  return l.cx + d / 2 + bfd
}

/** Normalised array factor of N equal antennas: |Σ e^{ijψ}|² / N², ψ = k d sin θ − Δφ. */
export function arrayFactor(theta: number, N: number, kd: number, dphi: number): number {
  const psi = kd * Math.sin(theta) - dphi
  const s = Math.sin(psi / 2)
  if (Math.abs(s) < 1e-9) return 1
  return (Math.sin((N * psi) / 2) / (N * s)) ** 2
}
