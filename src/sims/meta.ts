/**
 * Plain data about each simulation, with no imports, so build tooling (the per-page HTML
 * and sitemap generator in vite.config.ts) can read it without loading Vue components.
 */
export const AREAS = ['Mechanics & chaos', 'Waves & diffusion', 'Electricity & magnetism', 'Statistical physics', 'Quantum', 'Maths & ML'] as const
export type Area = (typeof AREAS)[number]

export interface SimMeta {
  slug: string
  title: string
  tagline: string
  topics: string[]
  /** Broad subject, used to filter the gallery. */
  area: Area
}

/** Every simulation in the gallery, in display order. */
export const simMeta: SimMeta[] = [
  {
    slug: 'wave',
    title: 'Wave interference',
    tagline: 'The 2D wave equation through single and double slits, with a far-field comparison.',
    topics: ['PDE', 'leapfrog', 'CFL'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'double-pendulum',
    title: 'Double pendulum',
    tagline: 'RK4 integration, energy-drift readout and two nearby trajectories diverging.',
    topics: ['ODE', 'RK4', 'chaos'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'ising',
    title: '2D Ising model',
    tagline: 'Metropolis Monte Carlo in a Web Worker, with a temperature scan against Onsager.',
    topics: ['Monte Carlo', 'phase transition', 'Web Worker'],
    area: 'Statistical physics',
  },
  {
    slug: 'heat',
    title: 'Heat diffusion',
    tagline: 'Draw walls, radiators and windows; total heat is conserved when the box is closed.',
    topics: ['PDE', 'FTCS', 'conservation'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'lennard-jones',
    title: 'Lennard-Jones gas',
    tagline: 'Molecular dynamics with velocity Verlet; speeds relax to Maxwell–Boltzmann.',
    topics: ['molecular dynamics', 'Verlet', 'statistical mechanics'],
    area: 'Statistical physics',
  },
  {
    slug: 'optimizers',
    title: 'Optimizer race',
    tagline: 'SGD, momentum, RMSProp and Adam on Rosenbrock, saddles and multimodal surfaces.',
    topics: ['optimisation', 'Adam', 'machine learning'],
    area: 'Maths & ML',
  },
  {
    slug: 'fourier',
    title: 'Fourier epicycles',
    tagline: 'Draw any closed curve and rebuild it from rotating circles; watch the error fall.',
    topics: ['Fourier series', 'DFT', 'Parseval'],
    area: 'Maths & ML',
  },
  {
    slug: 'quantum-tunnelling',
    title: 'Quantum tunnelling',
    tagline: 'A wave packet tunnels through barriers; the transmitted fraction matches the exact T(E).',
    topics: ['quantum mechanics', 'Crank–Nicolson', 'resonance'],
    area: 'Quantum',
  },
  {
    slug: 'orbits',
    title: 'Gravity and orbits',
    tagline: 'Kepler orbits, a three-body figure-eight and Trojans; symplectic vs non-symplectic integrators.',
    topics: ['N-body', 'symplectic', 'celestial mechanics'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'lorenz',
    title: 'Lorenz attractor',
    tagline: 'A million-times-smaller cloud of points smeared over the butterfly; Lyapunov exponent λ ≈ 0.906.',
    topics: ['chaos', 'strange attractor', 'Lyapunov exponent'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'coupled-oscillators',
    title: 'Coupled oscillators and FPUT',
    tagline: 'Normal modes of a chain of springs, dispersion, and the Fermi–Pasta–Ulam–Tsingou recurrence.',
    topics: ['normal modes', 'nonlinear dynamics', 'FPUT'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'random-walks',
    title: 'Random walks and diffusion',
    tagline: "Thousands of walkers obey Einstein's ⟨r²⟩ = 4Dt and the central limit theorem, until Lévy flights break it.",
    topics: ['Brownian motion', 'central limit theorem', 'Lévy flights'],
    area: 'Statistical physics',
  },
  {
    slug: 'quantum-states',
    title: 'Quantum states and revivals',
    tagline: 'Coherent and squeezed states in a harmonic well; a packet in a box that falls apart and reassembles at t = 4π.',
    topics: ['eigenstates', 'coherent state', 'quantum revival'],
    area: 'Quantum',
  },
  {
    slug: 'resonance',
    title: 'Driven oscillator and resonance',
    tagline: 'Sweep the drive through ω₀: amplitude, phase lag and Q, then a stiffening spring that jumps and shows hysteresis.',
    topics: ['resonance', 'damping', 'Duffing oscillator'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'logistic-map',
    title: 'Logistic map: the road to chaos',
    tagline: 'One line of arithmetic, repeated: period doubling, the Feigenbaum constant, a Lyapunov exponent and windows of order inside chaos.',
    topics: ['chaos', 'bifurcations', 'Feigenbaum constant'],
    area: 'Maths & ML',
  },
  {
    slug: 'electric-fields',
    title: 'Electric fields and equipotentials',
    tagline: 'Drag point charges and watch field lines and equipotentials redraw; release test charges and follow the force.',
    topics: ['electrostatics', 'field lines', "Gauss's law"],
    area: 'Electricity & magnetism',
  },
  {
    slug: 'magnetic-fields',
    title: 'Charged particles in magnetic fields',
    tagline: 'Circles at the cyclotron frequency, then E × B and grad-B drifts. Launch ions and electrons and watch them separate.',
    topics: ['Lorentz force', 'cyclotron motion', 'plasma drifts'],
    area: 'Electricity & magnetism',
  },
  {
    slug: 'doppler',
    title: 'Doppler effect and sonic booms',
    tagline: 'A moving source squeezes its wavefronts: hear the pitch fall as it passes, then go supersonic and watch the Mach cone sweep over the microphone.',
    topics: ['Doppler effect', 'Mach cone', 'sound'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'hydrogen',
    title: 'Hydrogen atom orbitals',
    tagline: 'The s, p, d and f orbitals as clouds sampled from |ψ|², with their nodes, signs and radial probability. Turn them in 3D.',
    topics: ['atomic orbitals', 'spherical harmonics', 'quantum numbers'],
    area: 'Quantum',
  },
  {
    slug: 'fluid-flow',
    title: 'Fluid flow and vortex streets',
    tagline: 'A lattice Boltzmann wind tunnel: flow past a cylinder sheds a Kármán vortex street. Measure the Strouhal number and draw your own walls.',
    topics: ['fluid dynamics', 'lattice Boltzmann', 'Reynolds number'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'relativity',
    title: 'Special relativity: spacetime diagrams',
    tagline: 'Boost the observer and watch spacetime shear: the twin paradox, lightning on a train and a pole in a barn, with invariant intervals.',
    topics: ['special relativity', 'Lorentz transformation', 'twin paradox'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'synchronisation',
    title: 'Synchronisation: the Kuramoto model',
    tagline: 'Oscillators with different natural frequencies, coupled to the crowd: past a critical coupling a synchronised cluster forms, as the theory predicts.',
    topics: ['synchronisation', 'phase transitions', 'coupled oscillators'],
    area: 'Statistical physics',
  },
  {
    slug: 'percolation',
    title: 'Percolation',
    tagline: 'Fill a lattice at random and watch a spanning cluster appear at the threshold. Measure p_c on square and triangular lattices.',
    topics: ['percolation', 'critical phenomena', 'fractals'],
    area: 'Statistical physics',
  },
  {
    slug: 'diffraction',
    title: 'Diffraction and interference',
    tagline: 'Slits, gratings and round holes in laser or white light: the far-field pattern is the aperture’s Fourier transform, computed with one 2D FFT.',
    topics: ['diffraction', 'interference', 'Fourier optics'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'blackbody',
    title: 'Black-body radiation',
    tagline: 'Heat a cavity from 300 K to 30 000 K: Planck’s law, Wien’s peak, σT⁴, the ultraviolet catastrophe, and photons drawn one by one.',
    topics: ['Planck', 'thermal radiation', 'photons'],
    area: 'Quantum',
  },
  {
    slug: 'optics',
    title: 'Lenses and refraction',
    tagline: 'Exact ray tracing with Snell’s law: lenses and their focal lengths, spherical and chromatic aberration, a prism’s minimum deviation and light trapped under water.',
    topics: ['optics', 'refraction', 'lenses'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'spinning',
    title: 'Spinning objects: the tennis racket theorem',
    tagline: 'Spin a T-handle, a book or a racket in free space: steady about two axes, flipping over and over about the third. Euler’s equations and the angular-momentum sphere.',
    topics: ['rigid bodies', 'Euler equations', 'stability'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'heat-engine',
    title: 'Heat engine: the Carnot cycle',
    tagline: 'A gas of particles, a piston and two heat baths. Measure work, heat and efficiency, and see why nothing beats 1 − Tc/Th.',
    topics: ['thermodynamics', 'Carnot cycle', 'ideal gas'],
    area: 'Statistical physics',
  },
  {
    slug: 'induction',
    title: 'Electromagnetic induction: a falling magnet',
    tagline: 'Drop a magnet through a coil or down a copper tube: Faraday’s voltage pulses, Lenz’s braking, eddy currents and the energy they turn into heat.',
    topics: ['induction', 'Lenz’s law', 'eddy currents'],
    area: 'Electricity & magnetism',
  },
  {
    slug: 'em-waves',
    title: "Light and radio waves: Maxwell's equations",
    tagline: 'Maxwell’s equations on a grid: steer a beam with a phased array, find a waveguide’s cut-off, focus light with a lens, block it with a cage of bars.',
    topics: ['Maxwell’s equations', 'FDTD', 'antennas'],
    area: 'Electricity & magnetism',
  },
  {
    slug: 'spin',
    title: 'Spin resonance: Rabi, Ramsey and the echo',
    tagline: 'A cloud of spins on the Bloch sphere: flip them with Rabi oscillations, read a detuning from Ramsey fringes, refocus them with a spin echo.',
    topics: ['Bloch sphere', 'NMR and MRI', 'qubits'],
    area: 'Quantum',
  },
  {
    slug: 'neural-network',
    title: 'Neural network: learning a boundary',
    tagline: 'A small neural network learns to separate spirals, rings and XOR live: watch the boundary bend, see what each neuron detects, and make it overfit.',
    topics: ['neural networks', 'backpropagation', 'overfitting'],
    area: 'Maths & ML',
  },
  {
    slug: 'black-hole',
    title: 'Black hole orbits: Schwarzschild geodesics',
    tagline: 'Orbits that precess into rosettes, no stable circles inside 6GM/c², light bent and swallowed, and a probe that freezes at the horizon.',
    topics: ['general relativity', 'black holes', 'gravitational lensing'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'sandpile',
    title: 'Sandpile: self-organised criticality',
    tagline: 'Drop grains until cells topple: avalanches of every size, a power law nobody tuned, and the fractal identity of the sandpile group.',
    topics: ['self-organised criticality', 'power laws', 'fractals'],
    area: 'Statistical physics',
  },
  {
    slug: 'traffic',
    title: 'Traffic jams from nowhere',
    tagline: 'Cars on a ring road with four simple rules: jams appear with no cause and roll backwards through the traffic. Find the density that carries the most cars.',
    topics: ['cellular automata', 'traffic flow', 'emergence'],
    area: 'Statistical physics',
  },
  {
    slug: 'bands',
    title: 'Electrons in a crystal: energy bands',
    tagline: 'A row of barriers splits the free-electron parabola into bands and gaps. Drag through the energies, watch Bloch waves travel or die out, and see why some crystals are metals.',
    topics: ['band structure', 'Bloch waves', 'metals and insulators'],
    area: 'Quantum',
  },
  {
    slug: 'mcmc',
    title: 'Markov chain Monte Carlo',
    tagline: 'Sample a banana, a ring or two separate peaks with Metropolis random walks and Hamiltonian Monte Carlo: acceptance rates, traces and effective sample size.',
    topics: ['MCMC', 'Bayesian sampling', 'Hamiltonian Monte Carlo'],
    area: 'Maths & ML',
  },
  {
    slug: 'currents',
    title: 'Magnetic fields of currents',
    tagline: "Biot–Savart for wires, a loop, Helmholtz coils and a solenoid, with exact field lines. Drag a loop anywhere and Ampère's law counts the current inside.",
    topics: ['Biot–Savart law', "Ampère's law", 'Helmholtz coils'],
    area: 'Electricity & magnetism',
  },
  {
    slug: 'drum',
    title: 'The sound of a drum',
    tagline: 'Strike a circular drum and hear it: Bessel-function modes with nodal circles and diameters, overtones that are not harmonics, and why where you hit matters.',
    topics: ['normal modes', 'Bessel functions', 'acoustics'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'bell',
    title: "Bell's theorem: entangled spins",
    tagline: 'Measure entangled pairs at random angles and watch the CHSH value pass 2, the limit for any local hidden-variable theory, towards 2√2.',
    topics: ['entanglement', 'Bell inequality', 'CHSH'],
    area: 'Quantum',
  },
  {
    slug: 'projectile',
    title: 'Projectiles and air drag',
    tagline: 'Throw a baseball, a golf ball, a shot put or a shuttlecock: quadratic drag, terminal speed, and why the best angle is not 45°.',
    topics: ['projectile motion', 'air resistance', 'terminal velocity'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'kmeans',
    title: 'k-means clustering',
    tagline: "Watch Lloyd's algorithm assign points and move centres, get stuck in local minima from random starts, and fix it with k-means++.",
    topics: ['clustering', 'unsupervised learning', 'k-means++'],
    area: 'Maths & ML',
  },
  {
    slug: 'turing',
    title: 'Turing patterns: reaction and diffusion',
    tagline: 'Two chemicals, one feeding on the other and spreading more slowly: spots that divide, mazes and coral grow from a few drops, as Turing proposed for animal coats.',
    topics: ['pattern formation', 'reaction–diffusion', 'instability'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'epidemic',
    title: 'Epidemics: SIR on a grid',
    tagline: 'Infection spreads through a town of people on a grid. Watch fronts form, compare with the SIR equations, and vaccinate past the herd-immunity threshold.',
    topics: ['epidemiology', 'SIR model', 'herd immunity'],
    area: 'Statistical physics',
  },
  {
    slug: 'brachistochrone',
    title: 'The brachistochrone: fastest way down',
    tagline: 'Race beads down five slides, or draw your own: the cycloid always wins. Then let go of beads at different heights in a cycloid bowl and watch them arrive together.',
    topics: ['calculus of variations', 'energy conservation', 'cycloid'],
    area: 'Mechanics & chaos',
  },
  {
    slug: 'polarisation',
    title: 'Polarised light: polarisers and wave plates',
    tagline: 'Watch the electric field of a light beam through polarisers and wave plates: Malus\'s law, the three-polariser surprise, and linear light turned circular.',
    topics: ['polarisation', 'Jones calculus', 'optics'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'rainbow',
    title: 'Rainbows: light in a raindrop',
    tagline: 'Trace sunlight through a raindrop and see why the rays bunch at 42°: the primary bow, the reversed secondary, the dark band between, and the sky they paint.',
    topics: ['refraction', 'dispersion', 'caustics'],
    area: 'Waves & diffusion',
  },
  {
    slug: 'mandelbrot',
    title: 'The Mandelbrot set and Julia sets',
    tagline: 'Iterate z² + c and colour by how fast it escapes. Zoom into endless detail, click to see each c\'s orbit and Julia set, and find the logistic map hiding on the real axis.',
    topics: ['fractals', 'complex dynamics', 'chaos'],
    area: 'Maths & ML',
  },
]

export const SITE_URL = 'https://physics-playground-shabnaz.vercel.app'
export const SITE_TITLE = 'Physics Playground'
export const SITE_DESCRIPTION = `${simMeta.length} interactive physics simulations that run in your browser: mechanics and chaos, waves, electricity and magnetism, statistical physics, quantum mechanics and maths. Every numerical core is unit-tested against theory.`
