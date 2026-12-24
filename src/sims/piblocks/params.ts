import { num } from '@/lib/params'

export const piBlocksSpecs = {
  /** Digits of π to count: the big block is 100^(digits−1) times heavier. */
  digits: num(3, 1, 6, 1),
  /** Playback speed. */
  speed: num(1, 0.1, 3, 0.1),
}
