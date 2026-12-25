import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const PAGES = [
  '/',
  '/sim/wave',
  '/sim/double-pendulum',
  '/sim/ising',
  '/sim/heat',
  '/sim/lennard-jones',
  '/sim/optimizers',
  '/sim/fourier',
  '/sim/quantum-tunnelling',
  '/sim/orbits',
  '/sim/lorenz',
  '/sim/coupled-oscillators',
  '/sim/random-walks',
  '/sim/quantum-states',
  '/sim/resonance',
  '/sim/logistic-map',
  '/sim/electric-fields',
  '/sim/magnetic-fields',
  '/sim/doppler',
  '/sim/hydrogen',
  '/sim/fluid-flow',
  '/sim/relativity',
  '/sim/synchronisation',
  '/sim/percolation',
  '/sim/diffraction',
  '/sim/blackbody',
  '/sim/optics',
  '/sim/spinning',
  '/sim/heat-engine',
  '/sim/induction',
  '/sim/em-waves',
  '/sim/spin',
  '/sim/neural-network',
  '/sim/black-hole',
  '/sim/sandpile',
  '/sim/traffic', '/sim/bands', '/sim/mcmc', '/sim/currents', '/sim/drum', '/sim/bell', '/sim/projectile', '/sim/kmeans',
  '/sim/turing',
  '/sim/epidemic',
  '/sim/brachistochrone',
  '/sim/polarisation',
  '/sim/rainbow',
  '/sim/mandelbrot',
  '/sim/coriolis',
  '/sim/vdw',
  '/sim/thin-films',
  '/sim/magnetic-pendulum',
  '/sim/kapitza',
  '/sim/rlc',
  '/sim/chladni',
  '/sim/rutherford',
  '/sim/lagrange',
  '/sim/pendulum-wave',
  '/sim/photoelectric',
  '/sim/pi-blocks',
  '/sim/driven-pendulum',
  '/sim/tides',
  '/sim/decay',
  '/sim/dla',
  '/sim/sky',
  '/sim/rolling',
  '/sim/entropy',
  '/sim/spectra',
  '/sim/compton',
  '/sim/fermions-bosons',
  '/sim/stern-gerlach',
  '/sim/top',
  '/sim/transmission-line',
  '/sim/resistor-grid',
  '/sim/buffon',
  '/sim/quantum-tunnelling?embed=1',
]

// Automated WCAG 2.1 AA checks (axe-core) on every page, in both themes: the light theme on a
// desktop screen and the dark theme on a phone, where wide equations have to scroll.
for (const theme of ['light', 'dark'] as const) {
  for (const path of PAGES) {
    test(`${path} has no axe violations in the ${theme} theme`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('pp-theme', t), theme)
      if (theme === 'dark') await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(path)
      await page.waitForTimeout(300)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(
        violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([])
    })
  }
}
