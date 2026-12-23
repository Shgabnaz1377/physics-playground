import { figureEight, kepler, trojan, type Scenario } from '@/physics/orbits'

export type ScenarioKind = 'kepler' | 'figure8' | 'trojan'

export function buildScenario(kind: ScenarioKind, ecc: number, mu: number): Scenario {
  switch (kind) {
    case 'kepler':
      return kepler(ecc)
    case 'figure8':
      return figureEight()
    case 'trojan':
      // A larger nudge than the default makes the tadpole libration clearly visible.
      return trojan(mu, 0.01)
  }
}
