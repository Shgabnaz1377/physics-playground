# Physics Playground

[![CI](https://github.com/Shgabnaz1377/physics-playground/actions/workflows/ci.yml/badge.svg)](https://github.com/Shgabnaz1377/physics-playground/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Interactive physics and data simulations that run entirely in the browser: waves, chaos, a phase
transition, diffusion, molecular dynamics, optimisation, Fourier series, quantum tunnelling and orbital
mechanics and chaos. Every parameter is a
slider, every configuration is a shareable link, and every numerical core is a plain TypeScript
module with unit tests that check it against the physics it claims to model.

![Gallery, dark theme](docs/media/gallery-dark.png)

All images and animations in this README were captured from the running app by
[`scripts/capture.ts`](scripts/capture.ts) (Playwright). None are mock-ups.

## Simulations

| | Simulation | Method | What the tests check |
|---|---|---|---|
| 1 | [Wave interference](#1-wave-interference) | 2D wave equation, leapfrog | CFL limit, exact discrete energy, eigenmode frequency, Fraunhofer minima |
| 2 | [Double pendulum](#2-double-pendulum) | Lagrangian ODEs, RK4 | 4th-order convergence, dE/dt = 0, energy drift, normal modes, divergence |
| 3 | [2D Ising model](#3-2d-ising-model) | Metropolis Monte Carlo in a Web Worker | E and M of known configs, incremental bookkeeping, Onsager values |
| 4 | [Heat diffusion](#4-heat-diffusion) | Conservative FTCS | Heat conservation to 1e-12, steady state, variance growth, stability |
| 5 | [Lennard-Jones gas](#5-lennard-jones-gas) | Velocity Verlet, cell list | F = −dU/dr, cell list = brute force, momentum, energy, Maxwell–Boltzmann |
| 6 | [Optimizer race](#6-optimizer-race) | SGD, momentum, RMSProp, Adam | Hand-computed update steps, gradients, convergence behaviour |
| 7 | [Fourier epicycles](#7-fourier-epicycles) | DFT of a closed curve | Exact reconstruction, Parseval, truncation error |
| 8 | [Quantum tunnelling](#8-quantum-tunnelling) | 1D Schrödinger, Crank–Nicolson | Unitarity, energy, free spreading, closed-form T(E), simulated T vs exact within 1 % |
| 9 | [Gravity and orbits](#9-gravity-and-orbits) | N-body; Euler, RK4, Verlet, Yoshida | Convergence orders 1/2/4/4, Kepler period, exact L and p, bounded vs drifting energy, figure-eight period, Routh limit |
| 10 | [Lorenz attractor](#10-lorenz-attractor) | RK4 on a cloud of points, Benettin's method | Fixed points, Hopf ρ = 24.74, volume contraction −(σ+1+β), λ ≈ 0.906, regimes for ρ < 1 and ρ < ρ_H |
| 11 | [Coupled oscillators and FPUT](#11-coupled-oscillators-and-fput) | Velocity Verlet on a chain of springs, normal-mode projection | ω_k = 2 sin(kπ/2(N+1)), modes keep their energy when α = 0, group velocity cos(q/2), FPUT recurrence: 98 % back in mode 1 at t ≈ 10,170 |
| 12 | [Random walks and diffusion](#12-random-walks-and-diffusion) | Thousands of independent walkers: lattice, Gaussian and Lévy steps | ⟨r²⟩ = 4Dt within 3 %, Gaussian histogram (central limit theorem), drift, box limit 2L²/3, Lévy spread ∝ t^(1/α) |
| 13 | [Quantum states and revivals](#13-quantum-states-and-revivals) | Exact evolution by summing energy eigenstates (Hermite functions, sine modes) | Orthonormality, coherent state follows x₀ cos t with Δx = 1/√2, squeezed breathing, two-level frequency, exact revival at 4π and mirror image at 2π |
| 14 | [Driven oscillator and resonance](#14-driven-oscillator-and-resonance) | RK4, amplitude and phase measured by projecting each drive period | A(ω) to 0.01 %, phase lag, free decay at rate γ, half-power width γ, Duffing peak bending and hysteresis |
| 15 | [Logistic map](#15-logistic-map-the-road-to-chaos) | Exact iteration, density-shaded bifurcation diagram, Newton's method for superstable cycles | Fixed point and λ = ln\|2 − r\|, doublings at 3 and 1 + √6, Feigenbaum δ to 2·10⁻⁴, λ = ln 2 and the arcsine density at r = 4, period-3 window |
| 16 | [Electric fields](#16-electric-fields-and-equipotentials) | RK4 field-line tracing, marching-squares equipotentials, velocity Verlet with adaptive steps | Coulomb and E = −∇V, Gauss's law on spheres, dipole 1/r³, lines along E ending on the opposite charge, contours |
| 17 | [Charged particles in magnetic fields](#17-charged-particles-in-magnetic-fields) | Boris pusher, periodic box, guiding-centre tracking | Larmor circle closes after 2π/ω_c, exact speed conservation at any step, E × B drift for three q/m, energy with both fields, grad-B drift to 5 % with opposite signs |
| 18 | [Doppler effect and sonic booms](#18-doppler-effect-and-sonic-booms) | Exact wavefront geometry, retarded time by bisection, arrival counting | f/(1 ∓ M) by counting arrivals, the formula at the retarded time off-axis, falling pitch, Mach cone sin α = 1/M, boom where cos θ = 1/M |
| 19 | [Hydrogen atom orbitals](#19-hydrogen-atom-orbitals) | Laguerre radial functions, real spherical harmonics, inverse-CDF and rejection sampling of \|ψ\|² | Normalisation, ⟨r⟩ = (3n² − l(l+1))/2, n − l − 1 radial nodes, orthonormal harmonics, chemistry orientation of p and d orbitals |
| 20 | [Fluid flow and vortex streets](#20-fluid-flow-and-vortex-streets) | Lattice Boltzmann D2Q9 (BGK), halfway bounce-back, mirror walls, Guo forcing, momentum-exchange forces | Equilibrium moments, exact mass conservation, shear-wave decay ν k², the Poiseuille parabola, wall force balance, vortex shedding above Re ≈ 47 at the measured Strouhal number |
| 21 | [Special relativity: spacetime diagrams](#21-special-relativity-spacetime-diagrams) | Exact Lorentz boosts of worldlines and events, proper time along paths, light signals found by bisection | Invariant interval, rapidity addition, time dilation, length contraction, simultaneity frames, the twin paradox's ages and Doppler-shifted flash rates |
| 22 | [Synchronisation: the Kuramoto model](#22-synchronisation-the-kuramoto-model) | Mean-field RK4 for N phase oscillators, quantile-placed frequencies, self-consistency solved by bisection | K_c = 2/πg(0), r = √(1 − 2γ/K) for a Lorentzian, the Gaussian self-consistent r, which oscillators lock, full sync of identical oscillators |
| 23 | [Percolation](#23-percolation) | Union–find cluster labelling on square and triangular lattices, Newman–Ziff threshold sampling | Agreement with a flood fill, monotone spanning, p_c within 0.01 of 0.5927 (square) and ½ (triangular), χ peaking near p_c |
| 24 | [Diffraction and interference](#24-diffraction-and-interference) | 2D FFT of the aperture, rescaled per wavelength; laser or white light | FFT against a direct DFT and Parseval, sinc² to 1e-3, missing orders, grating zeros at λ/Nd, Airy ring at 1.22 λ/D |
| 25 | [Black-body radiation](#25-black-body-radiation) | Planck spectrum with an exact photon sampler (ζ(3) mixture of gamma draws) and CIE colour | σ and b against CODATA, ∫B_λ = σT⁴/π, tabulated band fractions, Rayleigh–Jeans and Wien limits, ⟨hν⟩ = 2.701 kT, energy histograms, the Planckian locus |
| 26 | [Lenses and refraction](#26-lenses-and-refraction) | Exact 2D ray tracing through arcs and lines with vector Snell's law, total internal reflection and Cauchy dispersion | Snell and the critical angle, thick-lens back focus to 2e-5, spherical aberration ∝ y², virtual focus, chromatic focal shift f/V, prism minimum deviation, Snell's window |
| 27 | [Spinning objects: the tennis racket theorem](#27-spinning-objects-the-tennis-racket-theorem) | Euler's equations with a unit quaternion, RK4; bodies built from cuboids | Cuboid and parallel-axis moments, vanishing products of inertia, E and L conserved to 1e-8, growth rate λ about the intermediate axis and the full flip, wobble frequency about the others |
| 28 | [Heat engine: the Carnot cycle](#28-heat-engine-the-carnot-cycle) | 2D ideal gas with random binary collisions, a moving elastic piston and re-emitting heat baths | Energy conservation and isotropy, bath temperature and P A = N T, T A constant on slow adiabats with work equal to the energy gain, cycle efficiency within 6 points of 1 − Tc/Th and not above it |
| 29 | [Electromagnetic induction: a falling magnet](#29-electromagnetic-induction-a-falling-magnet) | Dipole flux through coaxial loops, Faraday EMF, Lenz drag on the magnet integrated with RK4; a tube as a stack of rings | Flux equals the integrated dipole field, mechanical energy lost equals Joule heat to 1e-6, the two EMF pulses' areas equal the flux linked, free fall with an open circuit, copper-tube terminal speed Mg/K within 0.2 % |
| 30 | [Light and radio waves: Maxwell's equations](#30-light-and-radio-waves-maxwells-equations) | 2D FDTD (Yee) for E_z, H_x, H_y with dielectrics, conductors and a matched absorbing frame | Discrete energy conserved to 1e-10, cavity frequency from the Yee dispersion relation, c/n speed, Fresnel and metal reflection, absorbing frame, waveguide cut-off, phased-array steering within 3° |
| 31 | [Spin resonance: Rabi, Ramsey and the echo](#31-spin-resonance-rabi-ramsey-and-the-echo) | Bloch equations in the rotating frame, exact rotations with exact T1/T2 relaxation (Strang splitting), an ensemble with Gaussian inhomogeneous broadening | Rabi's formula to 1e-10, π and 2π pulses, T1/T2 decay, the driven-damped steady state, Ramsey fringes, Gaussian dephasing, full refocusing and the e^(−2τ/T2) echo |
| 32 | [Neural network: learning a boundary](#32-neural-network-learning-a-boundary) | A small multilayer perceptron (tanh or ReLU, sigmoid output) trained by backpropagation and Adam on cross-entropy with L2 decay | Every gradient component against finite differences, XOR needs a hidden layer, squared inputs make circles linearly separable, the spiral is learned, weight decay shrinks the weights |
| 33 | [Black hole orbits: Schwarzschild geodesics](#33-black-hole-orbits-schwarzschild-geodesics) | Timelike and null geodesics of the Schwarzschild metric, RK4 in proper time with steps that shrink near the horizon | Circular orbits, stability on either side of r = 6, E conserved to 1e-8, weak-field precession and light bending, capture on either side of b = 3√3, proper infall time against the exact cycloid |
| 34 | [Sandpile: self-organised criticality](#34-sandpile-self-organised-criticality) | The Bak–Tang–Wiesenfeld sandpile with a stack-based (and resumable) toppling, the parallel rule for comparison, and the sandpile group | Grain conservation, sequential and parallel toppling agree exactly (Dhar's abelian property), D4 symmetry of a single-site pile, e + e = e for the identity, mean height near 17/8 and an avalanche exponent between 1.0 and 1.4 |
| 35 | [Traffic jams from nowhere](#35-traffic-jams-from-nowhere) | The Nagel–Schreckenberg cellular automaton on a ring road, with a space–time diagram and a simulated flow–density curve | No car lost or overlapping, the exact flow min(ρ·vmax, 1 − ρ) without dawdling, lower and earlier-peaking flow with it, jams moving backwards |
| 36 | [Electrons in a crystal: energy bands](#36-electrons-in-a-crystal-energy-bands) | The Kronig–Penney model solved with 2 × 2 transfer matrices: bands and gaps, Bloch waves that travel or die out, and metals versus insulators | det M = 1, the free-electron limit, weak-barrier gaps of 2\|V_n\|, narrowing to a single well's bound state, the Bloch phase per cell, the decay in a gap, the metal–insulator rule |
| 37 | [Markov chain Monte Carlo](#37-markov-chain-monte-carlo) | Metropolis random walks and Hamiltonian Monte Carlo on a banana, a ring, a narrow ridge and two separate modes, with acceptance rate, trace and effective sample size | Gradients against finite differences, correct means and variances from both samplers, reversible leapfrog with ε² energy error, HMC mixing at least 5× better on the ridge, effective sample size of i.i.d. and AR(1) series |
| 38 | [Magnetic fields of currents](#38-magnetic-fields-of-currents) | Biot–Savart fields of straight wires, a loop (exact elliptic integrals), Helmholtz and anti-Helmholtz coils and a solenoid, with field lines, a probe and a draggable Ampère loop | Elliptic integrals, wire and on-axis loop formulas, the loop against a 4000-piece Biot–Savart sum, zero divergence, Helmholtz flatness, the solenoid inside, at its ends and outside, Ampère's law, circular field lines |
| 39 | [The sound of a drum](#39-the-sound-of-a-drum) | Bessel-function modes of a circular membrane, struck anywhere with a mallet of any width, with the spectrum and a synthesised sound | Bessel values and zeros against tables, each mode solving the wave equation and vanishing on the rim, orthogonality, projection, the centre-strike selection rule, inharmonic overtone ratios |
| 40 | [Bell's theorem: entangled spins](#40-bells-theorem-entangled-spins) | A CHSH Bell test with random settings per pair, run on entangled singlet pairs or on a local hidden-variable model, with the correlation curve and S with its error | Both correlations by sampling, 2√2 against 2 at the CHSH angles, hidden variables never above 2 over 20 000 random settings, no signalling |
| 41 | [Projectiles and air drag](#41-projectiles-and-air-drag) | Six real balls thrown with quadratic drag (RK4), beside the same throw in a vacuum, with terminal speed and the range against launch angle | Vacuum range, time, height and landing speed; terminal speed; shorter range and lower best angle with drag; fourth-order convergence; energy lost equals work done by drag |
| 42 | [k-means clustering](#42-k-means-clustering) | Lloyd's algorithm step by step on five datasets, with nearest-centre regions, centre trails, the inertia per iteration and a tally of how often fresh starts find the best clustering | Inertia never rises, converged runs are fixed points, k-means++ beats random seeding, best inertia falls with k, the k = 1 case |
| 43 | [Turing patterns](#43-turing-patterns-reaction-and-diffusion) | Gray–Scott reaction–diffusion: dividing spots, mazes, coral, holes and turbulence from a few drops, with a clickable map of feed and kill rates that shades where the flat mixture is Turing-unstable | Bare dish is a fixed point, diffusion conserves food, uniform states and the saddle-node line, Turing growth only with unequal diffusion (formula and simulation), spots divide, mazes fill, symmetry kept |
| 44 | [Epidemics](#44-epidemics-sir-on-a-grid) | SIR on a grid of people with local and random contacts, against the mean-field curves; vaccination and the herd-immunity threshold | Final-size equation, mean-field peak and end, fully mixed simulation within 2 % of the mean field, local contacts slower and smaller, vaccination above and below the threshold, counts consistent |
| 45 | [The brachistochrone](#45-the-brachistochrone-fastest-way-down) | Beads race from A to B down a straight ramp, a circular arc, a drop, a curve you shape and the cycloid; then Huygens' tautochrone bowl beside a round one | Straight-ramp formula, the cycloid through B and its exact time, the cycloid beats every other curve, the tautochrone time from any height against a round bowl, no climbing above the start |
| 46 | [Polarised light](#46-polarised-light-polarisers-and-wave-plates) | The electric field of a beam drawn in 3D through polarisers and wave plates, with end-on views: Malus's law, three and many polarisers, quarter- and half-wave plates | Malus's law, crossed polarisers, the three-polariser eighth and N-step formula, quarter-wave plate makes circular light, half-wave plate rotates by 2θ, turning direction, no energy gain |
| 47 | [Rainbows](#47-rainbows-light-in-a-raindrop) | Rays traced through a drop with the colours split, the deviation curve with its turning point, and the sky they paint: primary, reversed secondary and Alexander's dark band, for water or glass | Bow angles against a brute-force search, red outside the primary and inside the secondary, the dark band, the sky brightest at the bow, Fresnel fractions summing to one, traced rays |
| 48 | [Mandelbrot and Julia sets](#48-the-mandelbrot-set-and-julia-sets) | Zoom and pan the Mandelbrot set, drawn progressively; click any c to see the orbit of 0 and its Julia set | Known members, the cardioid shortcut against iteration, bulb periods and the rabbit, the logistic-map link, the circle Julia set, the area ≈ 1.506 |
| 49 | [Rotating frames](#49-rotating-frames-coriolis-and-foucault) | A throw across a turning carousel seen from the ground and from the ride, with the aim needed to hit a friend; Foucault's pendulum at any latitude | Rotating-frame equations reproduce the rotated straight line, rightward deflection and Jacobi energy, Foucault against the exact solution, Ω sin φ precession, the aim on a carousel |
| 50 | [Boiling and the critical point](#50-boiling-and-the-critical-point) | A van der Waals gas squeezed in a cylinder: condensation at a flat pressure, Maxwell's equal areas, metastable states and the critical point | Critical inflection, tabulated boiling pressure and equal areas, the dome closing at the critical point, lever rule, ideal-gas limit |
| 51 | [Thin films](#51-thin-films-soap-bubbles-and-coated-lenses) | A draining soap film, Newton's rings and an antireflection coating in true colour, with the reflected spectrum at a probe | Fresnel limit, black film, quarter-wave peak and bound, perfect and MgF₂ coatings, blue shift with angle, Brewster's angle, colour white and black, Newton's ring radii |
| 52 | [Magnetic pendulum](#52-magnetic-pendulum-fractal-basins) | A damped pendulum over 2–6 magnets, with every start coloured by the magnet it ends on: fractal basin boundaries | Force is the gradient of the potential, energy kept without friction and only lost with it, settling next to a magnet, the basins' symmetry, dozens of boundary crossings on a short line |
| 53 | [Kapitza's pendulum](#53-kapitzas-pendulum-balanced-upside-down) | A pendulum held upside down by a fast-shaking pivot, with its effective potential, slow motion and parametric resonance | Floquet stability down and up, the a²ω² > 2gl threshold, the effective potential's minimum at the top, a full simulation upright above the threshold and falling below, Mathieu's first tongue |
| 54 | [AC circuits](#54-ac-circuits-rlc-resonance) | A driven series RLC circuit: current flow, traces with the switch-on transient, rotating phasors and the resonance curve | Resonance and phase, half-power points and Q, voltages summing round the loop with Q·V₀ on the capacitor, settling onto the steady state, free ringing |
| 55 | [Chladni figures](#55-chladni-figures-sand-on-a-singing-plate) | Sand on a vibrating square plate gathers on the nodal lines of the chosen standing wave | Standing waves and nodes, degenerate modes mixing two ways at one pitch, frequency growing as n² + m² |
| 56 | [Rutherford scattering](#56-rutherford-scattering-finding-the-nucleus) | Alpha particles fired at a nucleus or at Thomson's plum pudding, with the scattering-angle histogram filling on a log scale | Coulomb orbits, impact parameter and tan(θ/2) = d/2b, the 1/sin⁴(θ/2) cross-section, back-scattering as the nucleus's signature |
| 57 | [Lagrange points](#57-lagrange-points-and-trojan-asteroids) | The restricted three-body problem in the frame turning with a planet: a ring of asteroids, Trojans, horseshoes and the L1 neck, with zero-velocity curves | The five Lagrange points, Coriolis-held stability at L4 and L5 below Routh's limit, the Jacobi constant, tadpole and horseshoe orbits |
| 58 | [Pendulum waves](#58-pendulum-waves) | A row of pendulums tuned to make n₀, n₀ + 1, … swings per cycle, seen from the side and from above | Phase drift between independent oscillators, the row splitting into 2, 3, … lines and re-forming, the large-swing period from the elliptic integral K |
| 59 | [The photoelectric effect](#59-the-photoelectric-effect) | Photons striking a metal plate in a vacuum tube, electrons crossing against a retarding voltage, the I–V curve and Millikan's plot for six metals | Photons of energy hf, work functions and threshold wavelengths, K_max = hf − φ, stopping voltage, Planck's constant from the slope h/e |
| 60 | [Counting π with colliding blocks](#60-counting-π-with-colliding-blocks) | Two blocks and a wall with exact event-driven elastic collisions, a big counter and the phase-space circle | Momentum and energy conservation, phase space as a circle, reflections composing to rotations, Galperin's digits of π |
| 61 | [The driven pendulum](#61-the-driven-pendulum-road-to-chaos) | A damped pendulum under a periodic torque, its angle trace with once-a-cycle strobe dots, a progressive bifurcation diagram and the Poincaré section | Linear response, period doubling 1 → 2 → 4 → 8 at Taylor's drive strengths, the Feigenbaum cascade, sensitive dependence, strange attractors |
| 62 | [Tides](#62-tides-why-two-bulges) | The Earth turning inside its ocean, stretched by the Moon and Sun, with the tidal-force arrows and an equatorial town's tide over sixteen days | The tidal force's 2 : −1 stretch and 1/d³ fall-off, two high tides a lunar day, the Sun's 46% share, spring and neap tides |
| 63 | [Radioactive decay](#63-radioactive-decay-and-half-lives) | A grid of nuclei each decaying at random, with counted and predicted curves, and an optional A → B → C chain | Memoryless decay, half-lives and the exponential, √N fluctuations, Bateman's chain solution, the daughter's peak, secular equilibrium |
| 64 | [Diffusion-limited aggregation](#64-diffusion-limited-aggregation) | Random walkers sticking to a growing lattice cluster, coloured by arrival, with a live fractal-dimension fit | Tip screening and branching instability, mass–radius scaling N ∝ r^D with D ≈ 1.71, the effect of a sticking probability |
| 65 | [Why the sky is blue](#65-why-the-sky-is-blue-and-sunsets-are-red) | The whole sky computed by single Rayleigh scattering, colour by colour, with the Sun's colour and three spectra; play a sunset | Rayleigh's 1/λ⁴, air mass and the reddened Sun, the 1 + cos²θ phase function, why clouds are white |
| 66 | [Rolling down a slope](#66-rolling-down-a-slope) | A solid ball, a cylinder, a hollow ball, a hoop and an ice block race down one slope, with the energy split into motion, spin and heat | a = g sin θ / (1 + k), the finishing order and the √(1 + k) law, energy kept while rolling, the skid threshold, heat lost in a skid |
| 67 | [Why heat flows from hot to cold](#67-why-heat-flows-from-hot-to-cold) | Two Einstein solids pass quanta at random; the split of the energy against the counted distribution, with temperatures, entropy and an insulating wall | Ω = C(q + N − 1, q) against Pascal's rule, the likeliest split at equal temperatures, 1/T = dS/dq, random swaps settling into the counted distribution |
| 68 | [Atomic spectra: the lines of hydrogen](#68-atomic-spectra-the-lines-of-hydrogen) | Excited atoms cascade down Bohr's energy levels and each jump adds a line to a growing spectrum, for hydrogen, deuterium and one-electron helium and lithium ions | Rydberg's formula with the recoil-corrected constant, the measured hydrogen lines, the 13.6 eV ground state, Z² scaling and the 0.18 nm deuterium shift |
| 69 | [Compton scattering: light bouncing off electrons](#69-compton-scattering-light-bouncing-off-electrons) | Photons scatter off a free electron at Klein–Nishina angles; the counted pattern settles on the curve while the electron and photon energy spectra build up to the Compton edge | the wavelength shift λ_C(1 − cos θ), momentum conservation, the 477 keV edge of caesium-137, the Thomson limit, σ = 0.256 b at 662 keV, the sampled angles |
| 70 | [Fermions and bosons: how identical particles share energy](#70-fermions-and-bosons-how-identical-particles-share-energy) | Particles hop between equally spaced levels by Metropolis moves; the averaged occupation settles onto the Fermi–Dirac, Bose–Einstein or Boltzmann law with its chemical potential | sampled occupations against the exact fixed-N answer, Pauli exclusion, energy bookkeeping, the fitted μ, the high-temperature agreement of all three laws |
| 71 | [Stern–Gerlach: measuring a spin](#71-sterngerlach-measuring-a-spin) | Spin-½ atoms fly through up to three turned magnets; each passes spin-up along its axis and stops the rest, with live tallies against theory | the half-angle rule cos²(Δθ/2), collapse after each measurement, z–x–z bringing spin-down back, many small turns carrying the spin round, simulated proportions |
| 72 | [The spinning top: precession and nutation](#72-the-spinning-top-precession-and-nutation) | A heavy symmetric top precesses and nods; the tip's path in 3D and from above, between the turning-point tilts, as cusps, waves or loops | energy conservation, the nodding range against the effective-potential turning points, cusps when released at rest, the gyroscope formula M g l / I₃ω, the sleeping-top condition |
| 73 | [Transmission lines: echoes on a cable](#73-transmission-lines-echoes-on-a-cable) | Pulses, steps and sine waves on a two-section cable, drawn as forward and backward waves, reflecting at the generator, the join and the load | Γ = (R − Z)/(R + Z), a pulse keeping its shape and returning by Γ, the split at a join with power conserved, the settled resistor divider, the standing-wave ratio |
| 74 | [A grid of resistors: Kirchhoff's laws in two dimensions](#74-a-grid-of-resistors-kirchhoffs-laws-in-two-dimensions) | One amp through a square grid of 1 Ω resistors, drawn as flowing current over a wash of voltage; drag the two contacts, cut resistors at random | small circuits by hand, the endless-grid values ½, 2/π and 2 − 4/π, current conservation at every node, power I²R, cutting only raising the resistance |
| 75 | [Buffon's needle: measuring π by throwing needles](#75-buffons-needle-measuring-π-by-throwing-needles) | Needles dropped at random on a floor of lines, crossing ones highlighted, with the estimate of π against the number thrown and its ±2σ band | P = 2l/πd against the direct integral for short and long needles, the counting of crossings, the estimate inside its own error bar |

### 1. Wave interference

<img src="docs/media/wave.gif" alt="Two point sources interfering" width="320" align="right" />

The scalar wave equation `u_tt + γ(x) u_t = c² ∇²u` on a 360 × 240 grid, integrated with the
second-order leapfrog scheme. The experiments are a double slit, a single slit and two coherent
point sources. A damping "sponge" around the border absorbs outgoing waves, so the domain behaves as
if it were open. The intensity view averages `u²` over time, and a screen plot along the right edge
overlays the simulated fringes on the Fraunhofer prediction
`I(θ) ∝ cos²(πd sinθ/λ) · sinc²(πa sinθ/λ)`.

Leapfrog is stable only for Courant numbers `C = cΔt/Δx ≤ 1/√2` in 2D. The slider stops there, and
the tests show the solver blowing up just above it.

<br clear="right" />

![Wave simulation, double slit, dark theme](docs/media/wave.png)
![Wave simulation, time-averaged intensity, light theme](docs/media/wave-intensity.png)

### 2. Double pendulum

<img src="docs/media/double-pendulum.gif" alt="Double pendulum with trail" width="320" align="right" />

Two point masses on rigid rods. The Euler–Lagrange equations are solved explicitly for the angular
accelerations and integrated with classical RK4. A second, faint copy starts with θ₁ shifted by
δ₀ (1e-12 to 1e-2 rad). On a log plot their separation grows along a straight line, and the slope
estimates the largest Lyapunov exponent. Next to it, the energy error stays around 1e-9 of the energy
scale `(m₁+m₂)gℓ₁ + m₂gℓ₂`, which shows the divergence is chaos and not numerical error. The time step
is a slider, so you can watch RK4's `Δt⁴` error grow. Drag a bob to set the initial angles.

<br clear="right" />

![Double pendulum with divergence and energy-error plots](docs/media/double-pendulum.png)

### 3. 2D Ising model

<img src="docs/media/ising.gif" alt="Ising domains near the critical temperature" width="300" align="right" />

`H = −J Σ⟨ij⟩ sᵢsⱼ − h Σ sᵢ` on a periodic lattice (64², 128² or 256²), sampled with single-spin-flip
Metropolis. The ten possible acceptance probabilities are precomputed, and energy and magnetisation
are updated incrementally. Sweeps run in a **Web Worker** that hands back a transferred copy of the
spins once per animation frame, so the page stays at 60 fps even at 256² with 20 sweeps per frame.

The **temperature scan** (T = 1.0 → 3.5) measures ⟨|m|⟩, ⟨e⟩ and the susceptibility χ, and plots them
over Onsager's exact solution: `|m| = [1 − sinh⁻⁴(2J/kT)]^{1/8}`, and the internal energy with its
complete elliptic integral (computed with the arithmetic–geometric mean). The critical temperature
`Tc = 2/ln(1+√2) ≈ 2.269` shows up where |m| collapses and χ peaks.

<br clear="right" />

![Ising model with a finished temperature scan against Onsager](docs/media/ising.png)

### 4. Heat diffusion

`u_t = α ∇²u` with explicit Euler in conservative flux form: only pairs of neighbouring non-wall cells
exchange heat, and each exchange is equal and opposite. Every wall you draw, and the edge of the
domain, is therefore perfectly insulating, and in a closed box the total heat is conserved to rounding
error. The readout shows a relative change of order 1e-15 to 1e-14. Brushes paint insulating walls, hot and cold
reservoirs (Dirichlet cells) or heat. The scheme is stable for `r = αΔt/Δx² ≤ 1/4`; the solver refuses
larger values and the tests show the blow-up above it.

![Heat diffusion from a radiator past a partial wall to a cold window](docs/media/heat.png)

### 5. Lennard-Jones gas

Molecular dynamics of a 2D Lennard-Jones fluid in reduced units, with the potential truncated and
shifted at 2.5σ. Velocity Verlet, periodic boundaries with the minimum-image convention, and an O(N)
cell list that is tested against the O(N²) sum. The particles start on a square lattice. Collisions
quickly turn the speed histogram into the 2D Maxwell–Boltzmann distribution
`f(v) = (v/kT) exp(−v²/2kT)` at the measured kinetic temperature. The app also shows the virial
pressure, and you can switch between NVE and a Berendsen thermostat (NVT).

![Lennard-Jones gas with speed histogram and Maxwell–Boltzmann curve](docs/media/lennard-jones.png)

### 6. Optimizer race

SGD, heavy-ball momentum, RMSProp and Adam (with bias correction) descend the same surface from the
same start. The surfaces are an ill-conditioned rotated bowl (κ = 20), Rosenbrock's valley, Himmelblau's
four minima, a saddle with two wells, and Rastrigin. Click to choose the start point. You can scale the
learning rates, change β, add Gaussian gradient noise to imitate minibatches, and compare log-loss
curves. Trajectories are drawn incrementally on offscreen layers, so a long run costs the same per
frame as a short one.

![Optimizer trajectories on the Rosenbrock valley](docs/media/optimizers.png)

### 7. Fourier epicycles

<img src="docs/media/fourier.gif" alt="Epicycles tracing a heart" width="320" align="right" />

A closed curve `z(t) = x(t) + i y(t)` is resampled at 256 points equally spaced in arc length and
transformed with a DFT. Each coefficient becomes a rotating vector of length `|c_k|` and frequency `k`.
Pick a preset or **draw your own curve**, then change how many terms are kept. By Parseval's theorem the
relative RMS error of the truncated series is `√(Σ_omitted |c_k|² / Σ |c_k|²)`; the tests check that
this matches the measured error exactly.

<br clear="right" />

![Fourier epicycles tracing a star with 40 terms](docs/media/fourier.png)

### 8. Quantum tunnelling

<img src="docs/media/quantum-tunnelling.gif" alt="A wave packet splitting at a barrier" width="320" align="right" />

The time-dependent Schrödinger equation `i ψ_t = −½ ψ_xx + V(x) ψ` (ħ = m = 1) on 6144 grid points,
stepped with Crank–Nicolson: one tridiagonal solve per step, unconditionally stable and exactly unitary.
A Gaussian packet meets a rectangular barrier, a double barrier, a step or a square well. The
|ψ|² curve is coloured by the phase of ψ, so the de Broglie wavelength is visible as stripes.

Complex absorbing layers at both ends remove outgoing waves, and the probability they remove is
counted exactly (the scheme's norm loss per step is `2Δt Σ W|ψ̄|² Δx`), so transmitted + reflected +
remaining adds up to 1 to about 1e-13. The plot under the field shows the exact plane-wave T(E) from
transfer matrices, the packet's energy distribution, the predicted packet transmission
`∫ T(k²/2) |φ(k)|² dk` and, once the packet has scattered, the measured value. With two barriers the
resonant-tunnelling peaks appear, and a packet tuned to one builds up a quasi-bound state between them.
Click the plot to choose the packet energy.

<br clear="right" />

![Packet at a double-barrier resonance, with the transmission curve](docs/media/quantum-tunnelling.png)

### 9. Gravity and orbits

<img src="docs/media/orbits.gif" alt="Three bodies on the figure-eight orbit" width="320" align="right" />

Newtonian gravity (G = 1) for a few point masses, with four integrators to compare on the same
problem: explicit Euler, RK4, velocity Verlet and Yoshida's fourth-order symplectic composition. The
plot tracks the relative energy error on a log scale. Euler's planets spiral out, RK4's energy error
grows slowly but steadily, and the two symplectic methods keep it bounded for as long as you watch.

Scenarios: a Kepler orbit with adjustable eccentricity drawn against the exact ellipse; the
Chenciner–Montgomery figure-eight, where three equal masses share one curve; and a Trojan asteroid at
L4, shown in the frame co-rotating with its planet. Raise the planet's mass ratio past Routh's limit
μ ≈ 0.0385 and the tadpole orbit falls apart.

<br clear="right" />

![Trojan asteroid on a tadpole orbit around L4 in the co-rotating frame](docs/media/orbits.png)

### 10. Lorenz attractor

<img src="docs/media/lorenz.gif" alt="A cloud of points spreading over the Lorenz attractor" width="320" align="right" />

Lorenz's 1963 convection model `ẋ = σ(y − x), ẏ = x(ρ − z) − y, ż = xy − βz`, drawn in 3D (drag to
turn it). Up to 5000 points start in a ball as small as 1e-10 around one trajectory and are carried
along with RK4. On a log plot the cloud's size grows in a straight line, at the rate of the largest
Lyapunov exponent (λ ≈ 0.906, estimated live with Benettin's method), until it covers the whole
butterfly. Lower ρ below the Hopf value 24.74 and the cloud settles on the steady convection states
C±; below ρ = 1 everything decays to rest.

<br clear="right" />

![Lorenz attractor with a cloud of points stretched into a filament](docs/media/lorenz.png)

### 11. Coupled oscillators and FPUT

<img src="docs/media/coupled-oscillators.gif" alt="A plucked chain of masses and springs, with bars showing the energy in each normal mode" width="320" align="right" />

A chain of up to 64 masses joined by springs with energy `d²/2 + αd³/3 + βd⁴/4`, between two fixed
walls. Start it in one normal mode, pluck a mass (or click the chain), or launch a wave packet. Bars
show the energy in each normal mode. With linear springs the bars never move and packets of short
waves crawl at the group velocity cos(q/2). Turn on α and you get the 1953 Fermi–Pasta–Ulam–Tsingou
experiment: energy leaks out of mode 1 into higher modes, and then, instead of spreading evenly,
comes back. The page tracks the best return (98 % at t ≈ 10,170 for the original settings) and says
so when a bond is squeezed past the edge of the cubic potential.

<br clear="right" />

![Chain of 32 masses and the energy in its normal modes](docs/media/coupled-oscillators.png)

### 12. Random walks and diffusion

<img src="docs/media/random-walks.gif" alt="A cloud of random walkers drifting and spreading, with a histogram of positions" width="320" align="right" />

Up to 20,000 walkers start at one point and take independent steps: ±1 on a lattice, Gaussian, or
heavy-tailed Lévy flights. The page measures D = (⟨r²⟩ − ⟨x⟩²)/4t live (0.50 for Gaussian steps,
0.25 on the lattice), draws the predicted √(4Dt) circle and the Gaussian the histogram of x should
follow, and adds drift or reflecting walls. With Lévy flights the variance of a step is infinite,
the central limit theorem fails, and the median distance grows like t^(1/α) instead of t^(1/2).

<br clear="right" />

![Random walkers spreading, with the histogram of x on its Gaussian](docs/media/random-walks.png)

### 13. Quantum states and revivals

<img src="docs/media/quantum-states.gif" alt="A coherent state swinging in a harmonic well, coloured by phase" width="320" align="right" />

Exact time evolution in the harmonic oscillator and the infinite square well, by expanding the
state in energy eigenstates and turning their phases. Bars beside the levels show |cₙ|². In the
harmonic well a displaced ground state (a coherent state) swings like a classical mass without
spreading, and a squeezed state breathes at twice the frequency. In the box a wave packet dissolves
into interference and then reassembles exactly at t = 4π, a quantum revival, which the return
probability plot shows climbing back to 1.

<br clear="right" />

![A wave packet in an infinite square well, coloured by phase, with its level populations](docs/media/quantum-states.png)

### 14. Driven oscillator and resonance

<img src="docs/media/resonance.gif" alt="A mass on a spring driven near resonance, beside its resonance curve" width="320" align="right" />

A mass on a spring pushed by a force at frequency ω, with damping γ. The page measures the steady
amplitude and phase lag each drive period and puts the point on the resonance curve
A(ω) = F/√((ω₀² − ω²)² + γ²ω²): 3.000 at resonance for the defaults, lagging by exactly 90°. Change ω
and the start-up transient beats before settling. Add a stiffening x³ spring (the Duffing oscillator)
and press Sweep: the peak leans to the right, and the up and down sweeps jump at different frequencies.

<br clear="right" />

![Resonance curve with up and down sweeps of a Duffing oscillator showing hysteresis](docs/media/resonance.png)

### 15. Logistic map: the road to chaos

<img src="docs/media/logistic-map.gif" alt="A cobweb plot of the logistic map settling onto a cycle of four" width="320" align="right" />

`xₙ₊₁ = r xₙ (1 − xₙ)`, repeated. The bifurcation diagram is shaded by how often each value is visited,
with the Lyapunov exponent λ(r) underneath and a cobweb plot of the current r beside it. Click to pick
r, drag to zoom (the x range refits, so the self-similar copies inside the windows fill the frame).
The page finds the superstable parameters of the first ten doublings by Newton's method and shows
their ratio converging to the Feigenbaum constant 4.6692.

<br clear="right" />

![Bifurcation diagram of the logistic map with its Lyapunov exponent and a cobweb plot in the period-3 window](docs/media/logistic-map.png)

### 16. Electric fields and equipotentials

<img src="docs/media/electric-fields.gif" alt="Field lines of a dipole with a test charge moving between the charges" width="320" align="right" />

Point charges in the plane, with field lines traced along E (RK4, a number of lines proportional to
each charge), dashed equipotentials from marching squares and the potential as a red–blue map. Drag a
charge and everything redraws; click elsewhere to release a test charge, which moves under the force
with its energy ½v² + V conserved to about 10⁻⁷. Presets: dipole, like charges, +2/−1, quadrupole and
parallel plates.

<br clear="right" />

![Field lines and equipotentials of a +2 and a −1 charge](docs/media/electric-fields.png)

### 17. Charged particles in magnetic fields

<img src="docs/media/magnetic-fields.gif" alt="An ion and an electron gyrating and drifting together in crossed electric and magnetic fields" width="320" align="right" />

Ions (q/m = +1) and light negative particles (q/m = −4) in a uniform B out of the screen, with an
optional electric field and a B gradient. The Boris pusher keeps the speed exact in a pure magnetic
field (the readout shows a change of about 10⁻¹⁵). The first particle's guiding centre is tracked
across the periodic box, and its measured drift is compared with E/B, which reads 0.400 against 0.400,
and with the grad-B formula. Press and drag to launch a particle with that velocity.

<br clear="right" />

![Ions and electrons drifting in opposite directions in a magnetic field that grows downwards](docs/media/magnetic-fields.png)

### 18. Doppler effect and sonic booms

<img src="docs/media/doppler.gif" alt="Wavefronts bunching up ahead of a moving source" width="320" align="right" />

A source moving at Mach M emits circular wavefronts, each centred where it left. A draggable microphone
counts the wavefronts reaching it and plots the heard frequency against the Doppler formula at the
retarded time. In the app at M = 0.5 the two agree to three decimals. Past M = 1 the Mach cone appears
with sin α = 1/M, and the microphone flashes when the boom reaches it. An optional sound plays the
heard pitch.

<br clear="right" />

![The Mach cone of a supersonic source at M = 1.6](docs/media/doppler.png)

### 19. Hydrogen atom orbitals

<img src="docs/media/hydrogen.gif" alt="A rotating cloud of points sampled from a 4d hydrogen orbital" width="320" align="right" />

The exact eigenstates ψ_nlm of the electron in hydrogen, for n up to 5. The 3D view is a cloud of points
sampled from |ψ|²: the radius from the radial distribution r²R², the direction by rejection against
|Y_lm|², each point coloured by the sign of ψ. The slice view shows ψ itself on the x–z or x–y plane.
A side panel plots the radial probability with ⟨r⟩ marked, and the readouts give the orbital name,
the energy −13.6/n² eV and the radial and angular node counts. Out-of-range l and m are clamped as n
changes.

<br clear="right" />

![The 3d xz orbital as a point cloud with its radial probability](docs/media/hydrogen.png)

### 20. Fluid flow and vortex streets

<img src="docs/media/fluid-flow.gif" alt="A Kármán vortex street behind a cylinder, coloured by vorticity" width="320" align="right" />

A 300 × 100 wind tunnel solved with the lattice Boltzmann method: nine populations per cell stream
to their neighbours and relax towards equilibrium, which reproduces viscous flow with ν = (τ − ½)/3.
Pick a cylinder, a flat plate, a tilted wing or two cylinders, set the Reynolds number, and drag on the
tunnel to draw your own walls. A probe in the wake measures the shedding frequency as a Strouhal
number. In the app at Re = 120 it reads 0.20, against 0.17 for an unconfined cylinder; the walls block a
fifth of the tunnel, which raises it. Drag and lift coefficients come from momentum exchange at the
solid. The step is a single fused stream-and-collide pass over a precomputed gather table, about
1 ms for the whole tunnel.

<br clear="right" />

![Vortices shed from a cylinder at Re = 150](docs/media/fluid-flow.png)

### 21. Special relativity: spacetime diagrams

<img src="docs/media/relativity.gif" alt="The twin paradox on a spacetime diagram with light signals" width="320" align="right" />

A spacetime diagram with time up and light at 45°. A slider sets the observer's velocity, and the
whole diagram glides into that frame by an exact Lorentz boost. The hyperbolas of constant interval and
the light cone stay put. There are three scenes. In the twin paradox both twins send yearly flashes and
clocks run along a "now" line. A train is hit by lightning at both ends. A pole goes through a barn
that is shorter than it. In any scene you can click to place two events: the readout gives their
interval, whether it is timelike or spacelike, and the frame in which they are simultaneous or at the
same place.

<br clear="right" />

![The twin paradox seen from a frame moving at 0.3c](docs/media/relativity.png)

### 22. Synchronisation: the Kuramoto model

<img src="docs/media/synchronisation.gif" alt="Oscillators on a circle bunching into a synchronised cluster" width="320" align="right" />

Up to 2000 phase oscillators with Lorentzian, Gaussian or uniform natural frequencies, each pulled
towards the mean phase. The circle shows every oscillator, coloured by its natural frequency. Those
that have locked to the crowd sit on the inner ring and the drifting ones on the outer ring, and an
arrow shows the order parameter r e^{iψ}. Beside it, a plot of r against K shows the infinite-N theory
and where the simulation is. With "sweep" on, K rises slowly and falls again, so you can watch the
continuous transition at K_c = 2γ for a Lorentzian or the abrupt jump for a uniform spread.

<br clear="right" />

![A synchronised cluster at K = 2 with the theory curve r = √(1 − 2γ/K)](docs/media/synchronisation.png)

### 23. Percolation

<img src="docs/media/percolation.gif" alt="Clusters on a square lattice near the percolation threshold, with a histogram of thresholds" width="320" align="right" />

Site percolation on lattices of up to 256 × 256 sites, square or triangular. Every site keeps one random
number and is filled once p passes it, so sliding p only ever adds sites and you can watch clusters
merge. The cluster that connects top and bottom is highlighted. While the page runs it keeps sampling
fresh lattices with the Newman–Ziff method, and builds a histogram of spanning thresholds with the
fraction of lattices spanning at each p. At L = 64 a few thousand samples give 0.5925 ± 0.0004,
against 0.592746 from the literature. On the triangular lattice the samples centre on exactly ½.

<br clear="right" />

![The spanning cluster on a 256 × 256 lattice at p = 0.59](docs/media/percolation.png)

### 24. Diffraction and interference

<img src="docs/media/diffraction.gif" alt="A double-slit pattern changing colour and spacing as the laser wavelength sweeps from violet to red" width="320" align="right" />

Fraunhofer diffraction from a single slit, a double slit, a grating of up to 20 slits, a round hole or
a square hole. The aperture is a 512 × 512 grid of 10 µm cells, and one 2D FFT gives its far-field
pattern for every wavelength at once, because changing λ only rescales the angles. Laser light shows
one colour; white light adds 16 wavelengths, so a grating spreads its orders into spectra. A profile
across the centre is drawn over the textbook formula (sinc², cos², the grating array factor or the Airy
pattern), and the readouts give where the zeros and orders land on a screen 1 m away.

<br clear="right" />

![White light through an 8-slit grating: a white central peak and spectra on either side](docs/media/diffraction.png)

### 25. Black-body radiation

<img src="docs/media/blackbody.gif" alt="Photons streaming from a glowing cavity while their histogram builds the Planck curve" width="320" align="right" />

A cavity from 300 K to 30 000 K, with its glow coloured through the CIE colour-matching functions.
Photons leave through a small hole, each drawn exactly from the quantum distribution x²/(eˣ − 1)
(pick a term n with probability 1/n³ζ(3), then a gamma variate), and their energy-weighted histogram
builds Planck's curve. Readouts give Wien's peak, σT⁴, the visible, infrared and ultraviolet shares
and the mean photon energy, and you can overlay the classical Rayleigh–Jeans law or the Sun's spectrum.

<br clear="right" />

![The Sun's spectrum against the classical prediction, with the visible band in colour](docs/media/blackbody.png)

### 26. Lenses and refraction

<img src="docs/media/optics.gif" alt="White light fanning into colours through a glass prism" width="320" align="right" />

Rays traced exactly, not with the thin-lens shortcut: each one finds the next circle or line where the
glass changes, takes the normal there and applies Snell's law in vector form, reflecting totally when
no refracted ray exists. Four scenes: a converging or diverging thick lens with a parallel beam or a
point source, a prism, and a source under water. Readouts compare the lensmaker focal length with
what the rays do, measure spherical aberration and the colour spread from Cauchy dispersion, give the
image position and magnification, the prism's deviation against 2 asin(n sin A/2) − A, and how many
rays escape the water.

<br clear="right" />

![White light through a strongly curved lens: marginal rays and blue light focus first](docs/media/optics.png)

### 27. Spinning objects: the tennis racket theorem

<img src="docs/media/spinning.gif" alt="A T-handle spinning in free space and turning itself over" width="320" align="right" />

A T-handle, a book or a tennis racket spinning with no torque on it. Euler's equations for the angular
velocity and a quaternion for the orientation are advanced together with RK4, so energy and the
direction of L hold to about 1e-8. About the axes of largest and smallest moment the body wobbles;
about the intermediate axis it flips over and back, again and again (the Dzhanibekov effect). Beside
the body, the angular momentum seen from the body traces its path on the |L| sphere, and a plot shows
ω in the body frame. Readouts give the predicted growth rate or wobble period, the number of flips and
how often they come.

<br clear="right" />

![The T-handle mid-flip, with the path of L on the angular-momentum sphere](docs/media/spinning.png)

### 28. Heat engine: the Carnot cycle

<img src="docs/media/heat-engine.gif" alt="Gas particles in a cylinder while the piston moves through a Carnot cycle" width="320" align="right" />

A few hundred particles in a cylinder with a piston. They bounce off the walls, collide with each other
at random (conserving energy and momentum), and pick up or lose heat when they hit a floor that touches
a hot or a cold bath. The piston runs the four strokes of Carnot's cycle: isothermal and adiabatic
expansion, then isothermal and adiabatic compression. Measured pressure is plotted on log–log axes,
where the ideal cycle is a parallelogram of isotherms (slope −1) and adiabats (slope −2). Each cycle
reports the work done, the heat taken in and the efficiency, against the Carnot limit 1 − Tc/Th; a
faster piston loses efficiency.

<br clear="right" />

![The measured pressure–area loop over the ideal Carnot cycle](docs/media/heat-engine.png)

### 29. Electromagnetic induction: a falling magnet

<img src="docs/media/induction.gif" alt="A magnet sinking slowly down a copper tube, with the eddy currents above and below it coloured" width="320" align="right" />

A neodymium magnet falls through a coil or down a metal tube. Through the coil, Faraday's law gives a
voltage pulse as it enters and an opposite one as it leaves; close the circuit and the current brakes
the magnet (Lenz's law), with the lost mechanical energy shown next to the heat in the wire. Down a
copper or aluminium tube the eddy currents slow it to a terminal speed of a few centimetres a second,
which matches Mg/K for the long-tube drag K = 45σwμ0²m²/(1024a⁴); a plastic tube does nothing.

<br clear="right" />

![The two voltage pulses as the magnet falls through a coil](docs/media/induction.png)

### 30. Light and radio waves: Maxwell's equations

<img src="docs/media/em-waves.gif" alt="A plane wave passing through a glass lens and converging to a focus" width="320" align="right" />

Maxwell's equations on a 320 × 240 Yee grid, with glass, metal and an absorbing frame. Five set-ups: one
antenna, whose 2D wave falls off as 1/r; a phased array whose beam you steer with the phase step,
compared with the array factor; a parallel-plate waveguide that stops carrying the wave once it is
narrower than half a wavelength; a glass lens with its thick-lens focus marked; and a Faraday cage of
bars that blocks waves when the gaps are small.

<br clear="right" />

![A ten-antenna phased array steering its beam 30° upwards](docs/media/em-waves.png)

### 31. Spin resonance: Rabi, Ramsey and the echo

<img src="docs/media/spin.gif" alt="Spins fanning out round the equator of the Bloch sphere and refocusing in a spin echo" width="320" align="right" />

Forty-eight spins on the Bloch sphere, each with a slightly different detuning, driven by a resonant
field. Rabi oscillations are compared with Rabi's formula. Ramsey fringes are built up shot by shot
against the hard-pulse prediction. A Hahn spin echo fans the cloud out round the equator and refocuses it
at 2τ, with the echo height measured against e^(−2τ/T2). The sphere turns by dragging.

<br clear="right" />

![The spin echo: the ensemble's coherence collapsing and reviving](docs/media/spin.png)

### 32. Neural network: learning a boundary

<img src="docs/media/neural-network.gif" alt="The decision boundary of a small neural network curling into a spiral as it trains" width="320" align="right" />

A small neural network learns, live, to separate two classes of points: spirals, a circle in a ring,
XOR, or two moons. You choose the inputs (x, y, optionally x², y², xy), the depth, the width, the
activation, the learning rate and the weight decay. The decision boundary is drawn by marching squares,
and each hidden neuron appears in the network diagram as a tiny map of its own output. Training and test
loss are plotted side by side, so overfitting shows up as the two curves separating.

<br clear="right" />

![A two-layer network that has learned the two spirals, with each neuron's output map](docs/media/neural-network.png)

### 33. Black hole orbits: Schwarzschild geodesics

<img src="docs/media/black-hole.gif" alt="An orbit round a black hole precessing into a rosette, beside Newton's closed ellipse" width="320" align="right" />

Particles and light around a non-rotating black hole, from the geodesic equations of the
Schwarzschild metric:

- **Orbit a black hole:** a launch flies beside the same launch under Newton. The orbit precesses into a
  rosette, and inside r = 6GM/c² it falls in. The effective potential is plotted with the particle's E².
- **Bend light:** a fan of rays is bent by about 4GM/(bc²) and swallowed when b < 3√3. Each ray's bending
  is plotted against the weak-field formula.
- **Fall in:** a probe falls in, animated by either the distant clock, on which it freezes at the
  horizon, or its own clock.

<br clear="right" />

![Light rays bending round a black hole; those inside b = 3√3 are captured](docs/media/black-hole.png)

### 34. Sandpile: self-organised criticality

<img src="docs/media/sandpile.gif" alt="Avalanches flashing across a critical sandpile as grains are dropped" width="320" align="right" />

The Bak–Tang–Wiesenfeld model: a cell holding four grains topples, giving one to each neighbour. The
page has three experiments:

- **Drop grains:** the pile fills itself to the critical state, with mean height near 17/8. After that,
  each grain's avalanche flashes on the grid, and the log–log histogram of avalanche sizes is a power law
  with a fitted exponent.
- **One big pile:** up to 2¹⁸ grains are dropped on the centre and topple, frame by frame, into the
  familiar fractal.
- **The identity:** the zero element of the sandpile group.

<br clear="right" />

![2¹⁶ grains dropped on one cell, fully toppled](docs/media/sandpile.png)

### 35. Traffic jams from nowhere

<img src="docs/media/traffic.gif" alt="A space–time diagram of a ring road with jams drifting backwards" width="320" align="right" />

The Nagel–Schreckenberg model: cars on a ring road speed up, keep their distance, sometimes dawdle,
and move. Jams appear with no cause and roll backwards through the traffic, as leaning stripes in the
space–time diagram beside the ring. The flow–density curve for the chosen dawdling probability is
simulated live and drawn against the exact result for perfect drivers. One slow truck can be added.

<br clear="right" />

![The ring road and its space–time diagram, with a jam drifting backwards](docs/media/traffic.png)

### 36. Electrons in a crystal: energy bands

<img src="docs/media/bands.gif" alt="A Bloch wave travelling through a row of barriers beside the band diagram" width="320" align="right" />

A row of square barriers (the Kronig–Penney model) splits the free-electron parabola into bands and
gaps. The transfer matrix across one cell gives D(E) = ½ tr M, and a wave can travel only where
|D| ≤ 1. Drag through the energies to watch Bloch waves travel through the crystal, or die off by
the same factor every cell inside a gap. Set the number of electrons per cell to see why a
half-filled band makes a metal and a full one an insulator.

<br clear="right" />

![The crystal with a Bloch wave, and the band diagram with the Fermi level](docs/media/bands.png)

### 37. Markov chain Monte Carlo

<img src="docs/media/mcmc.gif" alt="Hamiltonian Monte Carlo trajectories filling in a banana-shaped distribution" width="320" align="right" />

How to sample a distribution known only point by point. A Metropolis random walk accepts or rejects
each step and slowly fills in the shape; Hamiltonian Monte Carlo gives the point momentum and lets it
roll along the distribution, so each proposal travels far and is still accepted. The page shows
rejected proposals, leapfrog trajectories, the trace of x and the effective sample size per 1000
steps, on a banana, a ring, a narrow correlated ridge and two separate modes.

<br clear="right" />

![HMC samples on the banana distribution, with the latest leapfrog trajectory](docs/media/mcmc.png)

### 38. Magnetic fields of currents

<img src="docs/media/currents.gif" alt="Field lines through a pair of Helmholtz coils, with dashes drifting along the field" width="320" align="right" />

The magnetic fields of steady currents, from the Biot–Savart law. Straight wires use the exact
μ0I/2πr; circular loops use the exact field in complete elliptic integrals, drawn in a cut along their
axis. Compare Helmholtz coils (uniform in the middle) with anti-Helmholtz coils (zero in the middle,
a magnetic trap) and a solenoid. Drag a probe to read the field, or drag a dashed loop anywhere: its
line integral ∮B·dl always equals the current it encloses.

<br clear="right" />

![Field lines through Helmholtz coils, with the field along the axis plotted below](docs/media/currents.png)

### 39. The sound of a drum

<img src="docs/media/drum.gif" alt="A struck circular drum skin ringing, beside the spectrum of its modes" width="320" align="right" />

A circular drum skin's normal modes are Bessel functions, with nodal diameters and circles. Click
anywhere on the drum to strike it: the velocity bump from the mallet is projected onto 65 modes,
the skin rings as their sum, and the sound is synthesised from the same modes. The spectrum shows
why a drum has no clear note: its overtones sit at 1.59, 2.14, 2.30… times the fundamental, not at
whole numbers. Hit the centre and only the round modes sound; use a soft, wide mallet and the high
overtones disappear.

<br clear="right" />

![A struck drum skin and the loudness of each of its modes](docs/media/drum.png)

### 40. Bell's theorem: entangled spins

<img src="docs/media/bell.gif" alt="Entangled pairs flying to two detectors that flash plus or minus one" width="320" align="right" />

A Bell test you can run. Pairs fly from a source to Alice and Bob, who each pick one of two
measurement angles at random for every pair and get +1 or −1. With entangled singlet pairs the
correlation follows −cos(a − b) and the CHSH value S settles near −2.83, tens of standard errors
beyond the limit of 2 that holds for any local hidden-variable theory. Switch to the hidden-variable
source and the correlation becomes straight lines, with S stuck at 2 for any angles.

<br clear="right" />

![The two detectors and the measured correlations on the quantum and classical curves](docs/media/bell.png)

### 41. Projectiles and air drag

<img src="docs/media/projectile.gif" alt="A baseball's lopsided path through the air beside the vacuum parabola" width="320" align="right" />

Throw a shot put, a baseball, a golf ball, a football, a ping-pong ball or a shuttlecock. Quadratic
drag, ½ρC_dAv², is integrated with RK4 and flown beside the same throw in a vacuum. The path in air
is lopsided, climbing shallowly and falling steeply. The range-against-angle plot shows the best angle
dropping below 45°, to about 40° for a fast baseball and 25° for a shuttlecock, which is stopped
almost dead by its terminal speed of 6 m/s.

<br clear="right" />

![A baseball's path in air and in a vacuum, with the range against launch angle](docs/media/projectile.png)

### 42. k-means clustering

<img src="docs/media/kmeans.gif" alt="k-means centres moving into five clusters of points" width="320" align="right" />

Lloyd's algorithm one iteration at a time: each point goes to its nearest centre, then each centre
moves to the mean of its points. The coloured cells show each centre's region, and trails show where
the centres travelled. From random starts it often converges to a local minimum, with two centres
sharing a blob. The page restarts automatically and keeps a tally against the best of 20 runs.
k-means++ seeding fixes most of those starts. Long, uneven or crescent-shaped clusters show what
k-means cannot do.

<br clear="right" />

![k-means on five blobs, stuck in a local minimum after a random start](docs/media/kmeans.png)

### 43. Turing patterns: reaction and diffusion

<img src="docs/media/turing.gif" alt="Spots of catalyst growing and dividing until they fill the dish" width="320" align="right" />

The Gray–Scott model: a food chemical fed in at rate F and a catalyst that eats it and is removed at
rate F + k, with the food diffusing twice as fast. From a few drops grow spots that divide, mazes,
coral, holes or never-settling turbulence, all with a spacing set by the equations. Drag on the dish
to add catalyst. A map of F against k marks each pattern, the curve where a flat mixture with catalyst
first exists, and the band where that mixture breaks into ripples by itself (Turing's instability).

<br clear="right" />

![Dividing spots filling the dish in the Gray–Scott model](docs/media/turing.png)

### 44. Epidemics: SIR on a grid

<img src="docs/media/epidemic.gif" alt="Patches of infection spreading and burning out across a grid of people" width="320" align="right" />

A town of people on a grid. Each day every infectious person makes four contacts, with a neighbour or
(with a chosen probability) with a random stranger, and recovers with a fixed daily chance. The daily
counts are plotted against the Kermack–McKendrick SIR curves. Local contacts make slow fronts and
smaller epidemics, a few strangers bring back the fast mean-field outbreak, and vaccinating past
1 − 1/R0 stops one before it starts. Click to infect people.

<br clear="right" />

![An epidemic spreading from a few seeds across the grid](docs/media/epidemic.png)

### 45. The brachistochrone: fastest way down

<img src="docs/media/brachistochrone.gif" alt="Five beads racing from A to B down different curves; the cycloid wins" width="320" align="right" />

Bernoulli's 1696 puzzle: which frictionless slide gets a bead from A to B fastest? Five beads race down
a straight ramp, a circular arc, a drop-then-run, a Bézier curve you shape by dragging its handles, and
the cycloid, which always wins. Its time is computed exactly as θ√(r/g). A second view puts beads at
four heights in a cycloid bowl, where they all reach the bottom together (Huygens' tautochrone), next
to a round bowl where they don't.

<br clear="right" />

![The race from A to B, with the cycloid in the lead](docs/media/brachistochrone.png)

### 46. Polarised light: polarisers and wave plates

<img src="docs/media/polarisation.gif" alt="A light wave turned from linear to circular by a quarter-wave plate" width="320" align="right" />

The electric field of a light beam is drawn in perspective as it passes polarisers and wave plates,
with an end-on view after each element. Unpolarised light loses half at the first polariser. The page
covers Malus's law, the third polariser that lets light through two crossed ones, and forty small steps
that turn the light by 90° almost for free. A quarter-wave plate turns linear light circular or
elliptical, and a half-wave plate rotates it. It uses Jones calculus throughout.

<br clear="right" />

![A quarter-wave plate turning linear light circular, with end-on views](docs/media/polarisation.png)

### 47. Rainbows: light in a raindrop

<img src="docs/media/rainbow.gif" alt="Sunlight split into colours inside a raindrop, and the rainbow it makes in the sky" width="320" align="right" />

Descartes' rainbow. Rays enter a drop at every height and leave after one or two internal reflections.
Near one special ray the exit angle stops changing, so light piles up there: 42° from the antisolar
point for one reflection and 51° for two. A second panel paints the sky with your back to the Sun,
adding up rays for twelve wavelengths with Fresnel weights. It shows red outside the primary, the
reversed secondary, and the darker band between them. Lower the Sun for a full half circle, or switch
to glass beads for a 21° bow.

<br clear="right" />

![Rays through a raindrop beside the primary and secondary bows in the sky](docs/media/rainbow.png)

### 48. The Mandelbrot set and Julia sets

<img src="docs/media/mandelbrot.gif" alt="The Mandelbrot set beside the Julia set of Douady's rabbit" width="320" align="right" />

Iterate z ↦ z² + c from 0. The Mandelbrot set is the set of c for which the orbit stays bounded, and
points outside it are coloured by smoothed escape time. Scroll to zoom and drag to pan. The picture is
drawn in a rough pass and then a sharp one, a few rows per frame, so it stays smooth a million times
deep. Clicking a point draws the orbit of 0 for that c and its Julia set: connected for c inside, dust
outside. The bulbs' periods, and the logistic map on the real axis, come out of the same iteration.

<br clear="right" />

![Seahorse valley in the Mandelbrot set](docs/media/mandelbrot.png)

### 49. Rotating frames: Coriolis and Foucault

<img src="docs/media/coriolis.gif" alt="A ball thrown across a turning carousel: straight from the ground, curved from the ride" width="320" align="right" />

A ball thrown across a turning carousel is drawn twice. From the ground it flies straight while the
carousel turns under it; from the ride the same path curves to the right, pushed by the Coriolis and
centrifugal forces. The page works out how far round the rim it lands and the aim that would reach
the friend opposite. A second view puts Foucault's pendulum at any latitude, its swing turning at
Ω sin φ: about 11° an hour in Paris, once a sidereal day at the pole, not at all at the equator.

<br clear="right" />

![The same throw seen from the ground and from the carousel](docs/media/coriolis.png)

### 50. Boiling and the critical point

<img src="docs/media/vdw.gif" alt="A van der Waals gas squeezed until it condenses, on the pressure–volume diagram" width="320" align="right" />

A gas in a cylinder is squeezed and released. On the pressure–volume diagram its van der Waals
isotherm has a loop below the critical temperature; the real fluid skips it, boiling at the flat
pressure that Maxwell's rule fixes by equal areas, shaded above and below. The cylinder shows the
liquid layer growing by the lever rule, and the phase diagram shows the boiling curve ending at the
critical point. Above it, liquid and gas are one fluid and the squeeze is smooth.

<br clear="right" />

![Maxwell's equal areas on a van der Waals isotherm](docs/media/vdw.png)

### 51. Thin films: soap bubbles and coated lenses

<img src="docs/media/thin-films.gif" alt="A vertical soap film draining through bands of interference colour" width="320" align="right" />

A vertical soap film drains into a wedge, and its bands of colour slide down until the top turns
black. The colours are computed, not painted: the exact Airy reflectance for both polarisations is
integrated against the CIE colour-matching functions under daylight and converted to sRGB. A probe
shows the reflected spectrum anywhere on the film. The same physics makes Newton's rings under a
lens and the faint purple of a magnesium fluoride lens coating.

<br clear="right" />

![A soap film's interference colours and the spectrum at one point](docs/media/thin-films.png)

### 52. Magnetic pendulum: fractal basins

<img src="docs/media/magnetic-pendulum.gif" alt="A pendulum's trail over three magnets, on a map of fractal basins" width="320" align="right" />

An iron bob swings over a few magnets until friction stops it over one. Every pixel of the map is a
start, coloured by the magnet it ends on and shaded by how long it wandered; the map is filled in
progressively, coarse to fine, a few thousand starts a frame. Near the magnets the basins are smooth;
further out they braid into fractal stripes where a nudge changes the ending. Click to release the
bob anywhere and watch it follow the same integrator the map uses.

<br clear="right" />

![The basins of three magnets](docs/media/magnetic-pendulum.png)

### 53. Kapitza's pendulum: balanced upside down

<img src="docs/media/kapitza.gif" alt="An upside-down pendulum held up by a shaking pivot, in slow motion" width="320" align="right" />

Shake a pendulum's pivot fast enough and it stands on its head. The page integrates the full
equation with the pivot's acceleration, draws the averaged effective potential the slow swing feels,
and decides stability exactly from the Floquet multipliers over one shaking period. Slow motion shows
the trick; dropping the frequency below about 16 Hz lets it topple, and shaking a hanging pendulum at
twice its natural frequency pumps it up by parametric resonance.

<br clear="right" />

![The inverted pendulum with its effective potential and angle trace](docs/media/kapitza.png)

### 54. AC circuits: RLC resonance

<img src="docs/media/rlc.gif" alt="A driven RLC circuit with its traces, phasors and resonance curve" width="320" align="right" />

A resistor, coil and capacitor in series, driven by an alternating source. The circuit is integrated
from switch-on, so the transient rings and beats before the steady state takes over; charges flow
round the wire and the capacitor's plates fill and empty. Rotating phasors show V_R, V_L and V_C adding
head to tail to the source, and the resonance curve marks the drive frequency and the half-power band.

<br clear="right" />

![The circuit, its phasors, traces and resonance curve](docs/media/rlc.png)

### 55. Chladni figures: sand on a singing plate

<img src="docs/media/chladni.gif" alt="Sand gathering on the nodal lines of a vibrating square plate" width="320" align="right" />

Nine thousand grains on a square plate. Each grain hops a random distance in proportion to how hard the
plate moves beneath it, so the sand can only come to rest on the nodal lines. The modes are the
Rayleigh–Ritz sums cos nπx cos mπy ± cos mπx cos nπy, so two figures share each pitch; faint colour
shows where the plate moves up and down.

<br clear="right" />

![Sand drawing the (5, 2) Chladni figure](docs/media/chladni.png)

### 56. Rutherford scattering: finding the nucleus

<img src="docs/media/rutherford.gif" alt="Alpha particles swinging round a gold nucleus, a few bouncing back" width="320" align="right" />

A beam of alpha particles meets a gold nucleus. Each one is integrated through the Coulomb field, and
its final angle is read off the conserved Laplace–Runge–Lenz vector as it leaves the view, so the
histogram of scattering angles fills along Rutherford's 1/sin⁴(θ/2) curve across several powers of ten.
Switch to Thomson's plum pudding and the same charge, spread out, turns nothing back.

<br clear="right" />

![The beam scattering off a gold nucleus, and the angle histogram on Rutherford's curve](docs/media/rutherford.png)

### 57. Lagrange points and Trojan asteroids

<img src="docs/media/lagrange.gif" alt="A horseshoe orbit and a tadpole orbit round L4, in the frame turning with the planet" width="320" align="right" />

A planet circles a star and small bodies move in their combined pull, seen in the frame that turns
with the planet. The background shades the effective potential and draws its zero-velocity curves at
the levels of L1, L2 and L3. A ring of asteroids is cleared from the planet's lane except for the
Trojan swarms at L4 and L5, which scatter once the mass ratio passes Routh's limit. Click to drop a
body anywhere, or watch the same motion from the stars.

<br clear="right" />

![A ring of asteroids cleared by a Jupiter-mass planet](docs/media/lagrange.png)

### 58. Pendulum waves

<img src="docs/media/pendulum-wave.gif" alt="A row of pendulums rippling through wave patterns" width="320" align="right" />

Fifteen pendulums whose lengths are tuned so that each makes one more swing per cycle than the last.
Released together, they roll through a travelling wave, split into two, three and more lines, look
random, and fall back into line after one cycle. Each is integrated with the full sin θ equation, so
wide swings slow down by 2K(sin θ₀/2)/π, computed with the arithmetic–geometric mean; since all slow
by the same factor, the line still re-forms, later.

<br clear="right" />

![The pendulums from the side and from above](docs/media/pendulum-wave.png)

### 59. The photoelectric effect

<img src="docs/media/photoelectric.gif" alt="Ultraviolet photons knocking electrons out of a sodium plate" width="320" align="right" />

A lamp shines on a metal plate in a vacuum tube. Each photon that carries more than the metal's work
function frees an electron, which crosses the gap against or with the collector voltage; a simulated
ammeter counts arrivals. Below, the current against voltage drops to zero at the stopping voltage
hf − φ, and Millikan's plot of stopping voltage against frequency gives parallel lines of slope h/e for
six metals. Red light frees nothing from zinc however bright it is.

<br clear="right" />

![The tube, its I–V curve and Millikan's lines](docs/media/photoelectric.png)

### 60. Counting π with colliding blocks

<img src="docs/media/pi-blocks.gif" alt="A small block rattling between a wall and a heavy block, with the collision counter" width="320" align="right" />

A big block slides into a small one resting near a wall, on a frictionless floor with perfectly elastic
collisions. With a mass ratio of 100^(k−1) the collisions number the first k digits of π: 3, 31, 314,
up to 314,159 for ten billion to one. Collisions are handled exactly, event by event. The phase-space
plot in √m·v coordinates shows why: energy is a circle, each pair of bounces turns the state by 2θ with
tan θ = √(m₁/m₂), and the bouncing stops once a half-turn is used up.

<br clear="right" />

![The blocks after 29 collisions and the zigzag across the energy circle](docs/media/pi-blocks.png)

### 61. The driven pendulum: road to chaos

<img src="docs/media/driven-pendulum.gif" alt="A driven pendulum swinging with period two, its trace and bifurcation diagram" width="320" align="right" />

A damped pendulum pushed by a torque γω₀² cos ωt, with Taylor's ω₀ = 1.5ω and β = ω₀/4 so that the
drive strength γ is the only knob. The angle trace marks the pendulum once per drive cycle; below, a
bifurcation diagram for γ from 1.03 to 1.10 fills in column by column, showing the period doubling
1 → 2 → 4 → 8 and the smear of chaos, and the Poincaré section of the current drive turns from a few
dots into a folded strange attractor.

<br clear="right" />

![The chaotic pendulum, its bifurcation diagram and strange attractor](docs/media/driven-pendulum.png)

### 62. Tides: why two bulges

<img src="docs/media/tides.gif" alt="The Earth turning inside its tidally stretched ocean as the Moon moves round" width="320" align="right" />

Seen from above the pole, the Earth turns inside an ocean stretched into two bulges by the Moon and the
Sun, drawn with the tidal-force arrows on a ring around it. An equatorial town fixed to the Earth meets
high water about every 12 hours 25 minutes; its tide is plotted over sixteen days, swelling into spring
tides at new and full moon and shrinking to neaps at the quarters. Switch the Moon or the Sun off to
see each one's share. It is the equilibrium tide: the forcing, not the ocean's real response.

<br clear="right" />

![The stretched ocean and the town's tide through spring and neap](docs/media/tides.png)

### 63. Radioactive decay and half-lives

<img src="docs/media/decay.gif" alt="A grid of nuclei winking out at random" width="320" align="right" />

Every square is a nucleus with a fixed chance of decaying each moment and no memory of its age. The
counted populations are plotted against N₀e^(−λt), wandering by about √N, and a measured activity is
compared with λN. Turn on the chain A → B → C and the daughter builds up, peaks where Bateman's solution
says, and fades; with a long-lived parent it settles into secular equilibrium.

<br clear="right" />

![A decay chain: parent, daughter and stable end product against Bateman's curves](docs/media/decay.png)

### 64. Diffusion-limited aggregation

<img src="docs/media/dla.gif" alt="A branching fractal cluster growing from its seed" width="320" align="right" />

Walkers released on a circle random-walk on a lattice until they touch the cluster and freeze. Tips
catch walkers before they can reach the fjords, so the cluster branches like frost or lightning; the
view zooms out as it grows and colours each particle by when it arrived. A mass–radius fit gives the
fractal dimension, settling near 1.7, and a lower chance of sticking thickens the arms.

<br clear="right" />

![A twelve-thousand-particle aggregate](docs/media/dla.png)

### 65. Why the sky is blue and sunsets are red

<img src="docs/media/sky.gif" alt="A computed sky panorama with the Sun low over the horizon" width="320" align="right" />

A panorama of the whole sky, from directly away from the Sun round to it and up to the zenith, each
point computed by single Rayleigh scattering in a flat atmosphere and turned into a colour with the
CIE colour-matching functions. Spectra show sunlight above the air, the Sun from the ground and the sky
overhead. Lower the Sun and it reddens as it crosses up to 38 times as much air; switch to scattering
that is the same for every colour and the sky turns white; pile on more air and the noon sky pales.

<br clear="right" />

![The sky with the Sun four degrees up](docs/media/sky.png)

### 66. Rolling down a slope

<img src="docs/media/rolling.gif" alt="A ball, a cylinder, a hollow ball, a hoop and a block racing down a slope" width="320" align="right" />

Five bodies released together down the same slope: a solid ball, a solid cylinder, a hollow ball, a
hoop and a frictionless ice block. Mass and radius cancel, so only how the mass is spread out decides
the race, and the times go as √(1 + k) with I = k m r². Bars show where the released energy goes:
into moving along, into spinning, and, when the slope is too steep or slippery for friction to spin a
body up, into heat in the skid. Bodies that skid all arrive together, whatever their shape.

<br clear="right" />

![Some bodies skidding on a 40° slope](docs/media/rolling.png)

### 67. Why heat flows from hot to cold

<img src="docs/media/entropy.gif" alt="Two grids of oscillators, one hot and one cold, sharing quanta until they match" width="320" align="right" />

Two Einstein solids, each a grid of quantum oscillators holding whole quanta of energy. At every step
an oscillator hands a quantum to another picked at random, as likely one way as back. Start with all
the energy in one solid and it still flows into the other and stays shared, because the split with
the most arrangements, Ω_A Ω_B, wins overwhelmingly. The plot follows the energy in A against the
likeliest split and its spread, with the counted distribution beside it; readouts give both
temperatures, the entropy S = k ln Ω and the chance of all the energy returning. Small solids
fluctuate; an insulating wall stops the flow.

<br clear="right" />

![Energy shared between a hot and a cold solid](docs/media/entropy.png)

### 68. Atomic spectra: the lines of hydrogen

<img src="docs/media/spectra.gif" alt="An energy-level ladder with an electron dropping between levels, above a spectrum building up sharp coloured lines" width="320" align="right" />

Atoms are kicked up to a random level and fall back down step by step, each jump giving off a photon
whose wavelength follows from Rydberg's formula, 1/λ = R Z² (1/m² − 1/n²), with R corrected for the
recoil of the nucleus. The spectrum fills in as it goes: the four visible Balmer lines of hydrogen,
the ultraviolet Lyman series and the infrared Paschen and beyond, each crowding towards its series
limit. Switch to deuterium for the 0.18 nm shift that revealed it, or to He⁺ and Li²⁺ for levels Z²
times deeper. Each lower level is picked with equal odds, so line brightness is only a rough guide;
the wavelengths are exact (vacuum).

<br clear="right" />

![Hydrogen's energy levels above its spectrum, with the four visible Balmer lines](docs/media/spectra.png)

### 69. Compton scattering: light bouncing off electrons

<img src="docs/media/compton.gif" alt="Photons flying off a central electron in all directions around an egg-shaped curve, with recoiling electrons" width="320" align="right" />

Photons of a chosen energy hit a free electron at rest and bounce off at random angles drawn from
the Klein–Nishina formula. Conserving energy and momentum fixes what each one keeps,
E' = E / (1 + (E/mₑc²)(1 − cos θ)), so its wavelength grows by λ_C(1 − cos θ). The scene traces
dσ/dΩ around the electron and the counted photons settle onto it; below, the energy spectrum of the
recoil electrons climbs to the Compton edge seen in every gamma-ray detector. Soft X-rays scatter
the classical Thomson way, as much back as forwards; MeV gamma rays mostly glance forwards.

<br clear="right" />

![Photons scattering off an electron at 662 keV, with the electron spectrum and its Compton edge](docs/media/compton.png)

### 70. Fermions and bosons: how identical particles share energy

<img src="docs/media/fermions-bosons.gif" alt="Particles on a ladder of energy levels hopping up and down, beside bars of the average occupation and a Fermi–Dirac curve" width="320" align="right" />

A fixed number of particles share 24 equally spaced energy levels and swap heat at random by
Metropolis moves over occupation patterns. Fermions are limited to one per level, bosons are not,
and classical particles count every way of assigning them. The averaged occupation of each level
settles onto the Fermi–Dirac, Bose–Einstein or Boltzmann law, drawn with its chemical potential μ:
cold fermions fill a sharp Fermi sea, cold bosons crowd the lowest level, and hot sparse gases of all
three agree. N is fixed, so with few particles the averages differ a little from the grand-canonical
curves; the tests compare them with the exact fixed-N answer.

<br clear="right" />

![Fermions filling a Fermi sea, with the averaged occupation against the Fermi–Dirac law](docs/media/fermions-bosons.png)

### 71. Stern–Gerlach: measuring a spin

<img src="docs/media/stern-gerlach.gif" alt="A beam of atoms through three magnets, each sending some atoms down a side beam to a stopper" width="320" align="right" />

Atoms from an unpolarised oven pass up to three Stern–Gerlach magnets, each turned by its own
angle. A magnet passes the atoms it finds spin-up along its axis and turns the rest aside to a
stopper; tallies at each stopper and at the end compare with cos²(Δθ/2) chained along the row.
z then z stops nothing at the second magnet, z then x then z brings spin-down atoms back, and z then
−z passes none until a magnet in between is turned halfway. Every atom is counted the same time after
leaving the oven, so atoms still in flight do not bias the far tallies.

<br clear="right" />

![Atoms through magnets at 0°, 90° and 0°, with tallies near a half, a quarter and two eighths](docs/media/stern-gerlach.png)

### 72. The spinning top: precession and nutation

<img src="docs/media/top.gif" alt="A tilted spinning top whose tip traces loops round a circle, shown in 3D and from above" width="320" align="right" />

A heavy symmetric top on a fixed point, with Euler's angles and the two conserved angular momenta
p_φ and p₃ reducing the motion to one equation for the tilt, integrated with Runge–Kutta. The axis
precesses, close to the gyroscope formula M g l / I₃ω for a fast top, and nods between the two tilts
where the energy meets the effective potential, drawn dashed in the view from above. Released at rest
the tip draws cusps, pushed along it draws waves, pushed backwards loops. Readouts give the tilt, the
precession rate now and on average, and whether the spin is fast enough to sleep upright.

<br clear="right" />

![A top released at rest, its tip drawing cusps between two tilts](docs/media/top.png)

### 73. Transmission lines: echoes on a cable

<img src="docs/media/transmission-line.gif" alt="A pulse running along a two-section cable and reflecting from the join and the open end" width="320" align="right" />

A lossless cable in two sections, 50 Ω and a chosen impedance, fed by a generator with its own
resistance and ended by a resistor, an open end or a short. The line is stepped exactly as a forward
and a backward wave moving one cell per step, scattering at every change of impedance by
Γ = (R − Z)/(R + Z). Pulses come back upright from an open end and inverted from a short; a matched
load swallows them. A sine wave builds a standing wave in the ratio VSWR, and a switched-on battery
climbs in stairs to the plain resistor divider.

<br clear="right" />

![A sine wave on a mismatched cable: forward and backward waves and the standing-wave envelope](docs/media/transmission-line.png)

### 74. A grid of resistors: Kirchhoff's laws in two dimensions

<img src="docs/media/resistor-grid.gif" alt="Current flowing as moving dashes through a square grid of resistors between two contacts" width="320" align="right" />

A square grid of identical 1 Ω resistors, with one amp fed in at A and taken out at B. Kirchhoff's
current law turns into the discrete Laplace equation for the node voltages, solved by conjugate
gradients; the voltage at A is the resistance. Current is drawn as dashes flowing from high voltage to
low, faster and thicker where there is more, over a wash of the voltage. Drag A and B to compare with
the endless-grid answers (½ Ω between neighbours, 2/π across a square, 2 − 4/π two apart) and cut
resistors at random to watch the current crowd into the remaining paths until A and B disconnect.

<br clear="right" />

![Current through a grid with a quarter of its resistors removed](docs/media/resistor-grid.png)

### 75. Buffon's needle: measuring π by throwing needles

<img src="docs/media/buffon.gif" alt="Needles landing on a floor of parallel lines, those across a line highlighted" width="320" align="right" />

Needles of a chosen length fall at random on a floor of parallel lines. For a needle no longer than
the gap the chance of crossing is 2l/πd, and for any length the average number of lines crossed is
2l/πd, so counting crossings measures π. Below the floor, the estimate is plotted against the number
of needles on a log scale with its ±2 standard-error band, shrinking like 1/√n: the slow, sure
convergence of every Monte Carlo method. Each needle is painted once into one of two layers, so even
two thousand needles a second stay smooth.

<br clear="right" />

![Needles on a floor of lines and the estimate of π converging](docs/media/buffon.png)

## Features

- **Shareable state.** Each simulation declares typed parameter specs (number with range and step,
  boolean, enum). The query string is parsed and clamped against the spec, and only non-default values
  are written back. The address bar is always a link to what you are looking at, and a hand-edited link
  cannot push a solver outside its stable range.
- **Guided experiments.** Every simulation has a "Try this" list of three or four configurations
  worth seeing (a resonance, a stability limit, a phase transition), each with one line on what to
  look for. They are ordinary links, so the browser's Back button returns to where you were.
- **Related simulations.** Each page ends with hand-picked links to two or three others that share
  physics or numerics (the heat equation and random walkers, the double pendulum and the Lorenz
  attractor), each with one line on what connects them.
- **Embeddable.** Every page has an "Embed this simulation" box with an `<iframe>` snippet for the
  current settings. With `?embed=1` the page drops the site header, explanations and experiments and
  keeps the simulation, its controls and an "Open full page" link.
- **Works offline and installs as an app.** A service worker generated at build time precaches every
  page and asset (about 1 MB), so after one visit the whole site runs without a network. Pages are
  fetched network-first, so a new deploy shows up as soon as you are back online.
- **Play, pause, reset, copy link, save image, full screen** on every page, with `Space`, `R` and `F` shortcuts
  that are ignored while you are typing in a control. Full screen keeps the parameter panel, for projectors.
  Save image keeps every picture on the page together (a scene with its spectrum or plots), laid out as on screen.
- **Sleeps out of view.** A simulation scrolled right off screen (while you read the text below it on a phone,
  or an embed further down a page) stops drawing and carries on when it comes back.
- **60 fps**: grid fields are written straight into `ImageData` through packed RGBA lookup tables, the
  animation loop only steps while running, paused pages cost nothing, and gallery thumbnails only animate
  while visible.
- **Keyboard and screen-reader friendly**: native range/select/checkbox controls with labels and value
  text, visible focus rings, a skip link, and `prefers-reduced-motion` support (simulations start paused
  and thumbnails show a still). Pictures that respond to the mouse also take the keyboard: focus the
  picture, move a pointer with the arrow keys, press Enter to click and G to pick up and put down.
- **Small downloads**: every equation is rendered to HTML by KaTeX at build time, so the 260 kB KaTeX
  library is never sent to the browser. A simulation page loads about 55 kB of gzipped JavaScript.
- **Light and dark themes** (OS default, persisted toggle). Canvases read their palette from CSS
  custom properties.
- **Responsive** layout: the parameter panel moves below the canvas on narrow screens.

![Gallery, light theme](docs/media/gallery-light.png)

## Project structure

```
src/
  physics/            Pure numerical cores, no DOM: tested directly by Vitest
    wave.ts           leapfrog solver, sponge, slits, sources, discrete energy, Fraunhofer
    ode.ts            allocation-free RK4
    pendulum.ts       double-pendulum equations of motion, energies, normal modes
    ising.ts          Metropolis lattice, Onsager exact solution, elliptic K via AGM
    grayscott.ts      Gray–Scott reaction–diffusion, uniform states, Turing growth rates
    heat.ts           conservative FTCS, walls and reservoirs, presets
    lj.ts             Lennard-Jones MD: Verlet, cell list, thermostat, Maxwell-Boltzmann
    optim.ts          loss surfaces, SGD / momentum / RMSProp / Adam
    epidemic.ts       SIR: mean-field equations, final size, agent model on a grid
    fourier.ts        arc-length resampling, DFT, epicycles, Parseval error
    quantum.ts        Crank–Nicolson Schrödinger solver, absorbing layers, transfer-matrix T(E)
    drum.ts           circular-membrane modes: Bessel functions and zeros, strikes, projection
    kmeans.ts         k-means: Lloyd's algorithm, random and k-means++ seeding, datasets
    polarisation.ts   Jones calculus: polarisers, wave plates, Stokes parameters, ellipse
    projectile.ts     projectiles with quadratic drag (RK4), terminal speed, best launch angle
    bell.ts           Bell/CHSH tests: singlet pairs, a local hidden-variable model, tallies
    biot.ts           Biot–Savart fields of wires and loops (elliptic integrals), Ampère's law, field lines
    brachistochrone.ts  beads on polylines (exact per piece), cycloid, tautochrone
    mcmc.ts           Metropolis and Hamiltonian Monte Carlo, leapfrog, effective sample size
    bands.ts          Kronig–Penney bands, Bloch waves, gaps and the Fermi level
    orbits.ts         N-body gravity; Euler, RK4, leapfrog and Yoshida; Kepler, figure-eight, Trojans
    lorenz.ts         Lorenz system, point clouds, fixed points, Hopf value, Lyapunov exponent
    chain.ts          FPUT chain: velocity Verlet, normal modes, mode energies, wave packets
    walk.ts           random walkers: lattice, Gaussian and Lévy steps, drift, walls, histograms
    eigen.ts          eigenstate expansions for the harmonic oscillator and the infinite well
    driven.ts         driven damped (Duffing) oscillator, steady-state measurement, sweeps
    logistic.ts       logistic map: orbits, periods, Lyapunov exponent, superstable cycles, bifurcation density
    electro.ts        point-charge fields and potentials, Gauss flux, field-line tracing, marching squares
    lorentz.ts        Boris pusher for the Lorentz force, Larmor radius, cyclotron period, E × B and grad-B drifts
    doppler.ts        moving-source wavefronts, arrival times, retarded time, Doppler formula, Mach angle
    hydrogen.ts       hydrogen eigenstates: Laguerre radial functions, real spherical harmonics, |ψ|² sampling
    lbm.ts            lattice Boltzmann D2Q9: fused stream and collide, bounce-back and mirror walls, wall forces
    rainbow.ts        Descartes deviation, rainbow angles, Fresnel weights, sky profile
    relativity.ts     Lorentz boosts, intervals, proper time along worldlines, light signals, twin paradox
    kuramoto.ts       Kuramoto oscillators: mean-field RK4, quantile frequencies, critical coupling, steady r
    percolation.ts    union–find clusters on square and triangular lattices, Newman–Ziff thresholds
    diffraction.ts    apertures on a grid, far field by 2D FFT, sinc², grating and Airy formulas
    blackbody.ts      Planck's law and its limits, band fractions, exact photon sampling, CIE colour
    optics.ts         2D ray tracing: vector Snell's law, lenses, prisms, water, lensmaker and Cauchy
    rigid.ts          free rigid bodies: Euler's equations, quaternions, inertia of cuboids, stability
    engine.ts         2D ideal gas, moving piston, heat baths and the Carnot cycle
    induction.ts      dipole flux, Faraday EMF, Lenz drag and a magnet falling through coils and tubes
    kapitza.ts        Kapitza's pendulum: RK4, Floquet multipliers, effective potential, threshold
    magpend.ts        the magnetic pendulum: velocity Verlet with friction, settling, basins
    mandelbrot.ts     escape time (smoothed), cardioid test, orbits, periods, area
    maxwell.ts        2D FDTD (Yee) solver for Maxwell's equations with materials and an absorbing frame
    bloch.ts          Bloch equations with relaxation, pulse sequences and inhomogeneous ensembles
    mlp.ts            a multilayer perceptron with backpropagation, Adam, weight decay and toy datasets
    schwarzschild.ts  geodesics round a black hole: orbits, light rays and radial infall
    rlc.ts            series RLC circuits: impedance, phase, Q, half-power points, RK4 transients
    chladni.ts        Chladni plate modes and shaken sand
    rutherford.ts     Coulomb scattering: orbits, Runge–Lenz exit angles, cross-sections
    lagrange.ts       restricted three-body problem: Lagrange points, Jacobi constant, RK4
    pendulumwave.ts   tuned pendulum rows, elliptic-integral periods by the AGM
    photoelectric.ts  photon energies, work functions, stopping voltages, electrons in a gap
    piblocks.ts       exact event-driven elastic collisions of two blocks and a wall
    drivenpendulum.ts damped driven pendulum: RK4, strobe sections, period detection
    tides.ts          tidal accelerations and equilibrium tides from the Moon and Sun
    decay.ts          memoryless decay of nuclei, Bateman chains, secular equilibrium
    dla.ts            lattice diffusion-limited aggregation, mass–radius dimension
    sky.ts            Rayleigh optical depth, air mass, single-scattering sky radiance
    rolling.ts        rolling and skidding down a slope: accelerations, the skid threshold, energy split
    einstein.ts       Einstein solids: counting arrangements, the split distribution, random swaps
    spectra.ts        hydrogen-like levels, Rydberg wavelengths, series limits, random cascades
    compton.ts        Compton shift, Klein–Nishina cross-sections, electron recoil, angle sampling
    quantumstats.ts   fermions, bosons and classical particles on a ladder: Metropolis, exact occupations, μ
    sterngerlach.ts   spin-½ states along an axis, measurement and collapse, chained exit fractions
    top.ts            heavy symmetric top: Euler angles, conserved momenta, turning points, gyroscope rate
    tline.ts          lossless transmission line as travelling waves: reflections at ends and joins, VSWR
    resistors.ts      resistor grids: Kirchhoff's laws by conjugate gradients, endless-grid values
    buffon.ts         Buffon's needle: crossing probabilities, dropping needles, the estimate of π
    rotating.ts       rotating frames: Coriolis and centrifugal terms, carousel throws, Foucault
    sandpile.ts       the abelian sandpile: toppling, avalanches, the identity and power-law fits
    thinfilm.ts       thin-film interference (Airy and Fresnel), CIE colour matching, soap film drainage
    traffic.ts        the Nagel–Schreckenberg traffic model and its flow–density curve
    vdw.ts            the van der Waals gas: Maxwell's construction, spinodals, lever rule
  sims/<name>/        One folder per simulation: Vue component, URL param specs,
                      drawing helpers and the gallery thumbnail
  sims/ising/ising.worker.ts   Metropolis sweeps off the main thread
  sims/meta.ts        Gallery order, titles and taglines (plain data, also read by the build)
  sims/registry.ts    Lazy-loaded components and thumbnails for each entry in meta.ts
build/                Vite plugins: per-page HTML with social-preview tags, sitemap.xml,
                      robots.txt and the offline service worker; KaTeX rendered at build time
  components/         SimLayout, LinePlot, controls, KaTeX renderer, thumbnails
  composables/        animation loop, URL-backed params, canvas sizing, theme
  lib/                param parsing, colormaps, seeded PRNG, rolling series, FFT
tests/                Vitest unit tests for every numerical core
e2e/                  Playwright smoke tests against the production build
scripts/capture.ts    Regenerates every screenshot and GIF in docs/media
```

## Local development

Requires Node 22 or newer (`.nvmrc` pins 24).

```bash
npm install
npm run dev          # Vite dev server
npm run lint         # ESLint (flat config, Vue + TypeScript)
npm run typecheck    # vue-tsc, project references
npm test             # Vitest unit tests
npm run build        # typecheck + production build into dist/
npm run preview      # serve dist/
```

End-to-end tests and media capture use Playwright's Chromium:

```bash
npx playwright install chromium
npm run test:e2e     # builds are served with vite preview
npm run capture      # rewrites docs/media/*.png|gif from the running app
```

## Testing

- **557 unit tests** in 85 files (`tests/`), covering the numerical cores and the shared libraries.
  Some highlights:
  - wave: stable at C = 0.70 and blows up at C = 0.75; the discrete leapfrog energy is conserved to
    1e-9; an eigenmode's frequency matches the analytic discrete dispersion relation to 1e-9.
  - pendulum: RK4 error falls ~16× when Δt halves; energy drift below 1e-6 over 20 s of chaotic
    motion; the small-angle period matches the normal-mode frequency.
  - Ising: E and M of all-up, checkerboard, stripe and wrap-around configurations; the Monte Carlo
    ⟨|m|⟩ and ⟨e⟩ agree with Onsager within 0.02.
  - heat: total heat conserved to 1e-12 with insulated walls; linear steady state; variance grows
    by 2r per step per axis; maximum principle at r = 1/4.
  - Lennard-Jones: cell list equals brute force to 1e-9; momentum conserved to 1e-10; the equilibrium
    speed histogram matches Maxwell–Boltzmann within 0.03 total variation.
  - optimizers: hand-computed momentum, RMSProp and Adam steps (including bias correction).
  - Fourier: Parseval, and the truncation error equals its prediction for 1 to 81 terms.
  - quantum: norm and ⟨H⟩ conserved to 1e-12; a free packet spreads as σ√(1 + (t/2σ²)²) within 0.3 %;
    transfer-matrix T(E) equals the closed forms for a barrier and a step, and reaches 1 at resonances;
    simulated packets through a barrier, well, step and double barrier transmit the predicted fraction
    to within 1 %.
  - orbits: observed convergence orders 1, 2, 4 and 4; the Kepler orbit closes after 2π√(a³/GM);
    leapfrog conserves momentum and angular momentum to 1e-12 and keeps its energy error bounded over
    300 orbits while Euler and RK4 drift; the figure-eight returns to its start after T = 6.3259 and
    its bodies trade places every T/3; Trojans stay near L4 below Routh's limit and escape above it.
  - Lorenz: zero velocity at the origin and C±; ρ_H = 24.7368; a tetrahedron's volume shrinks at
    rate σ + 1 + β; decay for ρ < 1 and convergence to C± at ρ = 15; λ between 0.86 and 0.95 on the
    classic attractor and negative at ρ = 15; a 1e-6 ball spreads by more than a factor 1e6.
  - coupled oscillators: orthonormal mode shapes; simulated periods match ω_k; with α = 0 every mode
    keeps its energy over 2000 time units; energy conserved to 1e-3 with α and β on; packets move at
    cos(q/2) within 3 %; damping decays energy at rate γ; the FPUT recurrence returns more than 95 %
    of the energy to mode 1 between t = 9,500 and 10,800.
  - random walks: ⟨r²⟩ = 4Dt within 3 % for lattice and Gaussian steps; the lattice histogram is
    within 0.02 total variation of the Gaussian; drift velocity; walls give ⟨r²⟩ = 2L²/3; the Lévy
    median distance grows with exponent 1/α ± 0.05.
  - quantum states: orthonormal eigenfunctions in both wells; a coherent state's ⟨x⟩ = x₀ cos t to
    1e-6 with constant Δx = 1/√2; squeezed-state Δx(t) matches its formula; a two-level mix
    oscillates at E₁ − E₀; a box packet returns exactly at 4π and is mirrored at 2π.
  - resonance: steady amplitude within 0.01 % of A(ω) and the phase lag at five frequencies; free
    energy decay at rate γ; half-power width γ; a Duffing sweep peaks above ω₀ and its up and down
    branches differ by more than 0.8.
  - logistic map: the fixed point 1 − 1/r with λ = ln|2 − r|; doublings at 3 and 1 + √6 and the exact
    period-2 cycle; ten superstable parameters converging to r∞ with δ within 2·10⁻⁴ of 4.66920;
    λ = ln 2 and the arcsine density at r = 4; the period-3 window; exponential separation in chaos.
  - electric fields: Coulomb's law and E = −∇V by finite differences; Gauss's law on spheres (4π times
    the enclosed charge, zero for none); the dipole's 1/r³ fall-off; traced lines point along E and
    land on the opposite charge; every charge gets its share of lines; marching-squares contours.
  - magnetic fields: the Larmor circle of radius mv/qB that closes after one cyclotron period; speed
    conserved to rounding with a step of 0.7; the E × B drift E/B for q/m = 1, −1 and 3; energy with
    both fields; the grad-B drift within 5 % and opposite for opposite charges.
  - Doppler: heard frequency f/(1 − M) ahead and f/(1 + M) behind by counting arrivals; the formula at
    the retarded time matches the counted rate off the axis; pitch falls steadily as the source passes;
    every wavefront is tangent to the cone with sin α = 1/M; the boom comes from cos θ = 1/M.
  - hydrogen: every R_nl normalised with ⟨r⟩ = (3n² − l(l+1))/2 and n − l − 1 nodes, matching the
    closed forms for 1s and 2p; orthogonal radial functions; orthonormal real harmonics; p_x points
    along +x; the sampled cloud has the right ⟨r⟩ and ⟨cos²θ⟩ = 3/5 for 3p_z.
  - fluid flow: the equilibrium's density, momentum and momentum flux; mass conserved to 1e-12 with
    walls, an obstacle and a body force; shear waves decay at ν k² within 0.5 % for three τ; the exact
    Poiseuille parabola; plug flow along mirror walls; the wall force balances the driving force; a
    cylinder sheds at Re = 100 with St 5–30 % above experiment (channel blockage) and not at Re = 30.
  - relativity: the interval is invariant under boosts; two boosts compose by adding rapidities; γ =
    5/3 at 0.8c for time dilation and length contraction; the frame that makes events simultaneous;
    timelike order never flips; twins age 10 and 8 at 0.6c, with flashes arriving every 2 years and
    then every half year.
  - synchronisation: the Gaussian quantiles (and erf to 1e-9); r below 0.08 under K_c and within 0.03
    of √(1 − 2γ/K) for K = 1.5, 2 and 3; the Gaussian self-consistent r; exactly the oscillators with
    |ω| ≤ K r lock; identical oscillators reach r > 0.9999.
  - percolation: union–find agrees with a flood fill on both lattices at four p; spanning never breaks
    as sites are added; 200 Newman–Ziff samples at L = 64 give p_c within 0.01 of 0.5927 and ½; the
    mean finite cluster size peaks within 0.04 of p_c.
  - diffraction: the FFT matches a direct DFT, keeps Parseval's theorem and inverts; a single slit
    follows sinc² to 1e-3 with a first side lobe of 4.7 %; double-slit dark fringes and missing orders;
    a grating's first order and its zero at λ/Nd; the Airy dark ring within 2 % of 1.22 λ/D.
  - black body: σ and Wien's b from the constants; ∫B_λ dλ = σT⁴/π to 1e-5; the tabulated fractions
    below λT; the Rayleigh–Jeans and Wien limits; sampled photons with ⟨x⟩ = 2.701 and energy
    histograms matching band integrals; colours on the Planckian locus within 0.006.
  - optics: Snell's law and the critical angle; paraxial rays meet at the thick-lens back focus to
    2e-5 for three lenses; spherical aberration grows as y²; a diverging lens's virtual focus; blue
    focuses before red by about f/V; prism minimum deviation to 1e-4 rad; Snell's window under water.
  - spinning: cuboid moments and the parallel-axis theorem; E, |L| and L's direction conserved to 1e-8
    over 100 s; growth of wobbles about the intermediate axis at λ = ω√((I₂ − I₁)(I₃ − I₂)/I₁I₃) and the
    full flip; the wobble frequency about the largest and smallest axes within 3 %.
  - heat engine: energy conserved and velocities isotropised in a closed box; the bath sets T and
    P A = N T holds to 4 %; T A constant to 3 % under slow adiabatic compression, with the work equal to
    the energy gained; a slow Carnot cycle reaches within 6 points of 1 − Tc/Th without exceeding it.
  - induction: the flux equals the dipole field integrated over the loop; mechanical energy lost
    equals Joule heat to 1e-6; the two EMF pulses have areas equal to the flux linked; an open circuit
    gives free fall; a magnet in a copper tube reaches Mg/K within 0.2 %.
  - Maxwell: the Yee energy is conserved to 1e-10 in a closed box; a cavity rings at the frequency
    of the discrete dispersion relation; plane waves travel at c/n, reflect from glass with
    (1 − n)/(1 + n) and from metal with −1, and leave through the absorbing frame; a guide below
    cut-off blocks the wave; a phased array's beam points within 3° of arcsin(Δφ/kd).
  - spin: Rabi's formula to 1e-10 on and off resonance with |M| = 1; π and 2π pulses; exact T1 and T2
    decay; the steady state of the driven, damped Bloch equations; Ramsey fringes as cos²(Δτ/2);
    Gaussian dephasing, full refocusing at 2τ, and an echo reduced by exactly e^(−2τ/T2).
  - neural network: every backpropagated gradient component matches central differences (tanh and
    ReLU, with and without squared inputs); one hidden layer solves XOR where logistic regression
    stays below 70 %; squared inputs make the circles separable; two layers learn the spiral; L2
    weight decay shrinks the weights.
  - black hole: circular orbits stay circular and are stable only outside r = 6; E is conserved to
    1e-8; the perihelion advance matches 6π/(a(1 − e²)) and light bends by 4/b + 15π/4b² in a weak
    field; light is captured just inside b = 3√3 and escapes just outside; the proper time to fall in
    matches the cycloid while the distant clock runs away.
  - sandpile: grains are conserved; sequential and parallel toppling give the same pile and the same
    number of topplings; a single-site pile has the square's symmetry; the identity satisfies
    e + e = e and e + 3 = 3; the critical mean height is within 0.13 of 17/8 and the avalanche
    exponent τ lies between 1.0 and 1.4; resumable relaxation matches relaxing in one go.
  - traffic: no car is lost or overlaps and order is kept; without dawdling the flow is exactly
    min(ρ·vmax, 1 − ρ); with it the flow is lower and peaks below ρ = 1/6; jams move backwards.
  - bands: the cell transfer matrix has determinant 1; with no barrier D = cos √(2E) and the bands are
    the folded parabola; weak barriers open gaps within 15% of 2|V_n|; tall barriers shrink the lowest
    band onto a single well's bound state; Bloch waves gain e^{ik} per cell and decay by |λ| in a gap;
    one electron per cell makes a metal and two an insulator.
  - mcmc: gradients match finite differences; Metropolis recovers a correlated Gaussian's means,
    variances and covariance; HMC recovers the banana's; leapfrog is reversible and its energy error
    falls as ε²; HMC's effective sample size beats Metropolis's by over 5× on a narrow ridge; the
    effective sample size is about n for i.i.d. draws and gives τ ≈ 19 for an AR(1) series with φ = 0.9.
  - currents: the elliptic integrals match known values; a wire gives I/(2πr); a loop gives I/2R at
    its centre and the textbook formula on its axis, and agrees with a 4000-piece Biot–Savart sum off
    it; its field has zero divergence; Helmholtz coils are flat to 0.2 % at 0.2R from the centre and
    ten times less flat at other spacings; a long solenoid gives μ0nI inside, half at its ends and
    under 1 % outside; ∮B·dl equals the enclosed current for six circles; field lines around a wire
    are circles.
  - drum: Bessel functions and their zeros match tables to 1e-10; every mode satisfies ∇²φ = −j²φ
    and vanishes on the rim; modes are orthogonal with the closed-form norm; projection recovers a
    known mix of modes; a centre strike excites only m = 0 and an on-axis strike no sin(mθ) modes;
    the overtone ratios are 1.593 and 2.136, not whole numbers; fast tabulated strikes match the
    direct projection.
  - bell: sampled correlations match −cos(a − b) and the hidden-variable straight lines within
    4/√n; |S| = 2√2 exactly and from 400 000 sampled pairs, against exactly 2 for hidden variables;
    20 000 random settings never take hidden variables past 2; Alice's statistics are 50/50 and do not
    depend on Bob's setting.
  - projectile: without drag the range, flight time, height and landing speed match the textbook
    formulas and the best angle is 45°; a ball dropped from 3 km lands at its terminal speed √(g/k);
    drag cuts a baseball's range by over 30 % and moves its best angle to between 30° and 42°, lower
    still for a ping-pong ball; RK4 converges at fourth order; kinetic energy lost equals the work
    done by drag to 1 %.
  - kmeans: every Lloyd step lowers or keeps the inertia; a converged run is a fixed point with each
    centre at its cluster's mean; k-means++ finds the five blobs in over 80 % of starts, 30 or more
    starts ahead of random seeding out of 200; the best inertia falls with k and is zero with one
    centre per point; with k = 1 the centre is the mean and the inertia n times the variance.
  - grayscott: the bare dish is a fixed point and diffusion alone conserves food; the uniform states
    are zeros of the reaction and exist only above the saddle-node line; at F = 0.058, k = 0.062 the
    flat state is stable at q = 0 but grows ripples near q = 0.5, and with equal diffusion it is stable
    for every q, in the formula and in the simulation; spots divide, mazes fill the dish, and a
    symmetric seed stays symmetric.
  - epidemic: the final-size equation and herd-immunity threshold; mean-field curves conserve people,
    peak at 1 − (1 + ln R0)/R0 and end at the final size; a fully mixed town of 14 400 ends within 2 %
    of the mean field; neighbour-only contacts give a smaller, more than twice as slow epidemic;
    vaccinating 70 % at R0 = 2.5 stops it and 40 % shrinks it as predicted; counts always match the grid.
  - brachistochrone: a straight ramp takes exactly √(2L/(g sin α)) with v² = 2gy throughout; the
    sampled cycloid ends at B and matches θ√(r/g); it beats the ramp, the arc, the drop and sample
    Bézier curves; five release heights in the cycloid bowl all take π√(r/g), while a round bowl from
    90° takes 18 % longer; a bead never passes a point above its start.
  - polarisation: Malus's law and crossed polarisers; the three-polariser eighth and ½ cos^{2N}(90°/N)
    for N steps, rising towards ½; a quarter-wave plate at 45° gives circular light and two make a
    half-wave plate; a half-wave plate turns linear light by 2θ without loss; circular light turns
    the way its sign says and a polariser passes half of it at any angle; nothing passive adds energy.
  - rainbow: primary at 42° and secondary at 51° for n = 4/3, matching a brute-force search for the
    extreme deviation; red outside the primary and inside the secondary, the primary about 1.7° wide;
    no once- or twice-reflected light between the bows, and the sky brightest at the bow; Fresnel
    fractions over every path add up to one; traced rays stay on the drop and leave at D.
  - mandelbrot: known members and non-members; the cardioid and period-2 shortcut never disagrees with
    iteration; the bulbs have periods 1, 2, 4 and 3 and the rabbit 3; logistic r = 2.8, 3.2, 3.5 and
    3.83 give periods 1, 2, 4 and 3 through c = r/2 − r²/4; the c = 0 Julia set is the unit circle; the
    area comes out between 1.49 and 1.54.
  - rotating: integrating the rotating-frame equations reproduces the inertial straight line rotated
    back; deflection is to the right with the Jacobi energy kept; a numerical Foucault pendulum
    matches the exact solution and its plane turns at Ω sin φ (23.93 h at the pole, 31.8 h in Paris);
    on a turning carousel you must aim ahead, by opposite angles for opposite spins.
  - vdw: the critical point is an inflection; Maxwell's line gives the tabulated boiling pressure
    (0.647 at 0.9 T_c) with equal areas; the coexistence region closes at the critical point as the
    boiling pressure rises; the lever rule; the ideal-gas limit at large volume.
  - thinfilm: a single interface gives the Fresnel 4%; a film far thinner than light is black; a
    quarter-wave film reaches the two-surface maximum and never exceeds it; √n_glass at a quarter
    wave is a perfect coating and MgF₂ cuts 4.3% to 1.3%; colours shift blue with angle; Brewster's
    angle; a mirror is white; Newton's dark rings fall at √(kλR).
  - magpend: the force is minus the gradient of the potential and the centre an equilibrium; energy
    is kept without friction and never rises with it; a bob released by a magnet stays there; the
    basins have the magnets' symmetry; a 0.4-long line crosses basin boundaries more than 20 times.
  - kapitza: hanging is stable and inverted unstable without shaking; the Floquet multipliers switch
    within a few percent of a²ω² = 2gl; the effective potential's top becomes a minimum there; a full
    simulation stays upright above the threshold and falls below; Mathieu's first resonance at 2ω₀.
  - rlc: the current peaks at 1/√(LC) in phase with the source; the half-power points are R/L apart
    and give Q; the voltages sum round the loop, with Q·V₀ across the capacitor at resonance; the
    full simulation settles onto the steady state; free ringing at √(ω₀² − (R/2L)²).
  - chladni: the patterns have the square's symmetries; degenerate modes are orthogonal; shaken
    sand goes from about 13% on the nodal lines to over 75%.
  - rutherford: integrated orbits match tan(θ/2) = d/2b and conserve energy; the Runge–Lenz vector
    gives the exit angle mid-flight; beam fractions integrate the cross-section; the plum pudding never
    turns an alpha back.
  - lagrange: all five points balance, with the Earth–Moon L1, L2 and L3 where they should be and L1
    closing in as the Hill radius; the Jacobi constant is conserved; Trojans stay put below Routh's
    limit and scatter above it.
  - pendulum-wave: K(k) matches known values; integrated swings keep the exact period at small and
    large angles; the tuned lengths give n₀ + n swings; the row splits in two at half a cycle and
    re-forms at the amplitude-stretched cycle time.
  - photoelectric: photon energies and thresholds; red light frees nothing from zinc at any power;
    Millikan's lines have slope h/e and intercept −φ; a simulated electron crosses exactly when its
    energy beats the retarding voltage.
  - pi-blocks: the counts for one to six digits are 3, 31, 314, 3141, 31415 and 314159; they match
    the phase-space angle argument; energy is kept and both blocks end moving away.
  - driven-pendulum: a small drive gives the linear steady amplitude; periods 1, 2, 4 and 8 at
    Taylor's drive strengths and chaos at γ = 1.105; nearby starts separate only when chaotic.
  - tides: the tidal force stretches 2 : −1 along and across the line to the Moon; the Moon's range
    is 53 cm and the Sun's 46% of it; high water every 12.42 hours; spring tides 2.3 to 2.9 times the
    neaps.
  - decay: halving each half-life; Bateman's curves keep the total and the daughter peaks where
    predicted; secular equilibrium; forty thousand memoryless dice follow the curves within their spread.
  - dla: the cluster is connected, its mass–radius dimension lies between 1.55 and 1.85, and
    slippery walkers pack it tighter.
  - sky: blue scatters about six times more than red; air mass 1, 2 and about 38; the noon sky is
    bluer than white and the setting Sun redder; grey scattering gives exactly white; forward and
    back scattering are twice the sideways.
  - rolling: a = g sin θ / (1 + k) for every roller; ball, cylinder, hollow ball, hoop in that order
    with times as √(1 + k); rolling keeps the energy and a hoop splits it evenly; the skid threshold,
    and a skid's lost energy is exactly the heat.
  - entropy: Ω(N, q) against Pascal's rule; the likeliest split shares the energy in proportion to
    size at equal temperatures; 1/T = dS/dq; random swaps settle into the counted distribution, and
    heat flows only when the solids touch.
- **Atomic spectra** (`spectra.test.ts`): the measured hydrogen lines (H-α 656.47 nm, Lyman-α 121.57 nm, Balmer limit 364.7 nm), photon energies equal to level differences, Z² scaling, the deuterium shift, and cascades that only step down.
- **Compton scattering** (`compton.test.ts`): the wavelength shift at every energy, momentum conservation with the recoiling electron, the 477 keV Compton edge of caesium-137, the Thomson limit and σ = 0.256 b at 662 keV against the integral of dσ/dΩ, and angles sampled with the Klein–Nishina odds.
- **Fermions and bosons** (`quantumstats.test.ts`): the ground states, N and energy kept by every move, no doubled-up fermions, sampled occupations against the exact canonical recursion for all three kinds, bosonic crowding, and the fitted chemical potential.
- **Stern–Gerlach** (`sterngerlach.test.ts`): the half-angle rule, collapse after a measurement, the z–x–z sequence, the many-small-turns limit against its closed form, and simulated atoms in the predicted proportions.
- **Spinning top** (`top.test.ts`): energy kept through precession and nutation, the nodding range against the turning points for three releases, cusps with no backward motion when released at rest, the gyroscope formula for a fast top, and the sleeping-top condition.
- **Transmission lines** (`tline.test.ts`): Γ for open, short, matched and resistive ends, a pulse returning by Γ and absorbed by a matched source, the split at a join with power conserved, a step settling to the resistor divider in voltage and current, and the standing-wave ratio of a sine.
- **Resistor grid** (`resistors.test.ts`): series and parallel by hand on a 2 × 2 grid, the endless-grid values on an 81 × 81 grid, current conservation at every node and power I²R on a randomly cut grid, resistance rising as resistors are cut, and an isolated contact.
- **Buffon's needle** (`buffon.test.ts`): 2/π for a needle as long as the gap, the formula against the direct integral for short and long needles, crossings counted correctly, and the estimate of π within four of its standard errors.
- **398 end-to-end tests** (`e2e/`): every page renders, animates, logs **nothing** to the browser
  console, passes axe-core WCAG 2.1 AA checks in both themes, and does not scroll sideways on a 390 px
  phone screen. Keyboard shortcuts, URL round-trips,
  clamping of bad URLs, "Try this" links and Back, the theme toggle, per-page meta tags, the gallery
  filter and search, and the 404 page are covered too.
- **CI** (GitHub Actions) runs ESLint, `vue-tsc`, Vitest and a production build on every push and pull
  request, plus the Playwright suite in a parallel job.

## Deployment

`npm run build` produces a fully static site in `dist/`, including one HTML file per simulation
(`dist/sim/<slug>.html`) carrying that page's title, description, canonical URL and Open Graph image,
so shared links preview correctly without JavaScript. `vercel.json` serves those with `cleanUrls` and
rewrites anything else to `index.html`, so the app works on Vercel or any static host with an SPA
fallback.

## License

[MIT](LICENSE) © 2026 Shabnaz Ghaffari
