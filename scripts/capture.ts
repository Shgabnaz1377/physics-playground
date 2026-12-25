/**
 * Capture the README screenshots and GIFs from the running app.
 *
 *   npm run build && npm run capture            # everything
 *   npm run capture -- fourier ising             # only files whose name contains a filter
 *   CHROME_PATH=/path/to/chrome npm run capture  # use an installed Chromium
 *
 * Starts `vite preview`, drives each page with Playwright and writes PNG/GIF
 * files to docs/media/. Everything shown in the README comes from this script,
 * so the images always match the code.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, type Locator, type Page } from '@playwright/test'
import gifenc from 'gifenc'
import { PNG } from 'pngjs'

const PORT = 4191
const BASE = `http://localhost:${PORT}`
const OUT = 'docs/media'

interface Still {
  file: string
  path: string
  theme: 'light' | 'dark'
  /** Seconds to let the simulation run before capturing. */
  wait: number
  /** Optional interaction before waiting. */
  before?: (page: Page) => Promise<void>
  /** Capture the whole page instead of the simulation body. */
  page?: boolean
}

interface Clip {
  file: string
  path: string
  theme: 'light' | 'dark'
  warmup: number
  frames: number
  intervalMs: number
  width: number
}

const stills: Still[] = [
  { file: 'gallery-dark.png', path: '/', theme: 'dark', wait: 2.5, page: true },
  { file: 'gallery-light.png', path: '/', theme: 'light', wait: 2.5, page: true },
  { file: 'wave.png', path: '/sim/wave?speed=8', theme: 'dark', wait: 9 },
  { file: 'wave-intensity.png', path: '/sim/wave?view=intensity&speed=8', theme: 'light', wait: 9 },
  { file: 'double-pendulum.png', path: '/sim/double-pendulum', theme: 'dark', wait: 12 },
  {
    file: 'ising.png',
    path: '/sim/ising',
    theme: 'dark',
    wait: 24,
    before: async (page) => {
      await page.getByRole('button', { name: /Run temperature scan/ }).click()
    },
  },
  { file: 'heat.png', path: '/sim/heat?speed=30', theme: 'light', wait: 8 },
  { file: 'lennard-jones.png', path: '/sim/lennard-jones', theme: 'dark', wait: 10 },
  { file: 'optimizers.png', path: '/sim/optimizers', theme: 'light', wait: 10 },
  { file: 'fourier.png', path: '/sim/fourier?shape=star&terms=40', theme: 'dark', wait: 5.6 },
  { file: 'lorenz.png', path: '/sim/lorenz', theme: 'dark', wait: 9 },
  { file: 'orbits.png', path: '/sim/orbits?scenario=trojan&speed=8', theme: 'dark', wait: 10 },
  { file: 'coupled-oscillators.png', path: '/sim/coupled-oscillators?logSpeed=3', theme: 'dark', wait: 6 },
  { file: 'random-walks.png', path: '/sim/random-walks?n=10000&speed=60', theme: 'dark', wait: 6 },
  { file: 'quantum-states.png', path: '/sim/quantum-states?well=box&state=packet&pos=0.3&k0=5&sigma=0.15&speed=0.5', theme: 'dark', wait: 4 },
  { file: 'fluid-flow.png', path: '/sim/fluid-flow?re=150', theme: 'dark', wait: 12 },
  { file: 'induction.png', path: '/sim/induction?height=0.1&slow=0.15', theme: 'dark', wait: 7 },
  { file: 'em-waves.png', path: '/sim/em-waves?scene=array&elements=10&phase=90&speed=8', theme: 'dark', wait: 8 },
  { file: 'spin.png', path: '/sim/spin?mode=echo&rabi=20&spread=0.5&tau=1.5&T2=8&speed=1', theme: 'dark', wait: 4.2 },
  { file: 'neural-network.png', path: '/sim/neural-network?speed=10', theme: 'dark', wait: 8 },
  { file: 'black-hole.png', path: '/sim/black-hole?scene=light&rays=41&spread=10&zoom=20', theme: 'dark', wait: 5 },
  { file: 'sandpile.png', path: '/sim/sandpile?mode=pile&grains=16&size=200&speed=400000', theme: 'dark', wait: 10 },
  { file: 'traffic.png', path: '/sim/traffic?speed=30', theme: 'dark', wait: 10 },
  { file: 'bands.png', path: '/sim/bands?E=4.2&electrons=1', theme: 'dark', wait: 3 },
  { file: 'mcmc.png', path: '/sim/mcmc?method=hmc&speed=40', theme: 'dark', wait: 8 },
  { file: 'currents.png', path: '/sim/currents?scene=helmholtz', theme: 'dark', wait: 3 },
  { file: 'drum.png', path: '/sim/drum?r0=0.6&speed=0.3', theme: 'dark', wait: 2 },
  { file: 'bell.png', path: '/sim/bell?rate=3000', theme: 'dark', wait: 4 },
  { file: 'projectile.png', path: '/sim/projectile?v0=45&angle=35', theme: 'dark', wait: 4 },
  { file: 'kmeans.png', path: '/sim/kmeans?rate=3', theme: 'dark', wait: 3 },
  { file: 'turing.png', path: '/sim/turing?speed=40', theme: 'dark', wait: 8 },
  { file: 'epidemic.png', path: '/sim/epidemic?rate=20', theme: 'dark', wait: 5 },
  { file: 'brachistochrone.png', path: '/sim/brachistochrone?slow=0.3', theme: 'dark', wait: 1.2 },
  { file: 'polarisation.png', path: '/sim/polarisation?setup=quarter&a1=45&a2=30', theme: 'dark', wait: 1 },
  { file: 'rainbow.png', path: '/sim/rainbow', theme: 'dark', wait: 1 },
  { file: 'mandelbrot.png', path: '/sim/mandelbrot?x=-0.7453&y=0.1127&z=8&iter=800', theme: 'dark', wait: 4 },
  { file: 'coriolis.png', path: '/sim/coriolis', theme: 'dark', wait: 0.55 },
  { file: 'vdw.png', path: '/sim/vdw?t=0.85&v=1.3&sweep=false', theme: 'dark', wait: 0.5 },
  { file: 'thin-films.png', path: '/sim/thin-films?drain=false', theme: 'dark', wait: 0.5 },
  { file: 'magnetic-pendulum.png', path: '/sim/magnetic-pendulum', theme: 'dark', wait: 4 },
  { file: 'kapitza.png', path: '/sim/kapitza', theme: 'dark', wait: 3 },
  { file: 'rlc.png', path: '/sim/rlc', theme: 'dark', wait: 2 },
  { file: 'chladni.png', path: '/sim/chladni?n=5&m=2', theme: 'dark', wait: 5 },
  { file: 'rutherford.png', path: '/sim/rutherford?E=3&rate=120', theme: 'dark', wait: 8 },
  { file: 'lagrange.png', path: '/sim/lagrange?speed=40', theme: 'dark', wait: 10 },
  { file: 'pendulum-wave.png', path: '/sim/pendulum-wave?cycle=30&speed=1', theme: 'dark', wait: 5 },
  { file: 'photoelectric.png', path: '/sim/photoelectric?nm=300&V=-0.8', theme: 'dark', wait: 4 },
  { file: 'pi-blocks.png', path: '/sim/pi-blocks?digits=2&speed=0.6', theme: 'dark', wait: 7 },
  { file: 'driven-pendulum.png', path: '/sim/driven-pendulum?gamma=1.5', theme: 'dark', wait: 6 },
  { file: 'tides.png', path: '/sim/tides?speed=24', theme: 'dark', wait: 8 },
  { file: 'decay.png', path: '/sim/decay?chain=true&T1=6&T2=2&speed=2', theme: 'dark', wait: 8 },
  { file: 'dla.png', path: '/sim/dla?target=12000', theme: 'dark', wait: 12 },
  { file: 'sky.png', path: '/sim/sky?elevation=4', theme: 'dark', wait: 2 },
  { file: 'rolling.png', path: '/sim/rolling?angle=40&mu=0.25', theme: 'light', wait: 1.3 },
  { file: 'entropy.png', path: '/sim/entropy?rate=400', theme: 'light', wait: 6 },
  { file: 'spectra.png', path: '/sim/spectra?top=7&rate=12', theme: 'light', wait: 6 },
  { file: 'compton.png', path: '/sim/compton?energy=662&rate=300', theme: 'light', wait: 6 },
  { file: 'fermions-bosons.png', path: '/sim/fermions-bosons?stats=bosons&N=30&T=2.5&speed=2000', theme: 'light', wait: 6 },
  { file: 'stern-gerlach.png', path: '/sim/stern-gerlach?magnets=3&a1=0&a2=90&a3=0&rate=60', theme: 'light', wait: 8 },
  { file: 'top.png', path: '/sim/top?tilt=35&spin=30&push=0', theme: 'light', wait: 7 },
  { file: 'transmission-line.png', path: '/sim/transmission-line?source=sine&load=resistor&RL=150&Z2=50&period=60', theme: 'light', wait: 6 },
  { file: 'resistor-grid.png', path: '/sim/resistor-grid?n=31&cut=0.25&seed=4&ax=6&ay=15&bx=24&by=15', theme: 'light', wait: 2 },
  { file: 'buffon.png', path: '/sim/buffon?length=0.8&rate=300', theme: 'light', wait: 6 },
  { file: 'heat-engine.png', path: '/sim/heat-engine?speed=0.01&rate=60', theme: 'dark', wait: 14 },
  { file: 'spinning.png', path: '/sim/spinning?shape=tbar&axis=intermediate&spin=5&tilt=0.5', theme: 'dark', wait: 6 },
  { file: 'optics.png', path: '/sim/optics?scene=convex&light=white&disp=4&R=50&t=16&beam=1&rays=21', theme: 'dark', wait: 1.5 },
  { file: 'blackbody.png', path: '/sim/blackbody?T=5772&sun=false&rj=true', theme: 'dark', wait: 4 },
  { file: 'diffraction.png', path: '/sim/diffraction?shape=grating&a=40&d=120&slits=8&light=white&range=20', theme: 'dark', wait: 1.5 },
  { file: 'synchronisation.png', path: '/sim/synchronisation?k=2', theme: 'dark', wait: 8 },
  { file: 'percolation.png', path: '/sim/percolation?p=0.59&L=256&seed=4', theme: 'dark', wait: 4 },
  { file: 'relativity.png', path: '/sim/relativity?scene=twins&v=0.6&frame=0.3&speed=0.5', theme: 'dark', wait: 3 },
  { file: 'hydrogen.png', path: '/sim/hydrogen?n=3&l=2&m=1&spin=false', theme: 'dark', wait: 1 },
  { file: 'doppler.png', path: '/sim/doppler?mach=1.6&ox=4&oy=3&speed=4', theme: 'dark', wait: 2.4 },
  { file: 'magnetic-fields.png', path: '/sim/magnetic-fields?B=1&gradB=0.06&v0=1.5&species=both&speed=8', theme: 'dark', wait: 6 },
  { file: 'electric-fields.png', path: '/sim/electric-fields?preset=unequal&lines=16', theme: 'dark', wait: 2 },
  { file: 'logistic-map.png', path: '/sim/logistic-map?r=3.835&lo=2.9&hi=4', theme: 'dark', wait: 3 },
  { file: 'resonance.png', path: '/sim/resonance?beta=0.2', theme: 'dark', wait: 3, before: async (page) => { await page.getByRole('button', { name: /^Sweep/ }).click() } },
  { file: 'quantum-tunnelling.png', path: '/sim/quantum-tunnelling?potential=double&k0=1.1&sigma=10&speed=6', theme: 'dark', wait: 3.2 },
]

