import { describe, expect, it } from 'vitest'
import type { Experiment } from '@/components/TryThis.vue'
import { parseParam, type ParamSpec } from '@/lib/params'

// Every "Try this" card sets parameters through a link. A misspelt key, or a value outside the
// slider's range, would be dropped or clamped without a word, and the card would describe
// something the simulation never shows.
const experimentFiles = import.meta.glob<{ experiments: Experiment[] }>('../src/sims/*/experiments.ts', { eager: true })
const paramFiles = import.meta.glob<Record<string, Record<string, ParamSpec>>>('../src/sims/*/params.ts', { eager: true })

describe('"Try this" experiments', () => {
  const dirs = Object.keys(experimentFiles).map((f) => f.split('/').at(-2)!)

  it('cover every simulation', () => {
    expect(dirs.length).toBe(Object.keys(paramFiles).length)
  })

  for (const dir of dirs) {
    it(`${dir}: every link sets real parameters to values its sliders can show`, () => {
      const { experiments } = experimentFiles[`../src/sims/${dir}/experiments.ts`]!
      const mod = paramFiles[`../src/sims/${dir}/params.ts`]!
      const found = Object.entries(mod).filter(([name]) => name.endsWith('Specs'))
      expect(found).toHaveLength(1)
      const specs = found[0]![1]
      expect(experiments.length).toBeGreaterThan(0)
      const problems: string[] = []
      for (const e of experiments) {
        for (const [key, raw] of Object.entries(e.query ?? {})) {
          const spec = specs[key]
          if (!spec) {
            problems.push(`${e.title}: unknown parameter ${key}`)
            continue
          }
          const value = String(raw)
          const parsed = parseParam(spec, value)
          const ok =
            spec.type === 'number'
              ? Number(value) === parsed
              : spec.type === 'boolean'
                ? ['0', '1', 'true', 'false'].includes(value)
                : parsed === value
          if (!ok) problems.push(`${e.title}: ${key}=${value} becomes ${String(parsed)}`)
        }
      }
      expect(problems).toEqual([])
    })
  }
})
