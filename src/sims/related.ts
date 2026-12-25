/**
 * Hand-picked links between simulations that share physics or numerics, each
 * with one line on what connects them. Shown at the end of every simulation.
 */
export interface Relation {
  slug: string
  why: string
}

export const related: Record<string, Relation[]> = {
  'wave': [
    { slug: 'em-waves', why: 'Full Maxwell’s equations on a grid: antennas, waveguides and a lens.' },
    { slug: 'diffraction', why: 'The far-field pattern of slits and holes, straight from a Fourier transform.' },
    { slug: 'doppler', why: 'Circular wavefronts again, now from a moving source: pitch shifts and the Mach cone.' },
    { slug: 'coupled-oscillators', why: 'The wave equation is the long-wavelength limit of a chain of masses and springs.' },
    { slug: 'quantum-tunnelling', why: 'Matter waves interfere and diffract too, but obey the Schrödinger equation.' },
    { slug: 'heat', why: 'Another PDE on a grid, with its own stability limit for the time step.' },
  ],
  'double-pendulum': [
    { slug: 'spinning', why: 'A free rigid body that turns itself over: the tennis racket theorem.' },
    { slug: 'resonance', why: 'One oscillator, driven: resonance, phase lag and nonlinear jumps.' },
    { slug: 'lorenz', why: 'The same sensitive dependence on initial conditions, measured by a Lyapunov exponent.' },
    { slug: 'orbits', why: 'Why symplectic integrators keep energy bounded where RK4 slowly drifts.' },
    { slug: 'coupled-oscillators', why: 'Small swings split into normal modes; large ones mix them.' },
  ],
  'ising': [
    { slug: 'synchronisation', why: 'A phase transition in time instead of space: oscillators falling into step.' },
    { slug: 'lennard-jones', why: 'Another route to thermal equilibrium: molecular dynamics instead of Monte Carlo.' },
    { slug: 'random-walks', why: 'Random steps again, here without interactions, giving diffusion.' },
  ],
  'heat': [
    { slug: 'fluid-flow', why: 'Diffusion of momentum: viscous flow in a wind tunnel, solved with lattice Boltzmann.' },
    { slug: 'random-walks', why: 'Diffusion seen from the inside: many random walkers obey the heat equation.' },
    { slug: 'wave', why: 'A second-order PDE in time instead of first, with waves instead of smoothing.' },
  ],
  'lennard-jones': [
    { slug: 'heat-engine', why: 'An ideal gas put to work: a piston, two heat baths and the Carnot limit.' },
    { slug: 'random-walks', why: 'Collisions make each molecule a random walker over long times.' },
    { slug: 'ising', why: 'Equilibrium statistical mechanics by Monte Carlo sampling instead of dynamics.' },
    { slug: 'orbits', why: 'The same velocity Verlet integrator, applied to gravity.' },
  ],
  'optimizers': [
    { slug: 'neural-network', why: 'Adam at work: training a real neural network, with its loss falling live.' },
    { slug: 'random-walks', why: 'Stochastic gradient descent adds a random walk to the downhill drift.' },
    { slug: 'fourier', why: 'More applied mathematics: approximating a curve with a few terms.' },
  ],
  'fourier': [
    { slug: 'coupled-oscillators', why: 'Normal modes of a chain are a discrete sine series.' },
    { slug: 'wave', why: 'Any wave pattern is a sum of sinusoidal modes.' },
  ],
  'resonance': [
    { slug: 'coupled-oscillators', why: 'Many oscillators coupled together: normal modes and their resonances.' },
    { slug: 'double-pendulum', why: 'Another nonlinear oscillator, where large swings turn chaotic.' },
    { slug: 'quantum-states', why: 'A quantum harmonic oscillator: the same ω₀, with discrete energy levels.' },
  ],
  'quantum-states': [
    { slug: 'spin', why: 'The simplest quantum system of all, two levels, driven and measured on the Bloch sphere.' },
    { slug: 'blackbody', why: 'Planck’s quantised oscillators, the idea that started quantum theory.' },
    { slug: 'hydrogen', why: 'Stationary states in three dimensions: the 1/r potential gives the atomic orbitals.' },
    { slug: 'quantum-tunnelling', why: 'The same Schrödinger equation, solved on a grid, with barriers to tunnel through.' },
    { slug: 'coupled-oscillators', why: 'Classical normal modes: the same idea of independent frequencies adding up.' },
    { slug: 'fourier', why: 'Expanding a state in eigenstates is a Fourier series with phases that turn.' },
  ],
  'quantum-tunnelling': [
    { slug: 'bands', why: 'Many barriers in a row: tunnelling from well to well makes energy bands.' },
    { slug: 'quantum-states', why: 'Bound states instead of scattering: exact evolution, coherent states and revivals.' },
    { slug: 'wave', why: 'Classical waves for comparison: interference without probability.' },
    { slug: 'heat', why: 'The Schrödinger equation is a diffusion equation in imaginary time.' },
  ],
  'orbits': [
    { slug: 'black-hole', why: 'Einstein’s correction: orbits that precess, and no stable circles close to a black hole.' },
    { slug: 'double-pendulum', why: 'Chaos in a two-body mechanical system you can hold.' },
    { slug: 'lennard-jones', why: 'The same N-body Verlet update with a short-range force.' },
    { slug: 'lorenz', why: 'Chaotic three-body orbits have positive Lyapunov exponents too.' },
  ],
  'doppler': [
    { slug: 'relativity', why: 'The relativistic Doppler factor, seen in the twin paradox as the rate of incoming flashes.' },
    { slug: 'wave', why: 'Wavefronts from still sources: interference and diffraction on a grid.' },
    { slug: 'resonance', why: 'Frequency from the source side: what a driven system does at each pitch.' },
    { slug: 'fourier', why: 'A pitch is one frequency; Fourier series build any periodic sound from them.' },
  ],
  'magnetic-fields': [
    { slug: 'induction', why: 'A moving magnet makes a voltage, and the current it drives pushes back: Lenz’s law.' },
    { slug: 'electric-fields', why: 'The electric half of the Lorentz force, from fixed charges.' },
    { slug: 'orbits', why: 'Another force that bends paths into closed orbits, with its own conserved quantities.' },
    { slug: 'resonance', why: 'Gyration is uniform circular motion: an oscillator in each direction at ω_c.' },
  ],
  'electric-fields': [
    { slug: 'magnetic-fields', why: 'What moving charges do in a magnetic field: circles and drifts.' },
    { slug: 'heat', why: 'Steady heat flow obeys the same Laplace equation as the potential away from charges.' },
    { slug: 'orbits', why: 'Gravity is another inverse-square force: the same 1/r potential, always attractive.' },
    { slug: 'wave', why: 'Fields that change in time travel as waves.' },
  ],
  'logistic-map': [
    { slug: 'lorenz', why: 'Chaos in a continuous flow, with its own positive Lyapunov exponent.' },
    { slug: 'double-pendulum', why: 'Sensitive dependence on the starting point in a real mechanical system.' },
    { slug: 'resonance', why: 'Another nonlinear system whose long-run motion depends on a parameter and its history.' },
  ],
  'lorenz': [
    { slug: 'logistic-map', why: 'The simplest route to chaos: period doubling in one line of arithmetic.' },
    { slug: 'double-pendulum', why: 'Sensitive dependence in a mechanical system.' },
    { slug: 'coupled-oscillators', why: 'Nonlinear dynamics that, surprisingly, does not become chaotic.' },
  ],
  'coupled-oscillators': [
    { slug: 'wave', why: 'Many masses and short springs become a continuous string.' },
    { slug: 'lennard-jones', why: 'A real solid: nonlinear springs between atoms, which do reach equilibrium.' },
    { slug: 'fourier', why: 'Mode energies are the squared Fourier coefficients of the displacement.' },
  ],
  'random-walks': [
    { slug: 'percolation', why: 'Random filling instead of random steps: clusters that span at a sharp threshold.' },
    { slug: 'heat', why: 'The heat equation solved directly, the continuum limit of these walkers.' },
    { slug: 'lennard-jones', why: 'Brownian motion emerges from molecules colliding.' },
    { slug: 'ising', why: 'More statistical physics, with interactions that cause a phase transition.' },
  ],
  'hydrogen': [
    { slug: 'quantum-states', why: 'Stationary states in one dimension, and what happens when you superpose them.' },
    { slug: 'electric-fields', why: 'The Coulomb field that binds the electron, as field lines and equipotentials.' },
    { slug: 'orbits', why: 'The classical 1/r problem: Kepler ellipses, with their own hidden symmetry.' },
  ],
  'fluid-flow': [
    { slug: 'heat', why: 'Diffusion on a grid: viscosity spreads momentum the way conduction spreads heat.' },
    { slug: 'lennard-jones', why: 'The molecules underneath: hydrodynamics emerges from many collisions, as here from hopping populations.' },
    { slug: 'wave', why: 'Another field stepped on a grid, with walls that reflect.' },
  ],
  'relativity': [
    { slug: 'doppler', why: 'The classical Doppler effect and the Mach cone, for sound instead of light.' },
    { slug: 'magnetic-fields', why: 'E × B drift: in the frame moving with it the electric field disappears, a Lorentz boost of the fields.' },
    { slug: 'orbits', why: 'Newtonian mechanics, the limit where all speeds are much less than c.' },
  ],
  'synchronisation': [
    { slug: 'ising', why: 'Another phase transition driven by feedback: aligned spins make alignment more favourable.' },
    { slug: 'coupled-oscillators', why: 'Linear coupling between a few oscillators, solved exactly by normal modes.' },
    { slug: 'logistic-map', why: 'Another simple rule with a sharp qualitative change as one parameter grows.' },
  ],
  'percolation': [
    { slug: 'sandpile', why: 'Criticality without tuning: a pile that finds its own critical point.' },
    { slug: 'ising', why: 'Another lattice with a critical point, where clusters of aligned spins become fractal.' },
    { slug: 'random-walks', why: 'Randomness on a lattice again, this time moving rather than filling.' },
    { slug: 'logistic-map', why: 'A sharp threshold in a simple random-free rule, and its own universal numbers.' },
  ],
  'diffraction': [
    { slug: 'optics', why: 'The ray picture of light: lenses, prisms and Snell’s law.' },
    { slug: 'wave', why: 'The same interference computed in time on a grid, with the waves spreading from the slits.' },
    { slug: 'fourier', why: 'Fourier series in one dimension: the maths behind every pattern here.' },
    { slug: 'quantum-tunnelling', why: 'Matter waves diffract too: the same mathematics for electrons.' },
  ],
  'blackbody': [
    { slug: 'quantum-states', why: 'Energy in steps again: the quantised levels of a particle in a well.' },
    { slug: 'hydrogen', why: 'Where discrete photon energies come from: the levels of the hydrogen atom.' },
    { slug: 'diffraction', why: 'The colours of light by wavelength, separated by a grating.' },
  ],
  'optics': [
    { slug: 'diffraction', why: 'What rays leave out: light bending round edges, and the limit it sets on focusing.' },
    { slug: 'wave', why: 'Waves slowing in a denser medium are why rays bend at all.' },
    { slug: 'blackbody', why: 'Where white light comes from, and why its colours spread out in glass.' },
  ],
  'spinning': [
    { slug: 'double-pendulum', why: 'Another simple mechanical system whose free motion surprises: here chaos rather than a flip.' },
    { slug: 'orbits', why: 'Conserved energy and angular momentum again, shaping the paths of planets.' },
    { slug: 'lorenz', why: 'Three coupled equations like Euler’s, but with friction and forcing they become chaotic.' },
  ],
  'heat-engine': [
    { slug: 'lennard-jones', why: 'Particles that attract as well as collide: a real gas that can condense.' },
    { slug: 'random-walks', why: 'One particle of the gas, followed alone: diffusion.' },
    { slug: 'blackbody', why: 'Thermal radiation: the photon gas, with its own σT⁴ law.' },
  ],
  'induction': [
    { slug: 'magnetic-fields', why: 'The other half of the story: how magnetic fields push on moving charges.' },
    { slug: 'electric-fields', why: 'Fields from charges at rest, and the field lines that picture them.' },
    { slug: 'resonance', why: 'A damped, driven oscillator: the same kind of drag, now in an oscillation.' },
  ],
  'em-waves': [
    { slug: 'wave', why: 'The same leapfrog idea for a simpler scalar wave, with slits and interference.' },
    { slug: 'optics', why: 'Light as rays: lenses and prisms traced with Snell’s law.' },
    { slug: 'diffraction', why: 'The far field of an aperture in one Fourier transform.' },
  ],
  'spin': [
    { slug: 'bell', why: 'Two entangled spins measured far apart: correlations no classical model can match.' },
    { slug: 'quantum-states', why: 'Wavefunctions in a well: superpositions of many levels rather than two.' },
    { slug: 'resonance', why: 'A classical driven oscillator: resonance, detuning and damping again.' },
    { slug: 'spinning', why: 'Classical spinning bodies: precession and Euler’s equations.' },
  ],
  'neural-network': [
    { slug: 'mcmc', why: 'Sampling instead of optimising: how Bayesian models explore all the parameters that fit.' },
    { slug: 'optimizers', why: 'How Adam, momentum and plain gradient descent find their way down a loss surface.' },
    { slug: 'ising', why: 'Many simple units interacting: the physics that inspired early neural networks.' },
    { slug: 'fourier', why: 'Another way to build a complicated function out of simple pieces.' },
  ],
  'black-hole': [
    { slug: 'orbits', why: 'Newton’s orbits, with the integrators that keep them closed for thousands of turns.' },
    { slug: 'relativity', why: 'Special relativity: time dilation and length contraction without gravity.' },
    { slug: 'optics', why: 'Lenses made of glass, rather than of curved spacetime.' },
  ],
  'sandpile': [
    { slug: 'percolation', why: 'Another critical point with power laws and fractals, reached by tuning a probability.' },
    { slug: 'ising', why: 'Criticality the usual way: tune the temperature to exactly the right value.' },
    { slug: 'random-walks', why: 'Diffusion: the other simple rule for spreading grains around a lattice.' },
  ],
  'traffic': [
    { slug: 'sandpile', why: 'Another simple local rule whose avalanches have no typical size.' },
    { slug: 'synchronisation', why: 'Many interacting agents falling into step, rather than into jams.' },
    { slug: 'percolation', why: 'A sharp change in behaviour as a density crosses a critical value.' },
  ],
  'bands': [
    { slug: 'quantum-tunnelling', why: 'One barrier instead of a row of them: a wave packet tunnelling and reflecting.' },
    { slug: 'quantum-states', why: 'Bound states of a single well, which the bands narrow towards when barriers are tall.' },
    { slug: 'fourier', why: 'The gaps are set by the Fourier components of the periodic potential.' },
  ],
  'mcmc': [
    { slug: 'ising', why: 'The Metropolis rule at work in physics: flipping spins at a temperature.' },
    { slug: 'random-walks', why: 'A plain random walk, with no accept-or-reject rule steering it.' },
    { slug: 'optimizers', why: 'Following the gradient downhill to the peak instead of sampling the whole shape.' },
  ],
  'currents': [
    { slug: 'electric-fields', why: 'The electric counterpart: field lines that start and end on charges instead of closing.' },
    { slug: 'magnetic-fields', why: 'What these fields do to moving charges: circles, drifts and magnetic mirrors.' },
    { slug: 'induction', why: 'Change the field through a coil and a voltage appears: Faraday and Lenz.' },
  ],
  'drum': [
    { slug: 'coupled-oscillators', why: 'Normal modes in one dimension: a chain whose overtones are close to harmonic.' },
    { slug: 'wave', why: 'The same wave equation, on an open surface instead of a drum skin.' },
    { slug: 'fourier', why: 'Splitting a shape into modes is a Fourier series, with Bessel functions in place of sines.' },
  ],
  'bell': [
    { slug: 'spin', why: 'One spin at a time: rotating it with pulses and reading it out along any axis.' },
    { slug: 'mcmc', why: 'Random sampling at work: how many runs it takes for an average to settle.' },
    { slug: 'hydrogen', why: 'Quantum states with no hidden variables: probability clouds for one electron.' },
  ],
  'projectile': [
    { slug: 'orbits', why: 'Throw hard enough and the ground curves away: projectiles become orbits.' },
    { slug: 'double-pendulum', why: 'Another trajectory integrated step by step, where energy is conserved instead of lost.' },
    { slug: 'fluid-flow', why: 'Where drag comes from: the wake of vortices behind a body in a flow.' },
  ],
  'kmeans': [
    { slug: 'neural-network', why: 'Supervised learning on the same kind of 2D points: drawing a boundary from labelled examples.' },
    { slug: 'optimizers', why: 'Another descent that can only go downhill, and so can get stuck in a local minimum.' },
    { slug: 'mcmc', why: 'Exploring a whole landscape rather than settling in one valley.' },
  ],
  'turing': [
    { slug: 'heat', why: 'Diffusion on its own, which only ever smooths things out.' },
    { slug: 'sandpile', why: 'Another pattern with a size nobody chose, grown by a simple local rule.' },
    { slug: 'ising', why: 'Order appearing out of a uniform state, here from competing energy and entropy.' },
  ],
  'epidemic': [
    { slug: 'percolation', why: 'The same threshold question with no time in it: when does a cluster span the grid?' },
    { slug: 'random-walks', why: 'Chance spreading on a lattice, one step at a time.' },
    { slug: 'sandpile', why: 'Another cascade on a grid, where one event can set off many more.' },
  ],
  'brachistochrone': [
    { slug: 'projectile', why: 'Another race against gravity, where the best launch angle is the question.' },
    { slug: 'optics', why: 'Bernoulli solved it with light: Snell\'s law and Fermat\'s principle of least time.' },
    { slug: 'double-pendulum', why: 'Pendulums again, where large swings lead to chaos rather than perfect timing.' },
  ],
  'polarisation': [
    { slug: 'em-waves', why: 'Where the transverse field comes from: Maxwell\'s equations and travelling waves.' },
    { slug: 'optics', why: 'Light as rays through lenses, before its direction of vibration matters.' },
    { slug: 'quantum-states', why: 'One photon\'s polarisation is a qubit: the same two-component states, now as probabilities.' },
  ],
  'rainbow': [
    { slug: 'optics', why: 'Snell\'s law and ray tracing through lenses, the same rules in a different shape.' },
    { slug: 'polarisation', why: 'Fresnel\'s reflection depends on polarisation, which is why rainbow light is strongly polarised.' },
    { slug: 'blackbody', why: 'Where the white sunlight\'s spectrum comes from before the drop splits it.' },
  ],
  'mandelbrot': [
    { slug: 'logistic-map', why: 'The real axis of the Mandelbrot set: the same period doubling, on one line.' },
    { slug: 'lorenz', why: 'Another fractal from a simple rule, this time a strange attractor in three dimensions.' },
    { slug: 'sandpile', why: 'A fractal that grows from grains of sand instead of complex numbers.' },
  ],
  'coriolis': [
    { slug: 'spinning', why: 'Rotation from the other side: tops and gyroscopes that keep their axis.' },
    { slug: 'orbits', why: 'Another place where a turning frame helps: orbits seen from a rotating planet.' },
    { slug: 'brachistochrone', why: 'Pendulums with perfect timing, from Huygens, the same century as Foucault\'s forerunners.' },
  ],
  'vdw': [
    { slug: 'lennard-jones', why: 'The molecules behind the equation: attract at a distance, repel up close, and condense.' },
    { slug: 'ising', why: 'Another critical point, with the same divergences and the same universal flavour.' },
    { slug: 'heat-engine', why: 'More pressure–volume diagrams: the area inside a loop is work.' },
  ],
  'thin-films': [
    { slug: 'diffraction', why: 'Interference again, this time from slits and apertures.' },
    { slug: 'polarisation', why: 'The Fresnel coefficients differ for the two polarisations; Brewster\'s angle kills one.' },
    { slug: 'rainbow', why: 'Another way water splits white light into colours.' },
  ],
  'magnetic-pendulum': [
    { slug: 'double-pendulum', why: 'Chaos without friction: two arms, and a start that can never be known well enough.' },
    { slug: 'mandelbrot', why: 'Another fractal made by asking where each starting point ends up.' },
    { slug: 'lorenz', why: 'Sensitive dependence on initial conditions, in the weather\'s own equations.' },
  ],
  'kapitza': [
    { slug: 'resonance', why: 'Driving an oscillator from outside, rather than by shaking its pivot.' },
    { slug: 'double-pendulum', why: 'Another pendulum that refuses to behave simply.' },
    { slug: 'magnetic-pendulum', why: 'A pendulum with friction, deciding where to come to rest.' },
  ],
  'rlc': [
    { slug: 'resonance', why: 'The same equation for a mass on a spring, driven and damped.' },
    { slug: 'induction', why: 'Where the coil\'s voltage comes from: a changing magnetic flux.' },
    { slug: 'kapitza', why: 'Driving by changing a parameter instead: parametric resonance.' },
  ],
  'chladni': [
    { slug: 'drum', why: 'The same idea on a round drum, where you can hear the modes.' },
    { slug: 'wave', why: 'Standing waves from two travelling ones.' },
    { slug: 'quantum-states', why: 'Nodes again: the shapes of a particle\'s states in a box.' },
  ],
  'rutherford': [
    { slug: 'orbits', why: 'The same inverse-square law, attractive: orbits close into ellipses.' },
    { slug: 'hydrogen', why: 'What the electrons do around the nucleus Rutherford found.' },
    { slug: 'electric-fields', why: 'The Coulomb field of point charges, drawn.' },
  ],
  'lagrange': [
    { slug: 'orbits', why: 'Two bodies alone: Kepler\'s ellipses.' },
    { slug: 'coriolis', why: 'The same Coriolis force, on a turntable and the Earth.' },
    { slug: 'kapitza', why: 'Another point balanced on a hill and held there by motion.' },
  ],
  'pendulum-wave': [
    { slug: 'double-pendulum', why: 'Join two pendulums and the motion turns truly chaotic.' },
    { slug: 'synchronisation', why: 'Oscillators that do talk to each other, and fall into step.' },
    { slug: 'coupled-oscillators', why: 'Coupled pendulums trading energy back and forth.' },
  ],
  'photoelectric': [
    { slug: 'blackbody', why: 'Planck\'s quanta first appeared in the colour of hot things.' },
    { slug: 'hydrogen', why: 'Photons again: the lines atoms emit and absorb.' },
    { slug: 'bands', why: 'Why electrons in a metal are free to move in the first place.' },
  ],
  'pi-blocks': [
    { slug: 'lennard-jones', why: 'Many bodies colliding at once: a gas from elastic collisions.' },
    { slug: 'projectile', why: 'More classical mechanics, with drag this time.' },
    { slug: 'mandelbrot', why: 'Another surprise appearance of π in a simple rule.' },
  ],
  'driven-pendulum': [
    { slug: 'logistic-map', why: 'The same period-doubling cascade and Feigenbaum ratio, in one line of algebra.' },
    { slug: 'double-pendulum', why: 'Chaos without any drive: two pendulums joined.' },
    { slug: 'resonance', why: 'The calm, linear end of driving an oscillator.' },
  ],
  'tides': [
    { slug: 'orbits', why: 'The orbits that carry the Moon round and the Earth round the Sun.' },
    { slug: 'lagrange', why: 'Gravity of two bodies at once, seen from the turning frame.' },
    { slug: 'black-hole', why: 'Tidal stretching taken to the extreme.' },
  ],
  'decay': [
    { slug: 'quantum-tunnelling', why: 'Alpha decay is a particle tunnelling out of the nucleus.' },
    { slug: 'random-walks', why: 'More randomness that turns predictable in bulk.' },
    { slug: 'epidemic', why: 'Another population that changes by chance encounters, with its own equations.' },
  ],
  'dla': [
    { slug: 'random-walks', why: 'The random walks that build the cluster, on their own.' },
    { slug: 'percolation', why: 'Another random fractal, with a dimension of its own.' },
    { slug: 'sandpile', why: 'Fractal structure that nobody tuned, from simple rules.' },
  ],
  'sky': [
    { slug: 'rainbow', why: 'Sunlight through raindrops instead of molecules.' },
    { slug: 'blackbody', why: 'Where the Sun\'s spectrum comes from.' },
    { slug: 'thin-films', why: 'Colour from interference, computed the same way.' },
  ],
  'rolling': [
    { slug: 'brachistochrone', why: 'Another race down a slope, where the shape of the track decides.' },
    { slug: 'spinning', why: 'More about moments of inertia, and what spinning bodies do.' },
    { slug: 'projectile', why: 'Motion under gravity alone, with nothing to spin up.' },
  ],
  'entropy': [
    { slug: 'heat-engine', why: 'Putting heat that flows from hot to cold to work.' },
    { slug: 'ising', why: 'Counting states and temperature again, in a magnet.' },
    { slug: 'random-walks', why: 'The random hops behind the flow, one particle at a time.' },
  ],
  'spectra': [
    { slug: 'hydrogen', why: 'The orbitals behind each energy level.' },
    { slug: 'photoelectric', why: 'Light arriving in quanta of energy hf, the other way round.' },
    { slug: 'blackbody', why: 'The smooth spectrum of a hot body, next to these sharp lines.' },
  ],
  'compton': [
    { slug: 'photoelectric', why: 'The other experiment that proved light comes in particles.' },
    { slug: 'relativity', why: 'The energy and momentum bookkeeping behind the shift.' },
    { slug: 'rutherford', why: 'Scattering again, this time alpha particles off nuclei.' },
  ],
  'fermions-bosons': [
    { slug: 'entropy', why: 'Counting arrangements again, for oscillators that can be told apart.' },
    { slug: 'blackbody', why: 'Photons are bosons: Planck\'s law is Bose–Einstein with μ = 0.' },
    { slug: 'bands', why: 'Electrons filling bands up to the Fermi level in a crystal.' },
  ],
  'stern-gerlach': [
    { slug: 'spin', why: 'The same spins on the Bloch sphere, turned by pulses instead of measured.' },
    { slug: 'bell', why: 'Two entangled spins measured at different angles.' },
    { slug: 'polarisation', why: 'Polarisers in a row do the same with photons, at the full angle.' },
  ],
  'top': [
    { slug: 'spinning', why: 'The same rigid-body physics with no gravity: flips instead of precession.' },
    { slug: 'rolling', why: 'Rotation and moments of inertia on a slope.' },
    { slug: 'coriolis', why: 'Another sideways swerve that comes from rotation.' },
  ],
  'transmission-line': [
    { slug: 'rlc', why: 'The same circuits when the wires are short enough to ignore travel time.' },
    { slug: 'em-waves', why: 'Electromagnetic waves in free space instead of along a cable.' },
    { slug: 'wave', why: 'Waves on a string reflecting from fixed and free ends.' },
  ],
  'resistor-grid': [
    { slug: 'electric-fields', why: 'The same Laplace equation for the voltage round charges.' },
    { slug: 'percolation', why: 'Random cuts and the threshold where paths across vanish.' },
    { slug: 'heat', why: 'Heat spreading obeys the same averaging rule.' },
  ],
  'buffon': [
    { slug: 'mcmc', why: 'Monte Carlo again, sampling from a distribution with a random walk.' },
    { slug: 'random-walks', why: 'Errors that shrink like 1/√n, and why.' },
    { slug: 'pi-blocks', why: 'Another way to find π: count collisions of two blocks.' },
  ],
}