const clips: Clip[] = [
  { file: 'wave.gif', path: '/sim/wave?scene=two-sources&speed=4', theme: 'dark', warmup: 4, frames: 32, intervalMs: 70, width: 320 },
  { file: 'double-pendulum.gif', path: '/sim/double-pendulum', theme: 'dark', warmup: 1, frames: 60, intervalMs: 60, width: 420 },
  { file: 'ising.gif', path: '/sim/ising?T=2.2&start=random&size=128', theme: 'dark', warmup: 0.5, frames: 50, intervalMs: 90, width: 360 },
  { file: 'fourier.gif', path: '/sim/fourier?terms=30&speed=0.4', theme: 'light', warmup: 0.5, frames: 60, intervalMs: 50, width: 420 },
  { file: 'lorenz.gif', path: '/sim/lorenz?cloud=3000', theme: 'dark', warmup: 4, frames: 60, intervalMs: 70, width: 420 },
  { file: 'orbits.gif', path: '/sim/orbits?scenario=figure8&speed=2', theme: 'dark', warmup: 1.5, frames: 60, intervalMs: 60, width: 420 },
  { file: 'coupled-oscillators.gif', path: '/sim/coupled-oscillators?start=pluck&k=8&alpha=0.5&amp=1.5&logSpeed=1', theme: 'dark', warmup: 0.5, frames: 60, intervalMs: 60, width: 420 },
  { file: 'random-walks.gif', path: '/sim/random-walks?n=3000&drift=0.15', theme: 'dark', warmup: 0.3, frames: 60, intervalMs: 60, width: 420 },
  { file: 'quantum-states.gif', path: '/sim/quantum-states?x0=2.5', theme: 'dark', warmup: 0.2, frames: 60, intervalMs: 60, width: 420 },
  { file: 'fluid-flow.gif', path: '/sim/fluid-flow?re=150', theme: 'dark', warmup: 12, frames: 50, intervalMs: 80, width: 480 },
  { file: 'synchronisation.gif', path: '/sim/synchronisation?k=1.6&n=300', theme: 'dark', warmup: 0.5, frames: 60, intervalMs: 80, width: 480 },
  { file: 'induction.gif', path: '/sim/induction?scene=tube&material=copper&slow=1&height=0.1', theme: 'dark', warmup: 1, frames: 40, intervalMs: 100, width: 440 },
  { file: 'em-waves.gif', path: '/sim/em-waves?scene=lens&wavelength=10&speed=6', theme: 'dark', warmup: 4, frames: 40, intervalMs: 100, width: 440 },
  { file: 'spin.gif', path: '/sim/spin?mode=echo&rabi=20&spread=0.5&tau=1.5&T2=8&speed=1', theme: 'dark', warmup: 0.2, frames: 45, intervalMs: 100, width: 440 },
  { file: 'neural-network.gif', path: '/sim/neural-network?speed=3', theme: 'dark', warmup: 0.3, frames: 45, intervalMs: 120, width: 440 },
  { file: 'black-hole.gif', path: '/sim/black-hole?rate=200', theme: 'dark', warmup: 0.5, frames: 50, intervalMs: 100, width: 440 },
  { file: 'sandpile.gif', path: '/sim/sandpile?mode=drive&rate=300&size=96', theme: 'dark', warmup: 6, frames: 40, intervalMs: 100, width: 400 },
  { file: 'traffic.gif', path: '/sim/traffic?speed=12', theme: 'dark', warmup: 6, frames: 40, intervalMs: 100, width: 440 },
  { file: 'bands.gif', path: '/sim/bands?E=4.2&electrons=1', theme: 'dark', warmup: 1, frames: 40, intervalMs: 100, width: 440 },
  { file: 'mcmc.gif', path: '/sim/mcmc?method=hmc&speed=8', theme: 'dark', warmup: 3, frames: 50, intervalMs: 100, width: 440 },
  { file: 'currents.gif', path: '/sim/currents?scene=helmholtz', theme: 'dark', warmup: 1, frames: 40, intervalMs: 100, width: 440 },
  { file: 'drum.gif', path: '/sim/drum?r0=0.6&speed=0.3&damping=0.3', theme: 'dark', warmup: 0.5, frames: 50, intervalMs: 100, width: 440 },
  { file: 'bell.gif', path: '/sim/bell?rate=4', theme: 'dark', warmup: 2, frames: 50, intervalMs: 100, width: 440 },
  { file: 'projectile.gif', path: '/sim/projectile?v0=45&angle=35', theme: 'dark', warmup: 0.5, frames: 60, intervalMs: 100, width: 440 },
  { file: 'kmeans.gif', path: '/sim/kmeans?rate=3', theme: 'dark', warmup: 0.3, frames: 60, intervalMs: 100, width: 440 },
  { file: 'turing.gif', path: '/sim/turing?speed=30&size=128', theme: 'dark', warmup: 0.3, frames: 40, intervalMs: 150, width: 320 },
  { file: 'epidemic.gif', path: '/sim/epidemic?rate=15&size=120', theme: 'dark', warmup: 0.3, frames: 60, intervalMs: 100, width: 440 },
  { file: 'brachistochrone.gif', path: '/sim/brachistochrone?slow=0.4', theme: 'dark', warmup: 0.1, frames: 50, intervalMs: 80, width: 440 },
  { file: 'polarisation.gif', path: '/sim/polarisation?setup=quarter&a1=45&a2=30', theme: 'dark', warmup: 0.1, frames: 40, intervalMs: 80, width: 440 },
  { file: 'rainbow.gif', path: '/sim/rainbow?bow=primary', theme: 'dark', warmup: 0.1, frames: 30, intervalMs: 80, width: 440 },
  { file: 'mandelbrot.gif', path: '/sim/mandelbrot', theme: 'dark', warmup: 3, frames: 20, intervalMs: 120, width: 440 },
  { file: 'coriolis.gif', path: '/sim/coriolis', theme: 'dark', warmup: 0, frames: 30, intervalMs: 70, width: 440 },
  { file: 'vdw.gif', path: '/sim/vdw?t=0.9', theme: 'light', warmup: 0, frames: 36, intervalMs: 90, width: 520 },
  { file: 'thin-films.gif', path: '/sim/thin-films', theme: 'dark', warmup: 0, frames: 30, intervalMs: 90, width: 480 },
  { file: 'magnetic-pendulum.gif', path: '/sim/magnetic-pendulum', theme: 'dark', warmup: 4, frames: 24, intervalMs: 110, width: 320 },
  { file: 'kapitza.gif', path: '/sim/kapitza?slow=0.04&start=160', theme: 'dark', warmup: 0, frames: 30, intervalMs: 80, width: 440 },
  { file: 'rlc.gif', path: '/sim/rlc?R=2&freq=450', theme: 'dark', warmup: 0, frames: 30, intervalMs: 90, width: 480 },
  { file: 'chladni.gif', path: '/sim/chladni', theme: 'dark', warmup: 0, frames: 30, intervalMs: 120, width: 360 },
  { file: 'rutherford.gif', path: '/sim/rutherford?E=3', theme: 'dark', warmup: 2, frames: 30, intervalMs: 120, width: 360 },
  { file: 'lagrange.gif', path: '/sim/lagrange?start=horseshoe&speed=40', theme: 'dark', warmup: 2, frames: 30, intervalMs: 150, width: 360 },
  { file: 'pendulum-wave.gif', path: '/sim/pendulum-wave?speed=4', theme: 'dark', warmup: 1, frames: 36, intervalMs: 110, width: 360 },
  { file: 'photoelectric.gif', path: '/sim/photoelectric?nm=300', theme: 'dark', warmup: 1, frames: 30, intervalMs: 110, width: 360 },
  { file: 'pi-blocks.gif', path: '/sim/pi-blocks?digits=2&speed=0.6', theme: 'dark', warmup: 1, frames: 36, intervalMs: 120, width: 360 },
  { file: 'driven-pendulum.gif', path: '/sim/driven-pendulum?gamma=1.07', theme: 'dark', warmup: 4, frames: 30, intervalMs: 110, width: 360 },
  { file: 'tides.gif', path: '/sim/tides?speed=3', theme: 'dark', warmup: 1, frames: 30, intervalMs: 120, width: 360 },
  { file: 'decay.gif', path: '/sim/decay?T1=3&N=1500', theme: 'dark', warmup: 0, frames: 30, intervalMs: 150, width: 360 },
  { file: 'dla.gif', path: '/sim/dla?target=6000', theme: 'dark', warmup: 0, frames: 30, intervalMs: 150, width: 360 },
  { file: 'sky.gif', path: '/sim/sky?elevation=12', theme: 'dark', warmup: 0, frames: 30, intervalMs: 300, width: 360 },
  { file: 'rolling.gif', path: '/sim/rolling?angle=20', theme: 'dark', warmup: 0.2, frames: 40, intervalMs: 60, width: 440 },
  { file: 'entropy.gif', path: '/sim/entropy?NA=120&NB=80&q=200&rate=60', theme: 'dark', warmup: 0.3, frames: 50, intervalMs: 100, width: 440 },
  { file: 'spectra.gif', path: '/sim/spectra?top=6&rate=2', theme: 'dark', warmup: 2, frames: 50, intervalMs: 100, width: 440 },
  { file: 'compton.gif', path: '/sim/compton?energy=662&rate=40', theme: 'dark', warmup: 2, frames: 50, intervalMs: 100, width: 440 },
  { file: 'fermions-bosons.gif', path: '/sim/fermions-bosons?stats=fermions&N=14&T=2&speed=40', theme: 'dark', warmup: 1, frames: 50, intervalMs: 100, width: 440 },
  { file: 'stern-gerlach.gif', path: '/sim/stern-gerlach?magnets=3&a1=0&a2=90&a3=0&rate=20', theme: 'dark', warmup: 3, frames: 50, intervalMs: 100, width: 440 },
  { file: 'top.gif', path: '/sim/top?tilt=35&spin=30&push=-1.5', theme: 'dark', warmup: 1, frames: 50, intervalMs: 100, width: 440 },
  { file: 'transmission-line.gif', path: '/sim/transmission-line?source=pulse&load=open&Z2=100', theme: 'dark', warmup: 0.5, frames: 50, intervalMs: 100, width: 440 },
  { file: 'resistor-grid.gif', path: '/sim/resistor-grid?n=21&ax=6&ay=10&bx=14&by=10', theme: 'dark', warmup: 0.5, frames: 40, intervalMs: 100, width: 440 },
  { file: 'buffon.gif', path: '/sim/buffon?length=0.8&rate=15', theme: 'dark', warmup: 0.5, frames: 50, intervalMs: 100, width: 440 },
  { file: 'heat-engine.gif', path: '/sim/heat-engine?speed=0.03&rate=40&n=500', theme: 'dark', warmup: 2, frames: 50, intervalMs: 100, width: 440 },
  { file: 'spinning.gif', path: '/sim/spinning?shape=tbar&axis=intermediate&spin=5&tilt=1&speed=1.5', theme: 'dark', warmup: 1, frames: 50, intervalMs: 100, width: 440 },
  { file: 'optics.gif', path: '/sim/optics?scene=prism&light=white&disp=3&n=1.6&rays=9', theme: 'dark', warmup: 1, frames: 30, intervalMs: 90, width: 440 },
  { file: 'blackbody.gif', path: '/sim/blackbody?T=3500', theme: 'dark', warmup: 1, frames: 36, intervalMs: 90, width: 440 },
  { file: 'diffraction.gif', path: '/sim/diffraction?shape=double&a=60&d=240&sweep=1&lambda=420', theme: 'dark', warmup: 1, frames: 40, intervalMs: 100, width: 420 },
  { file: 'percolation.gif', path: '/sim/percolation?p=0.6&L=96&seed=3', theme: 'dark', warmup: 2, frames: 30, intervalMs: 120, width: 480 },
  { file: 'relativity.gif', path: '/sim/relativity?scene=twins&v=0.6&frame=0', theme: 'dark', warmup: 1, frames: 50, intervalMs: 80, width: 420 },
  { file: 'hydrogen.gif', path: '/sim/hydrogen?n=4&l=2&m=-2&points=4000', theme: 'dark', warmup: 1, frames: 45, intervalMs: 70, width: 420 },
  { file: 'doppler.gif', path: '/sim/doppler?mach=0.6&ox=3&oy=2&speed=4', theme: 'dark', warmup: 3, frames: 60, intervalMs: 70, width: 420 },
  { file: 'magnetic-fields.gif', path: '/sim/magnetic-fields?B=1&E=0.35&species=both&speed=4', theme: 'dark', warmup: 2, frames: 60, intervalMs: 70, width: 420 },
  { file: 'electric-fields.gif', path: '/sim/electric-fields?preset=dipole&potential=0', theme: 'dark', warmup: 0.5, frames: 40, intervalMs: 80, width: 420 },
  { file: 'logistic-map.gif', path: '/sim/logistic-map?r=3.5&speed=6', theme: 'dark', warmup: 0.5, frames: 60, intervalMs: 80, width: 420 },
  { file: 'resonance.gif', path: '/sim/resonance?omega=0.95&gamma=0.08', theme: 'dark', warmup: 0.5, frames: 60, intervalMs: 60, width: 420 },
  { file: 'quantum-tunnelling.gif', path: '/sim/quantum-tunnelling?speed=5', theme: 'dark', warmup: 0.3, frames: 60, intervalMs: 60, width: 420 },
]

