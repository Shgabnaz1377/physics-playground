import type { ThumbFactory } from '@/sims/registry'
import { runAtom } from '@/physics/sterngerlach'
import { mulberry32 } from '@/lib/random'

/** Atoms splitting at a magnet: half go on, half are turned down. */
export const createThumb: ThumbFactory = () => {
  const rnd = mulberry32(2)
  let atoms: { x: number; fate: number }[] = []
  let due = 0
  return {
    step(dt) {
      due += dt * 5
      while (due >= 1) {
        due -= 1
        atoms.push({ x: 0, fate: runAtom([0], rnd) })
      }
      for (const a of atoms) a.x += dt * 0.35
      atoms = atoms.filter((a) => a.x < 1.1)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const cy = h * 0.5
      const mx = w * 0.4
      ctx.fillStyle = colors.grid
      ctx.fillRect(mx - w * 0.06, cy - h * 0.2, w * 0.12, h * 0.4)
      ctx.fillStyle = colors.accent
      for (const a of atoms) {
        const x = a.x * w
        const off = x > mx ? (x - mx) * 0.6 : 0
        const y = cy + (a.fate === 0 ? off : -off)
        ctx.beginPath()
        ctx.arc(x, y, 3, 0, 2 * Math.PI)
        ctx.fill()
      }
    },
  }
}
