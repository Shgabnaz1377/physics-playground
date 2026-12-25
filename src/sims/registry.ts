import type { Component } from 'vue'
import type { CanvasColors } from '@/composables/useTheme'
import { simMeta, type SimMeta } from './meta'

/** A tiny, cheap version of a simulation that animates in a gallery card. */
export interface Thumb {
  step(dt: number): void
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, colors: CanvasColors): void
}

export type ThumbFactory = (width: number, height: number) => Thumb

export interface SimEntry extends SimMeta {
  load: () => Promise<{ default: Component }>
  thumb: () => Promise<{ createThumb: ThumbFactory }>
}

const loaders: Record<string, Pick<SimEntry, 'load' | 'thumb'>> = {
  'wave': {
    load: () => import('./wave/WaveSim.vue'),
    thumb: () => import('./wave/thumb'),
  },
  'double-pendulum': {
    load: () => import('./pendulum/PendulumSim.vue'),
    thumb: () => import('./pendulum/thumb'),
  },
  'ising': {
    load: () => import('./ising/IsingSim.vue'),
    thumb: () => import('./ising/thumb'),
  },
  'heat': {
    load: () => import('./heat/HeatSim.vue'),
    thumb: () => import('./heat/thumb'),
  },
  'lennard-jones': {
    load: () => import('./gas/GasSim.vue'),
    thumb: () => import('./gas/thumb'),
  },
  'optimizers': {
    load: () => import('./optimizer/OptimizerSim.vue'),
    thumb: () => import('./optimizer/thumb'),
  },
  'fourier': {
    load: () => import('./fourier/FourierSim.vue'),
    thumb: () => import('./fourier/thumb'),
  },
  'quantum-tunnelling': {
    load: () => import('./quantum/QuantumSim.vue'),
    thumb: () => import('./quantum/thumb'),
  },
  'orbits': {
    load: () => import('./orbits/OrbitsSim.vue'),
    thumb: () => import('./orbits/thumb'),
  },
  'lorenz': {
    load: () => import('./lorenz/LorenzSim.vue'),
    thumb: () => import('./lorenz/thumb'),
  },
  'coupled-oscillators': {
    load: () => import('./chain/ChainSim.vue'),
    thumb: () => import('./chain/thumb'),
  },
  'random-walks': {
    load: () => import('./walk/WalkSim.vue'),
    thumb: () => import('./walk/thumb'),
  },
  'quantum-states': {
    load: () => import('./eigen/EigenSim.vue'),
    thumb: () => import('./eigen/thumb'),
  },
  'resonance': {
    load: () => import('./resonance/ResonanceSim.vue'),
    thumb: () => import('./resonance/thumb'),
  },
  'logistic-map': {
    load: () => import('./logistic/LogisticSim.vue'),
    thumb: () => import('./logistic/thumb'),
  },
  'electric-fields': {
    load: () => import('./electro/ElectroSim.vue'),
    thumb: () => import('./electro/thumb'),
  },
  'magnetic-fields': {
    load: () => import('./lorentz/LorentzSim.vue'),
    thumb: () => import('./lorentz/thumb'),
  },
  'doppler': {
    load: () => import('./doppler/DopplerSim.vue'),
    thumb: () => import('./doppler/thumb'),
  },
  'hydrogen': {
    load: () => import('./hydrogen/HydrogenSim.vue'),
    thumb: () => import('./hydrogen/thumb'),
  },
  'fluid-flow': {
    load: () => import('./flow/FlowSim.vue'),
    thumb: () => import('./flow/thumb'),
  },
  'relativity': {
    load: () => import('./relativity/RelativitySim.vue'),
    thumb: () => import('./relativity/thumb'),
  },
  'synchronisation': {
    load: () => import('./sync/SyncSim.vue'),
    thumb: () => import('./sync/thumb'),
  },
  'percolation': {
    load: () => import('./percolation/PercolationSim.vue'),
    thumb: () => import('./percolation/thumb'),
  },
  'diffraction': {
    load: () => import('./diffraction/DiffractionSim.vue'),
    thumb: () => import('./diffraction/thumb'),
  },
  'blackbody': {
    load: () => import('./blackbody/BlackbodySim.vue'),
    thumb: () => import('./blackbody/thumb'),
  },
  'optics': {
    load: () => import('./optics/OpticsSim.vue'),
    thumb: () => import('./optics/thumb'),
  },
  'spinning': {
    load: () => import('./spinning/SpinningSim.vue'),
    thumb: () => import('./spinning/thumb'),
  },
  'heat-engine': {
    load: () => import('./engine/EngineSim.vue'),
    thumb: () => import('./engine/thumb'),
  },
  'induction': {
    load: () => import('./induction/InductionSim.vue'),
    thumb: () => import('./induction/thumb'),
  },
  'em-waves': {
    load: () => import('./em-waves/EmWavesSim.vue'),
    thumb: () => import('./em-waves/thumb'),
  },
  'spin': {
    load: () => import('./spin/SpinSim.vue'),
    thumb: () => import('./spin/thumb'),
  },
  'neural-network': {
    load: () => import('./neural/NeuralSim.vue'),
    thumb: () => import('./neural/thumb'),
  },
  'black-hole': {
    load: () => import('./blackhole/BlackHoleSim.vue'),
    thumb: () => import('./blackhole/thumb'),
  },
  'sandpile': {
    load: () => import('./sandpile/SandpileSim.vue'),
    thumb: () => import('./sandpile/thumb'),
  },
  'traffic': {
    load: () => import('./traffic/TrafficSim.vue'),
    thumb: () => import('./traffic/thumb'),
  },
  'bands': {
    load: () => import('./bands/BandsSim.vue'),
    thumb: () => import('./bands/thumb'),
  },
  'mcmc': {
    load: () => import('./mcmc/McmcSim.vue'),
    thumb: () => import('./mcmc/thumb'),
  },
  'currents': {
    load: () => import('./currents/CurrentsSim.vue'),
    thumb: () => import('./currents/thumb'),
  },
  'drum': {
    load: () => import('./drum/DrumSim.vue'),
    thumb: () => import('./drum/thumb'),
  },
  'bell': {
    load: () => import('./bell/BellSim.vue'),
    thumb: () => import('./bell/thumb'),
  },
  'projectile': {
    load: () => import('./projectile/ProjectileSim.vue'),
    thumb: () => import('./projectile/thumb'),
  },
  'kmeans': {
    load: () => import('./kmeans/KmeansSim.vue'),
    thumb: () => import('./kmeans/thumb'),
  },
  'turing': {
    load: () => import('./turing/TuringSim.vue'),
    thumb: () => import('./turing/thumb'),
  },
  'epidemic': {
    load: () => import('./epidemic/EpidemicSim.vue'),
    thumb: () => import('./epidemic/thumb'),
  },
  'brachistochrone': {
    load: () => import('./brachistochrone/BrachistochroneSim.vue'),
    thumb: () => import('./brachistochrone/thumb'),
  },
  'polarisation': {
    load: () => import('./polarisation/PolarisationSim.vue'),
    thumb: () => import('./polarisation/thumb'),
  },
  'rainbow': {
    load: () => import('./rainbow/RainbowSim.vue'),
    thumb: () => import('./rainbow/thumb'),
  },
  'mandelbrot': {
    load: () => import('./mandelbrot/MandelbrotSim.vue'),
    thumb: () => import('./mandelbrot/thumb'),
  },
  'coriolis': {
    load: () => import('./coriolis/CoriolisSim.vue'),
    thumb: () => import('./coriolis/thumb'),
  },
  'vdw': {
    load: () => import('./vdw/VdwSim.vue'),
    thumb: () => import('./vdw/thumb'),
  },
  'thin-films': {
    load: () => import('./thinfilm/ThinFilmSim.vue'),
    thumb: () => import('./thinfilm/thumb'),
  },
  'magnetic-pendulum': {
    load: () => import('./magpend/MagPendSim.vue'),
    thumb: () => import('./magpend/thumb'),
  },
  'kapitza': {
    load: () => import('./kapitza/KapitzaSim.vue'),
    thumb: () => import('./kapitza/thumb'),
  },
  'rlc': {
    load: () => import('./rlc/RlcSim.vue'),
    thumb: () => import('./rlc/thumb'),
  },
  'chladni': {
    load: () => import('./chladni/ChladniSim.vue'),
    thumb: () => import('./chladni/thumb'),
  },
  'rutherford': {
    load: () => import('./rutherford/RutherfordSim.vue'),
    thumb: () => import('./rutherford/thumb'),
  },
  'lagrange': {
    load: () => import('./lagrange/LagrangeSim.vue'),
    thumb: () => import('./lagrange/thumb'),
  },
  'pendulum-wave': {
    load: () => import('./pendulumwave/PendulumWaveSim.vue'),
    thumb: () => import('./pendulumwave/thumb'),
  },
  'photoelectric': {
    load: () => import('./photoelectric/PhotoelectricSim.vue'),
    thumb: () => import('./photoelectric/thumb'),
  },
  'pi-blocks': {
    load: () => import('./piblocks/PiBlocksSim.vue'),
    thumb: () => import('./piblocks/thumb'),
  },
  'driven-pendulum': {
    load: () => import('./drivenpendulum/DrivenPendulumSim.vue'),
    thumb: () => import('./drivenpendulum/thumb'),
  },
  'tides': {
    load: () => import('./tides/TidesSim.vue'),
    thumb: () => import('./tides/thumb'),
  },
  'decay': {
    load: () => import('./decay/DecaySim.vue'),
    thumb: () => import('./decay/thumb'),
  },
  'dla': {
    load: () => import('./dla/DlaSim.vue'),
    thumb: () => import('./dla/thumb'),
  },
  'sky': {
    load: () => import('./sky/SkySim.vue'),
    thumb: () => import('./sky/thumb'),
  },
  'rolling': {
    load: () => import('./rolling/RollingSim.vue'),
    thumb: () => import('./rolling/thumb'),
  },
  'entropy': {
    load: () => import('./einstein/EinsteinSim.vue'),
    thumb: () => import('./einstein/thumb'),
  },
  'spectra': {
    load: () => import('./spectra/SpectraSim.vue'),
    thumb: () => import('./spectra/thumb'),
  },
  'compton': {
    load: () => import('./compton/ComptonSim.vue'),
    thumb: () => import('./compton/thumb'),
  },
  'fermions-bosons': {
    load: () => import('./quantumstats/QuantumStatsSim.vue'),
    thumb: () => import('./quantumstats/thumb'),
  },
  'stern-gerlach': {
    load: () => import('./sterngerlach/SternGerlachSim.vue'),
    thumb: () => import('./sterngerlach/thumb'),
  },
  'top': {
    load: () => import('./top/TopSim.vue'),
    thumb: () => import('./top/thumb'),
  },
  'transmission-line': {
    load: () => import('./tline/TLineSim.vue'),
    thumb: () => import('./tline/thumb'),
  },
  'resistor-grid': {
    load: () => import('./resistors/ResistorSim.vue'),
    thumb: () => import('./resistors/thumb'),
  },
  'buffon': {
    load: () => import('./buffon/BuffonSim.vue'),
    thumb: () => import('./buffon/thumb'),
  },
}

/** Every simulation in the gallery, in display order. */
export const sims: SimEntry[] = simMeta.map((m) => {
  const l = loaders[m.slug]
  if (!l) throw new Error(`No component registered for simulation "${m.slug}"`)
  return { ...m, ...l }
})

export function findSim(slug: string): SimEntry | undefined {
  return sims.find((s) => s.slug === slug)
}
