import { bool, num } from '@/lib/params'

export const decaySpecs = {
  /** Let the daughter decay too: A → B → C. */
  chain: bool(false),
  /** Half-life of the parent, in seconds. */
  T1: num(5, 1, 60, 0.5),
  /** Half-life of the daughter, in seconds. */
  T2: num(2, 0.5, 60, 0.5),
  /** Number of nuclei. */
  N: num(2500, 100, 10000, 100),
  /** Playback speed. */
  speed: num(1, 0.25, 8, 0.25),
}