async function waitForServer(url: string, timeoutMs = 30_000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`server at ${url} did not start`)
}

/** Box-filter downscale of an RGBA image by an integer factor. */
function downscale(png: PNG, factor: number): { data: Uint8Array; width: number; height: number } {
  const width = Math.floor(png.width / factor)
  const height = Math.floor(png.height / factor)
  const data = new Uint8Array(width * height * 4)
  const n = factor * factor
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 4; c++) {
        let s = 0
        for (let dy = 0; dy < factor; dy++) {
          for (let dx = 0; dx < factor; dx++) s += png.data[((y * factor + dy) * png.width + x * factor + dx) * 4 + c]!
        }
        data[(y * width + x) * 4 + c] = Math.round(s / n)
      }
    }
  }
  return { data, width, height }
}

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  await page.addInitScript((t) => localStorage.setItem('pp-theme', t), theme)
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
}

async function captureStill(page: Page, s: Still) {
  await open(page, s.path, s.theme)
  await s.before?.(page)
  await page.waitForTimeout(s.wait * 1000)
  const target: Page | Locator = s.page ? page : page.locator('.sim .body')
  await target.screenshot({ path: `${OUT}/${s.file}` })
  console.log(`  ${s.file}`)
}

async function captureClip(page: Page, c: Clip) {
  await open(page, c.path, c.theme)
  await page.waitForTimeout(c.warmup * 1000)
  const canvas = page.locator('canvas.main')
  const encoder = gifenc.GIFEncoder()
  for (let i = 0; i < c.frames; i++) {
    const t0 = Date.now()
    const png = PNG.sync.read(await canvas.screenshot())
    const factor = Math.max(1, Math.round(png.width / c.width))
    const frame = downscale(png, factor)
    const palette = gifenc.quantize(frame.data, 256)
    const index = gifenc.applyPalette(frame.data, palette)
    encoder.writeFrame(index, frame.width, frame.height, { palette, delay: c.intervalMs })
    const spent = Date.now() - t0
    if (spent < c.intervalMs) await page.waitForTimeout(c.intervalMs - spent)
  }
  encoder.finish()
  writeFileSync(`${OUT}/${c.file}`, encoder.bytes())
  console.log(`  ${c.file}`)
}

const filters = process.argv.slice(2)
const wanted = (file: string) => !filters.length || filters.some((f) => file.includes(f))

async function main() {
  mkdirSync(OUT, { recursive: true })
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], {
    stdio: 'ignore',
  })
  try {
    await waitForServer(BASE)
    // CHROME_PATH lets the script use an already-installed Chromium instead of Playwright's download.
    const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
    const context = await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1 })
    console.log('stills:')
    for (const s of stills.filter((x) => wanted(x.file))) {
      const page = await context.newPage()
      await captureStill(page, s)
      await page.close()
    }
    console.log('clips:')
    for (const c of clips.filter((x) => wanted(x.file))) {
      const page = await context.newPage()
      await captureClip(page, c)
      await page.close()
    }
    await browser.close()
  } finally {
    server.kill()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
