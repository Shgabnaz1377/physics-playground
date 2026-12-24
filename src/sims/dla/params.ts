import { num } from '@/lib/params'

export const dlaSpecs = {
  /** Chance a walker sticks when it touches the cluster. */
  stick: num(1, 0.02, 1, 0.01),
  /** Stop after this many particles. */
  target: num(8000, 500, 20000, 500),
}
