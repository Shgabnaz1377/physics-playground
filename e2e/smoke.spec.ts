import { expect, test, type Page } from '@playwright/test'

const SIMS = ['wave', 'double-pendulum', 'ising', 'heat', 'lennard-jones', 'optimizers', 'fourier', 'quantum-tunnelling', 'orbits', 'lorenz', 'coupled-oscillators', 'random-walks', 'quantum-states', 'resonance', 'logistic-map', 'electric-fields', 'magnetic-fields', 'doppler', 'hydrogen', 'fluid-flow', 'relativity', 'synchronisation', 'percolation', 'diffraction', 'blackbody', 'optics', 'spinning', 'heat-engine', 'induction', 'em-waves', 'spin', 'neural-network', 'black-hole', 'sandpile', 'traffic', 'bands', 'mcmc', 'currents', 'drum', 'bell', 'projectile', 'kmeans', 'turing', 'epidemic', 'brachistochrone', 'polarisation', 'rainbow', 'mandelbrot', 'coriolis', 'vdw', 'thin-films', 'magnetic-pendulum', 'kapitza', 'rlc', 'chladni', 'rutherford', 'lagrange', 'pendulum-wave', 'photoelectric', 'pi-blocks', 'driven-pendulum', 'tides', 'decay', 'dla', 'sky', 'rolling', 'entropy', 'spectra', 'compton', 'fermions-bosons', 'stern-gerlach', 'top', 'transmission-line', 'resistor-grid', 'buffon']

/** Collect console errors/warnings and uncaught exceptions for the lifetime of the page. */
function watchConsole(page: Page): string[] {
  const problems: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`)
  })
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`))
  return problems
}

test('gallery lists every simulation with a live thumbnail', async ({ page }) => {
  const problems = watchConsole(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Physics Playground' })).toBeVisible()
  const cards = page.getByRole('list', { name: 'Simulations' }).getByRole('link')
  await expect(cards).toHaveCount(SIMS.length)
  await expect(page.locator('canvas.thumb')).toHaveCount(SIMS.length)
  await page.waitForTimeout(500)
  expect(problems).toEqual([])
})

for (const slug of SIMS) {
  test(`${slug}: renders, animates and logs nothing to the console`, async ({ page }) => {
    const problems = watchConsole(page)
    await page.goto(`/sim/${slug}`)
    await expect(page.locator('canvas.main')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'The physics' })).toBeVisible()
    // KaTeX rendered the equations.
    await expect(page.locator('.katex').first()).toBeVisible()
    // The animation loop is running and reporting a frame rate.
    await expect(page.locator('.fps')).toHaveText(/\d+ fps/, { timeout: 5000 })
    expect(problems).toEqual([])
  })
}

test('Space toggles play/pause and R resets', async ({ page }) => {
  await page.goto('/sim/double-pendulum')
  const toggle = page.getByRole('toolbar', { name: 'Simulation controls' }).getByRole('button').first()
  await expect(toggle).toHaveText(/Pause/)
  await page.locator('body').press('Space')
  await expect(toggle).toHaveText(/Play/)
  await expect(page.locator('.fps')).toHaveText('paused')
  await page.locator('body').press('Space')
  await expect(toggle).toHaveText(/Pause/)

  await page.goto('/sim/double-pendulum?theta1=45')
  await page.locator('body').press('r')
  await expect(page).toHaveURL(/\/sim\/double-pendulum$/)
})

test('slider changes are written to the URL and restored from it', async ({ page }) => {
  await page.goto('/sim/ising')
  const slider = page.getByLabel('Temperature T')
  await slider.focus()
  await slider.press('ArrowLeft')
  await slider.press('ArrowLeft')
  await expect(page).toHaveURL(/[?&]T=2\.25(&|$)/)

  await page.goto('/sim/ising?T=1.5&size=64')
  await expect(page.getByLabel('Temperature T')).toHaveValue('1.5')
  await expect(page.getByLabel('Lattice size')).toHaveValue('64')
})

test('out-of-range URL values are clamped, not trusted', async ({ page }) => {
  await page.goto('/sim/wave?courant=5&wavelength=abc')
  await expect(page.getByLabel('Courant number C = cΔt/Δx')).toHaveValue('0.7')
  await expect(page.getByLabel('Wavelength λ')).toHaveValue('14')
})

test('theme toggle switches and persists', async ({ page }) => {
  await page.goto('/')
  const html = page.locator('html')
  const before = await html.getAttribute('data-theme')
  await page.getByRole('button', { name: /Switch to (light|dark) theme/ }).click()
  const after = await html.getAttribute('data-theme')
  expect(after).not.toBe(before)
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', after!)
})

test('unknown routes show the not-found page', async ({ page }) => {
  await page.goto('/sim/does-not-exist')
  await expect(page.getByRole('heading', { name: 'Nothing here' })).toBeVisible()
  await expect(page).toHaveTitle('Page not found · Physics Playground')
  await page.goto('/no/such/page')
  await expect(page).toHaveTitle('Page not found · Physics Playground')
})

test.describe('on a phone-sized screen', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  for (const path of ['/', ...SIMS.map((s) => `/sim/${s}`)]) {
    test(`${path} does not scroll sideways`, async ({ page }) => {
      await page.goto(path)
      await page.waitForTimeout(300)
      const overflow = await page.evaluate(
        'document.documentElement.scrollWidth - document.documentElement.clientWidth',
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }
})

test('each simulation is served with its own title and preview tags before any script runs', async ({
  request,
}) => {
  for (const slug of SIMS) {
    const html = await (await request.get(`/sim/${slug}`)).text()
    expect(html).toMatch(/<title>[^<]+ · Physics Playground<\/title>/)
    expect(html).toContain(`<link rel="canonical" href="https://physics-playground-shabnaz.vercel.app/sim/${slug}" />`)
    expect(html).toContain(`/og/${slug}.jpg`)
    const image = await request.get(`/og/${slug}.jpg`)
    expect(image.ok()).toBe(true)
  }
  const sitemap = await (await request.get('/sitemap.xml')).text()
  for (const slug of SIMS) expect(sitemap).toContain(`/sim/${slug}</loc>`)
})

test('the saved theme is applied before the app boots', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pp-theme', 'dark'))
  await page.route('**/assets/index-*.js', (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('in-app navigation keeps the title and canonical link in step', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Heat diffusion/ }).click()
  await expect(page).toHaveTitle('Heat diffusion · Physics Playground')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://physics-playground-shabnaz.vercel.app/sim/heat',
  )
})

test('Save image downloads a PNG of the simulation', async ({ page }) => {
  await page.goto('/sim/ising')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save image' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('ising.png')
})

test('Save image keeps every picture of a simulation, laid out as on screen', async ({ page }) => {
  await page.goto('/sim/spectra')
  const main = (await page.locator('canvas.main').boundingBox())!
  const strip = (await page.locator('canvas.strip').boundingBox())!
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save image' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('spectra.png')
  const path = await file.path()
  const { readFileSync } = await import('node:fs')
  const png = readFileSync(path)
  // Width and height from the PNG header.
  const w = png.readUInt32BE(16)
  const h = png.readUInt32BE(20)
  const expected = (strip.y + strip.height - main.y) / main.width
  expect(h / w).toBeCloseTo(expected, 2)
})

test('a Try this link loads its configuration, and Back restores the previous one', async ({ page }) => {
  await page.goto('/sim/ising')
  await page.getByRole('link', { name: 'Above Tc: disorder' }).click()
  await expect(page).toHaveURL(/[?&]T=4(&|$)/)
  await expect(page.getByLabel('Temperature T')).toHaveValue('4')
  await page.goBack()
  await expect(page.getByLabel('Temperature T')).toHaveValue('2.27')
})

test('every simulation offers at least three experiments', async ({ page }) => {
  // One page load per simulation: give the loop room as the collection grows.
  test.setTimeout(120_000)
  for (const slug of SIMS) {
    await page.goto(`/sim/${slug}`)
    const items = page.getByRole('region', { name: 'Try this' }).getByRole('link')
    expect(await items.count()).toBeGreaterThanOrEqual(3)
  }
})

test('embed mode hides site chrome and keeps embed=1 while settings change', async ({ page }) => {
  await page.goto('/sim/ising?embed=1')
  await expect(page.locator('canvas.main')).toBeVisible()
  await expect(page.getByRole('banner')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'The physics' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Try this' })).toHaveCount(0)
  const full = page.getByRole('link', { name: /Open full page/ })
  await expect(full).toHaveAttribute('href', /\/sim\/ising$/)
  const slider = page.getByLabel('Temperature T')
  await slider.focus()
  await slider.press('ArrowRight')
  await expect(page).toHaveURL(/embed=1/)
  await expect(page).toHaveURL(/T=2\.28/)
})

test('the embed code points at the current settings', async ({ page }) => {
  await page.goto('/sim/wave?wavelength=20')
  await page.getByText('Embed this simulation on your own page').click()
  const code = await page.getByLabel('Embed code').inputValue()
  expect(code).toContain('/sim/wave?wavelength=20&embed=1')
  expect(code).toMatch(/^<iframe src="http:\/\/localhost:\d+\/sim\/wave\?wavelength=20&embed=1"/)
})

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  // Wait until the worker has finished precaching (it activates only after install succeeds)
  // and controls the page. Passed as a string because e2e code is type-checked without DOM types.
  await page.evaluate(`(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }))
    }
  })()`)
  await context.setOffline(true)
  await page.goto('/sim/quantum-tunnelling')
  await expect(page.locator('canvas.main')).toBeVisible()
  await expect(page.locator('.katex').first()).toBeVisible()
  await expect(page.locator('.fps')).toHaveText(/\d+ fps/, { timeout: 5000 })
  await context.setOffline(false)
})

test('leaving a page right after moving a slider does not carry its settings to the next page', async ({ page }) => {
  await page.goto('/sim/ising')
  const slider = page.getByLabel('Temperature T')
  await slider.focus()
  await slider.press('ArrowLeft')
  await page.getByRole('link', { name: '← All simulations' }).click()
  await page.waitForTimeout(400)
  await expect(page).toHaveURL(/\/$/)
})

test('the optimizer start point can be moved with the keyboard', async ({ page }) => {
  await page.goto('/sim/optimizers')
  const surface = page.locator('canvas.main')
  await surface.focus()
  await surface.press('ArrowRight')
  await expect(page).toHaveURL(/[?&]sx=0\.\d+/)
  await expect(page).toHaveURL(/[?&]sy=0\.\d+/)
})

test('gallery filters by subject and search, and keeps the filter in the URL', async ({ page }) => {
  await page.goto('/')
  const cards = page.getByRole('list', { name: 'Simulations' }).locator(':scope > li')
  await expect(cards).toHaveCount(SIMS.length)

  await page.getByRole('button', { name: /^Quantum/ }).click()
  await expect(page).toHaveURL(/area=Quantum/)
  await expect(cards).toHaveCount(13)
  await expect(cards.first()).toContainText('tunnelling')

  await page.getByRole('button', { name: /^All/ }).click()
  await page.getByRole('searchbox', { name: 'Search simulations' }).fill('verlet')
  await expect(page).toHaveURL(/q=verlet/)
  await expect(cards.first()).toBeVisible()
  expect(await cards.count()).toBeLessThan(SIMS.length)

  await page.getByRole('searchbox', { name: 'Search simulations' }).fill('zzzz')
  await expect(cards).toHaveCount(0)
  await page.getByRole('button', { name: 'Show all' }).click()
  await expect(cards).toHaveCount(SIMS.length)

  await page.goto('/?area=Mechanics%20%26%20chaos')
  await expect(cards).toHaveCount(18)
})

test('electric fields: dragging a charge redraws, a click releases a test charge', async ({ page }) => {
  await page.goto('/sim/electric-fields')
  const canvas = page.locator('canvas.main')
  const box = (await canvas.boundingBox())!
  // The view is ±6 × ±4.5 fitted to the canvas; the + charge of the dipole is at x = −1.5.
  const s = Math.min(box.width / 12, box.height / 9)
  const px = box.x + box.width / 2 - 1.5 * s
  const py = box.y + box.height / 2
  await page.mouse.click(px, py - 1 * s)
  await expect(page.locator('.readouts')).toContainText('test charge')
  await page.mouse.move(px, py)
  await page.mouse.down()
  await page.mouse.move(px, py + 2 * s, { steps: 5 })
  await page.mouse.up()
  await expect(page.locator('.readouts')).toContainText('field lines')
  await page.getByLabel('Charges', { exact: true }).selectOption('capacitor')
  await expect(page).toHaveURL(/preset=capacitor/)
})

test('magnetic fields: particles circle at the cyclotron period and drift at E/B', async ({ page }) => {
  await page.goto('/sim/magnetic-fields?B=1&E=0.4&species=positive&speed=10')
  await expect(page.locator('.readouts')).toContainText('E × B drift = 0.400')
  // The first particle's guiding centre should drift upward at about E/B = 0.4.
  await expect(page.locator('.readouts')).toContainText(/measured drift of the first particle: \(-?0\.0\d\d, 0\.(39|40|41)\d\)/, { timeout: 20_000 })
  const canvas = page.locator('canvas.main')
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4, { steps: 4 })
  await page.mouse.up()
  await expect(page.getByRole('img', { name: /^2 charged particles/ })).toBeVisible()
})

test('doppler: the counted pitch matches the formula, and a supersonic source booms', async ({ page }) => {
  await page.goto('/sim/doppler?mach=0.5&ox=2&oy=2&speed=12')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('ahead f/(1 − M) = 3.000')
  await expect(readouts).toContainText(/heard \(counted\) = \d\.\d{3}, formula \d\.\d{3}/, { timeout: 10_000 })
  const text = await readouts.innerText()
  const [, counted, formula] = text.match(/heard \(counted\) = (\d\.\d{3}), formula (\d\.\d{3})/)!
  expect(Math.abs(Number(counted) - Number(formula)) / Number(formula)).toBeLessThan(0.1)
  await page.goto('/sim/doppler?mach=2&ox=-6&oy=3&speed=4')
  await expect(readouts).toContainText('half-angle asin(1/M) = 30.0°')
  await expect(readouts).toContainText('boom has passed', { timeout: 15_000 })
  // Clicking moves the microphone and is written to the URL.
  const box = (await page.locator('canvas.main').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.25)
  await expect(page).toHaveURL(/ox=\d/)
})

test('the logistic map zooms by dragging and picks r by clicking', async ({ page }) => {
  await page.goto('/sim/logistic-map')
  const canvas = page.locator('canvas.main')
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.3, { steps: 5 })
  await page.mouse.up()
  await expect(page).toHaveURL(/lo=/)
  await expect(page.getByRole('button', { name: 'Show all' })).toBeEnabled()
  await page.goto('/sim/logistic-map?r=3.2')
  await expect(page.locator('.readouts')).toContainText('cycle of period 2')
  await page.goto('/sim/logistic-map?r=4')
  await expect(page.locator('.readouts')).toContainText('chaotic')
})

test('the FPUT chain says so when a bond collapses instead of drawing garbage', async ({ page }) => {
  await page.goto('/sim/coupled-oscillators?alpha=1&amp=3&k=32')
  await expect(page.getByRole('alert')).toContainText('broke apart')
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('clicking the chain plucks the nearest mass', async ({ page }) => {
  await page.goto('/sim/coupled-oscillators')
  const canvas = page.locator('canvas.main')
  const box = (await canvas.boundingBox())!
  await canvas.click({ position: { x: box.width / 2, y: box.height * 0.1 } })
  await expect(page).toHaveURL(/start=pluck/)
  await expect(page).toHaveURL(/k=1[67]\b/)
})

test('each simulation links to related ones', async ({ page }) => {
  await page.goto('/sim/random-walks')
  const section = page.getByRole('region', { name: 'Related simulations' })
  await section.getByRole('link', { name: 'Heat diffusion' }).click()
  await expect(page).toHaveURL(/\/sim\/heat$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('full screen shows the simulation with its controls, and F toggles it', async ({ page }) => {
  await page.goto('/sim/wave')
  await page.getByRole('button', { name: 'Full screen' }).click()
  await expect.poll(() => page.evaluate('document.fullscreenElement?.className ?? ""')).toContain('body')
  await expect(page.getByRole('slider').first()).toBeVisible()
  await page.getByRole('complementary', { name: 'Parameters' }).getByRole('button', { name: 'Exit full screen' }).click()
  await expect.poll(() => page.evaluate('document.fullscreenElement === null')).toBe(true)
  // The exit button disappears with full screen, so focus moves to the toolbar's button, and the
  // F shortcut still works from there.
  await expect(page.getByRole('button', { name: 'Full screen', exact: true })).toBeFocused()
  await page.keyboard.press('f')
  await expect.poll(() => page.evaluate('document.fullscreenElement !== null')).toBe(true)
})

test('the resonance sweep traces the curve up and back down', async ({ page }) => {
  await page.goto('/sim/resonance?beta=0.2')
  await page.getByRole('button', { name: /^Sweep/ }).click()
  await expect(page.getByRole('button', { name: /^Sweep ω/ })).toBeEnabled({ timeout: 15_000 })
  await expect(page.locator('.readouts')).not.toContainText('sweeping')
})

test('the double pendulum says when its time step is too long instead of showing NaN', async ({ page }) => {
  await page.goto('/sim/double-pendulum?g=25&dt=0.05&length=0.3&mass=5')
  await expect(page.getByRole('alert')).toContainText('too long', { timeout: 15_000 })
  await expect(page.locator('.readouts')).not.toContainText('NaN')
  const slider = page.getByLabel('RK4 time step Δt')
  await slider.focus()
  await slider.press('Home')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.readouts')).not.toContainText('NaN')
})

test('canvas controls work from the keyboard on the field and Doppler pages', async ({ page }) => {
  await page.goto('/sim/electric-fields')
  const field = page.getByRole('img', { name: /Field lines and equipotentials/ })
  await field.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.readouts')).toContainText('test charge')
  await page.keyboard.press('n')
  await page.keyboard.press('Shift+ArrowUp')
  await expect(page.locator('.readouts')).not.toContainText('test charge')

  await page.goto('/sim/magnetic-fields?species=both')
  const particles = page.getByRole('img', { name: /charged particles/ })
  await expect(particles).toHaveAttribute('aria-label', /^2 charged/)
  await particles.focus()
  await page.keyboard.press('Enter')
  await expect(particles).toHaveAttribute('aria-label', /^3 charged/)

  await page.goto('/sim/doppler?ox=4&oy=3')
  await page.getByRole('img', { name: /Wavefronts/ }).focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(page).toHaveURL(/ox=5/)
})

test('hydrogen: quantum numbers stay legal and the readouts follow them', async ({ page }) => {
  await page.goto('/sim/hydrogen?n=3&l=2&m=-2')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('3dxy')
  await expect(readouts).toContainText('−1.512 eV')
  await expect(readouts).toContainText('⟨r⟩ = 10.5 a₀')
  // Lowering n clamps l and m with it.
  await page.getByLabel('Principal quantum number n').fill('1')
  await expect(readouts).toContainText('1s')
  await expect(page).toHaveURL(/l=0/)
  await expect(readouts).toContainText('nodes: 0 radial, 0 angular')
  await page.getByLabel('View', { exact: true }).selectOption('slice')
  await expect(page.getByRole('img', { name: /1s orbital .* Slice through the nucleus/ })).toBeVisible()
})

test('fluid flow: Reynolds number sets τ, the lattice steps, and obstacles switch', async ({ page }) => {
  await page.goto('/sim/fluid-flow?re=120')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('τ = 0.550')
  await expect(readouts).toContainText(/steps \d{3,}/, { timeout: 10_000 })
  await page.getByLabel('Obstacle').selectOption('plate')
  await expect(page).toHaveURL(/obstacle=plate/)
  await expect(page.getByRole('img', { name: /past a flat plate at Reynolds number 120/ })).toBeVisible()
  // Drawing a wall keeps the simulation running.
  const box = (await page.locator('canvas.main').boundingBox())!
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 5 })
  await page.mouse.up()
  await expect(readouts).toContainText(/steps \d{3,}/)
})

test('relativity: twin ages, frame-dependent order of events, and picking events', async ({ page }) => {
  await page.goto('/sim/relativity?scene=twins&v=0.6')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('home aged 10.00 y, traveller 8.00 y')
  await page.goto('/sim/relativity?scene=simultaneity&v=0.6&frame=0')
  await expect(readouts).toContainText('front strike comes at the same time as the back one')
  await page.getByLabel('Observer velocity β (in c)').fill('0.6')
  await expect(readouts).toContainText(/front strike comes 2\.40 y before/)
  await page.goto('/sim/relativity?scene=ladder&v=0.8&frame=0')
  await expect(readouts).toContainText('pole 2.40, barn 3.00; the pole is entirely inside for a moment')
  await page.goto('/sim/relativity?scene=ladder&v=0.8&frame=0.8')
  await expect(readouts).toContainText('pole 4.00, barn 1.80; the pole never fits')
  // Clicking places events A and B and reports their interval.
  await page.goto('/sim/relativity?scene=twins')
  const box = (await page.locator('canvas.main').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5)
  await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.45)
  await expect(readouts).toContainText(/A→B: s² = Δt² − Δx² = −?\d+\.\d\d \((spacelike|timelike|lightlike)\)/)
  // Arrow keys change the observer's frame.
  await page.locator('canvas.main').focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/frame=0\.05/)
})

test('synchronisation: critical coupling, theory and a synchronised cluster', async ({ page }) => {
  await page.goto('/sim/synchronisation?k=2&dist=lorentzian&width=0.5&speed=5')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('K = 2.00, Kc = 2/πg(0) = 1.000')
  await expect(readouts).toContainText('theory for N → ∞ 0.707')
  // r climbs from the scrambled start to the theory value.
  await expect
    .poll(async () => Number((await readouts.innerText()).match(/r = (\d\.\d{3}) \(averaged\)/)?.[1]), { timeout: 20_000 })
    .toBeGreaterThan(0.6)
  await page.getByLabel('Spread of natural frequencies').selectOption('uniform')
  await expect(readouts).toContainText('Kc = 2/πg(0) = 0.637')
  await page.getByRole('button', { name: 'Scramble phases' }).click()
  await expect(page).toHaveURL(/dist=uniform/)
})

test('percolation: spanning appears with p, and sampled thresholds approach p_c', async ({ page }) => {
  await page.goto('/sim/percolation?p=0.3&L=64')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('spanning: no')
  await page.getByLabel('Occupation probability p').fill('1')
  await expect(readouts).toContainText('spanning: yes')
  await expect(readouts).toContainText('clusters 1,')
  // Thresholds are sampled while it runs; with hundreds of samples the mean is near 0.5927.
  await expect
    .poll(async () => Number((await readouts.innerText()).match(/threshold from (\d+) samples/)?.[1] ?? 0), { timeout: 15_000 })
    .toBeGreaterThan(300)
  const mean = Number((await readouts.innerText()).match(/samples: (0\.\d{4})/)![1])
  expect(Math.abs(mean - 0.5927)).toBeLessThan(0.01)
  await page.getByLabel('Lattice', { exact: true }).selectOption('triangular')
  await expect(readouts).toContainText('pc = 0.5')
  await page.getByRole('button', { name: 'New random lattice' }).click()
  await expect(page).toHaveURL(/seed=2/)
})

test('diffraction: feature positions follow λ/a and λ/d, and slits stay narrower than their spacing', async ({ page }) => {
  await page.goto('/sim/diffraction?shape=double&a=60&d=300&lambda=600')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText("envelope's first zero λ/a = 10.00 mm")
  await expect(readouts).toContainText('orders every λ/d = 2.00 mm; order 5 is missing')
  await page.getByLabel('Aperture').selectOption('circle')
  await expect(readouts).toContainText('first dark ring 1.22 λ/D = 12.20 mm')
  // A slit wider than the spacing is pulled back.
  await page.goto('/sim/diffraction?shape=grating&a=400&d=200&slits=6')
  await expect(page).toHaveURL(/a=180/)
  await page.getByLabel('Light', { exact: true }).selectOption('white')
  await expect(readouts).toContainText('400–700 nm')
  // The sweep moves the laser wavelength.
  await page.goto('/sim/diffraction?lambda=500')
  await page.getByLabel('Sweep the wavelength').check()
  await expect(readouts).not.toContainText('λ = 500 nm', { timeout: 5_000 })
})

test('blackbody: Wien peak, σT⁴ and the visible share follow the temperature', async ({ page }) => {
  await page.goto('/sim/blackbody?T=5772')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('peak b/T = 502 nm (visible)')
  await expect(readouts).toContainText('emitted σT⁴ = 62.94 MW/m²')
  await expect(readouts).toContainText('mean photon 2.70 kT = 1.34 eV')
  // Photons are sampled while it runs.
  await expect.poll(async () => Number((await readouts.innerText()).match(/photons sampled: ([\d,]+)/)?.[1]?.replace(/,/g, '') ?? 0)).toBeGreaterThan(500)
  await page.getByLabel('Temperature T').fill('310')
  await expect(readouts).toContainText('peak b/T = 9.3 µm (infrared)')
  await expect(readouts).toContainText('visible < 0.1 %')
  await page.getByLabel('Show the classical prediction (Rayleigh–Jeans)').check()
  await expect(page).toHaveURL(/rj=1/)
})

test('optics: focal length, minimum deviation and the critical angle', async ({ page }) => {
  await page.goto('/sim/optics?scene=convex&R=100&t=10&n=1.5')
  const readouts = page.locator('.readouts')
  // Lensmaker for a thick lens: 1/f = (n − 1)[2/R − (n − 1)d/(nR²)], so f = 101.7 mm.
  await expect(readouts).toContainText('focal length (lensmaker) f = 101.7 mm')
  await expect(readouts).toContainText('before the paraxial focus')
  await page.getByLabel('Light source').selectOption('point')
  await expect(readouts).toContainText('real image')
  await page.getByLabel('Source distance').fill('60')
  await expect(readouts).toContainText('virtual image')
  await page.goto('/sim/optics?scene=prism&apex=60&n=1.6')
  await expect(readouts).toContainText('minimum 2 asin(n sin A/2) − A = 46.26°')
  await expect(readouts).toContainText('deviation 46.26°')
  // Past n sin(A/2) = 1 nothing gets through, and the readout says why instead of printing ∞.
  await page.goto('/sim/optics?scene=prism&apex=80&n=2.4')
  await expect(readouts).toContainText('no minimum: n sin(A/2) = 1.54 > 1')
  await expect(readouts).not.toContainText('∞')
  await page.goto('/sim/optics?scene=water&n=1.33')
  await expect(readouts).toContainText('critical angle asin(1/n) = 48.8°')
  await expect(readouts).toContainText('rays escape')
})

test('spinning: the intermediate axis flips, the others only wobble', async ({ page }) => {
  await page.goto('/sim/spinning?shape=book&axis=intermediate&spin=8&tilt=1&speed=3')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('unstable: wobbles grow')
  await expect.poll(async () => Number((await readouts.innerText()).match(/flips: (\d+)/)?.[1] ?? 0), { timeout: 15_000 }).toBeGreaterThan(1)
  await expect(readouts).toContainText(/every \d+\.\d+ s/)
  await page.getByLabel('Spin about').selectOption('largest')
  await expect(readouts).toContainText('stable: wobble period')
  await page.waitForTimeout(1500)
  await expect(readouts).toContainText('flips: 0')
})

test('heat engine: cycles complete with an efficiency below the Carnot limit', async ({ page }) => {
  await page.goto('/sim/heat-engine?Th=2&Tc=1&ratio=1.5&speed=0.05&rate=80&n=400')
  const readouts = page.locator('.readouts')
  await expect(readouts).toContainText('Carnot limit 1 − Tc/Th = 50.0 %')
  // The cycle may already be past its first stroke by the time the page is checked.
  await expect(readouts).toContainText(/stage: (isothermal|adiabatic) (expansion|compression)/)
  const eff = async () => Number((await readouts.innerText()).match(/efficiency (-?[\d.]+) %/)?.[1] ?? NaN)
  await expect.poll(eff, { timeout: 20_000 }).not.toBeNaN()
  expect(await eff()).toBeLessThan(50)
  // The cold bath is kept below the hot one.
  await page.getByLabel('Cold bath Tc').fill('3')
  await expect(page).toHaveURL(/Tc=1\.8/)
})

test('induction: pulses in a coil, a slow fall down a copper tube, energy accounted for', async ({ page }) => {
  await page.goto('/sim/induction?scene=coil&turns=300&R=10&slow=1&height=0.2')
  const readouts = page.locator('.readouts')
  await expect.poll(async () => Number((await readouts.innerText()).match(/peak ([\d.]+) V/)?.[1] ?? 0), { timeout: 5_000 }).toBeGreaterThan(0.05)
  await page.goto('/sim/induction?scene=tube&material=copper&strength=3&slow=1')
  await expect(readouts).toContainText(/terminal speed Mg\/K = [\d.]+ cm\/s/)
  await expect(readouts).toContainText(/last fall took [\d.]+ s \(free fall 0\.\d+ s\)/, { timeout: 25_000 })
  const text = await readouts.innerText()
  const took = Number(text.match(/last fall took ([\d.]+) s/)![1])
  expect(took).toBeGreaterThan(3)
  const [lost, heat] = [...text.matchAll(/([\d.]+) mJ/g)].map((m) => Number(m[1]))
  expect(Math.abs(lost! - heat!)).toBeLessThan(0.02 * Math.max(lost!, 0.1) + 0.01)
})

test('em-waves: a phased array aims where theory says, a narrow guide cuts off, a line source falls as 1/r', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/em-waves?scene=array&elements=10&spacing=0.5&phase=90&speed=8')
  await expect(readouts).toContainText('beam at sin θ = Δφ/(kd): 30.0°')
  // Wait for the beam to settle within 5° of the prediction.
  await expect
    .poll(async () => Math.abs(Number((await readouts.innerText()).match(/brightest direction (-?[\d.]+)°/)?.[1] ?? NaN) - 30), { timeout: 20_000 })
    .toBeLessThan(5)

  await page.goto('/sim/em-waves?scene=waveguide&wavelength=16&width=6&speed=8')
  await expect(readouts).toContainText('cut off: evanescent')
  await page.goto('/sim/em-waves?scene=waveguide&wavelength=16&width=12&speed=8')
  await expect(readouts).toContainText('propagates')

  await page.goto('/sim/em-waves?scene=antenna&speed=8')
  await expect
    .poll(async () => Math.abs(Number((await readouts.innerText()).match(/measured ∝ r−([\d.]+)/)?.[1] ?? NaN) - 1), { timeout: 20_000 })
    .toBeLessThan(0.15)
})

test('spin: the echo comes back as large as e^(−2τ/T2), and Rabi’s limit is shown', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/spin?mode=echo&rabi=20&spread=0.5&tau=1.5&T2=8&speed=2')
  await expect(readouts).toContainText('predicted e^(−2τ/T2) = 0.687')
  await expect(readouts).toContainText(/measured 0\.\d{3}/, { timeout: 15_000 })
  const measured = Number((await readouts.innerText()).match(/measured (0\.\d{3})/)![1])
  expect(Math.abs(measured - 0.687)).toBeLessThan(0.02)

  await page.goto('/sim/spin?mode=rabi&rabi=1&detuning=1')
  await expect(readouts).toContainText('Ω²/(Ω² + Δ²) = 50.0%')
})

test('neural-network: a straight line fails on the circles, squared inputs fix it, and training learns the spiral', async ({ page }) => {
  const readouts = page.locator('.readouts')
  const testAcc = async () => Number((await readouts.innerText()).match(/test ([\d.]+)%/)?.[1] ?? NaN)
  await page.goto('/sim/neural-network?dataset=circles&layers=0&features=xy2&lr=0.1&speed=20')
  await expect.poll(testAcc, { timeout: 15_000 }).toBeGreaterThan(95)
  await page.goto('/sim/neural-network?dataset=circles&layers=0&speed=20')
  await expect(readouts).toContainText('3 parameters')
  await page.waitForTimeout(2000)
  expect(await testAcc()).toBeLessThan(75)
  await page.goto('/sim/neural-network?speed=20')
  await expect(readouts).toContainText('105 parameters')
  await expect.poll(testAcc, { timeout: 25_000 }).toBeGreaterThan(90)
})

test('black-hole: light inside 3√3 is captured, an orbit inside r = 6 falls in, Newton’s does not', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/black-hole?scene=light&rays=41&spread=10')
  // b runs from −10 to 10 in steps of 0.5: the 21 rays with |b| ≤ 5 are captured.
  await expect(readouts).toContainText('21 of 41 rays captured')
  await page.goto('/sim/black-hole?scene=orbit&r0=5.5&speed=0.53&angle=90&rate=300')
  await expect(readouts).toContainText('fell in', { timeout: 10_000 })
  await page.goto('/sim/black-hole?scene=orbit&r0=20&speed=0.2&angle=90&rate=600')
  await expect(readouts).toContainText(/perihelion advance [\d.]+° per orbit/, { timeout: 15_000 })
  await expect(readouts).toContainText('bound orbit')
})

test('sandpile: fills to the critical height, and a single-site pile keeps every grain', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/sandpile?size=64&rate=50')
  await expect(readouts).not.toContainText('filling', { timeout: 15_000 })
  const mean = Number((await readouts.innerText()).match(/mean height ([\d.]+)/)![1])
  expect(mean).toBeGreaterThan(2.0)
  expect(mean).toBeLessThan(2.2)
  await expect(readouts).toContainText(/power law P\(s\) ∝ s−1\.\d\d/, { timeout: 10_000 })

  await page.goto('/sim/sandpile?mode=pile&grains=12&size=96&speed=400000')
  await expect(readouts).toContainText('stable', { timeout: 10_000 })
  await expect(readouts).toContainText('grains 4,096')
  await expect(readouts).not.toContainText('fell off')
})

test('traffic: perfect drivers flow freely, dawdling ones jam', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/traffic?p=0&density=0.15&speed=60')
  await expect(readouts).toContainText('mean speed 5.00 of 5', { timeout: 15_000 })
  await expect(readouts).toContainText('stopped 0%')
  await page.goto('/sim/traffic?p=0.3&density=0.3&speed=60')
  await expect
    .poll(async () => Number((await readouts.innerText()).match(/stopped (\d+)%/)?.[1] ?? 0), { timeout: 15_000 })
    .toBeGreaterThan(10)
})

test('bands: gaps, decay inside a gap, metal or insulator', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/bands?V0=20&b=0.25&E=4.2&electrons=1')
  await expect(readouts).toContainText('in band 1')
  await expect(readouts).toContainText('metal')
  await page.goto('/sim/bands?V0=20&b=0.25&E=9&electrons=2')
  await expect(readouts).toContainText('in a gap')
  await expect(readouts).toContainText('insulator')
  await page.goto('/sim/bands?V0=0&E=8')
  await expect(readouts).toContainText('no gaps')
})

test('mcmc: chains recover the mean, and HMC mixes better than Metropolis', async ({ page }) => {
  const readouts = page.locator('.readouts')
  const ess = async () => Number((await readouts.innerText()).match(/effective samples (\d+)/)?.[1] ?? NaN)
  await page.goto('/sim/mcmc?target=gaussian&method=metropolis&step=0.4&speed=400')
  await expect(readouts).toContainText(/steps \d{4,}/, { timeout: 20_000 })
  const slow = await ess()
  await page.goto('/sim/mcmc?target=gaussian&method=hmc&eps=0.15&L=12&speed=400')
  await expect(readouts).toContainText(/steps \d{4,}/, { timeout: 20_000 })
  const meanX = Number((await readouts.innerText()).match(/mean \((-?[\d.]+)/)![1])
  expect(Math.abs(meanX)).toBeLessThan(0.35)
  expect(await ess()).toBeGreaterThan(2 * slow)
})

test('currents: formulas at the centre and Ampère\'s law', async ({ page }) => {
  const readouts = page.locator('.readouts')
  const pair = async (re: RegExp) => {
    const m = (await readouts.innerText()).match(re)!
    return [Number(m[1]), Number(m[2])]
  }
  await page.goto('/sim/currents?scene=helmholtz&spacing=1&I=1')
  await expect(readouts).toContainText('formula')
  const [hc, hf] = await pair(/μ0I\/R: ([\d.]+) computed, ([\d.]+) formula/)
  expect(Math.abs(hc - hf)).toBeLessThan(0.002)
  await page.goto('/sim/currents?scene=two-wires&ampere=1&r=0.8')
  await expect(readouts).toContainText('current inside')
  const [a, inside] = await pair(/∮B·dl = (-?[\d.]+), μ0 × current inside = (-?[\d.]+)/)
  expect(Math.abs(a - inside)).toBeLessThan(0.01)
  await expect(readouts).toContainText('attracting')
})

test('drum: a centre strike excites only round modes; single modes report their ratio', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/drum?view=strike&r0=0&sound=0')
  await expect(readouts).toContainText('only round modes')
  await page.goto('/sim/drum?view=strike&r0=0.7&sound=0')
  await expect(readouts).toContainText('(1,1)')
  await expect(readouts).not.toContainText('only round modes')
  await page.goto('/sim/drum?view=mode&m=1&n=1&sound=0')
  await expect(readouts).toContainText('1.593 × the fundamental')
})

test('bell: entangled pairs break the classical bound, hidden variables do not', async ({ page }) => {
  const readouts = page.locator('.readouts')
  const S = async () => Number((await readouts.innerText()).match(/S = (-?[\d.]+)/)?.[1] ?? NaN)
  await page.goto('/sim/bell?source=quantum&rate=5000')
  await expect(readouts).toContainText('no local hidden-variable theory', { timeout: 15_000 })
  expect(Math.abs(await S())).toBeGreaterThan(2.5)
  await page.goto('/sim/bell?source=hidden&rate=5000')
  await expect(readouts).toContainText(/pairs \d{5,}/, { timeout: 15_000 })
  expect(Math.abs(await S())).toBeLessThan(2.1)
  await expect(readouts).not.toContainText('no local hidden-variable theory')
})

test('projectile: vacuum range is exact, drag shortens it and lowers the best angle', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/projectile?ball=baseball&v0=30&angle=45')
  await expect(readouts).toContainText('vacuum 91.7 m')
  const text = await readouts.innerText()
  const air = Number(text.match(/range ([\d.]+) m/)![1])
  expect(air).toBeLessThan(80)
  const best = Number(text.match(/best angle in air ([\d.]+)°/)![1])
  expect(best).toBeLessThan(44)
  expect(best).toBeGreaterThan(30)
})

test('kmeans: iterations lower the inertia until a run converges', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/kmeans?data=blobs&k=5&init=plusplus&rate=20')
  await expect(readouts).toContainText(/found the best in \d+ of [1-9]\d* starts/, { timeout: 15_000 })
  const m = (await readouts.innerText()).match(/found the best in (\d+) of (\d+)/)!
  expect(Number(m[1])).toBeGreaterThan(0)
})

test('turing: spots divide, and clicking the parameter map picks F and k', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/turing?speed=60')
  await expect(readouts).toContainText(/in (\d{2,}|9) pieces/, { timeout: 25_000 })
  const map = page.getByRole('img', { name: /Map of feed rate F/ })
  const box = (await map.boundingBox())!
  // Top-left of the map: high feed, low kill.
  await map.click({ position: { x: box.width * 0.1, y: box.height * 0.1 } })
  const text = await readouts.innerText()
  const f = Number(text.match(/F ([\d.]+)/)![1])
  const k = Number(text.match(/k ([\d.]+)/)![1])
  expect(f).toBeGreaterThan(0.068)
  expect(k).toBeLessThan(0.046)
  await expect(page.getByRole('combobox', { name: 'Pattern', exact: true })).toHaveValue('custom')
})

test('epidemic: a fully mixed outbreak ends near the mean-field size, and herd immunity stops one', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/epidemic?mixing=1&size=100&rate=60')
  await expect(readouts).toContainText('over after', { timeout: 30_000 })
  const m = (await readouts.innerText()).match(/ever infected (\d+)% of the unvaccinated \(mean field (\d+)%\)/)!
  // Five seeds can occasionally fizzle out at random; otherwise the size is close to the prediction.
  if (Number(m[1]) > 20) expect(Math.abs(Number(m[1]) - Number(m[2]))).toBeLessThan(6)
  await page.goto('/sim/epidemic?mixing=1&size=100&rate=60&vaccinated=0.75')
  await expect(readouts).toContainText('reached by vaccination')
  await expect(readouts).toContainText('over after', { timeout: 30_000 })
  const v = (await readouts.innerText()).match(/ever infected (\d+)%/)!
  expect(Number(v[1])).toBeLessThan(5)
})

test('brachistochrone: the cycloid wins the race, and the cycloid bowl keeps time', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/brachistochrone?bx=2')
  await expect(readouts).toContainText('1. cycloid')
  await expect(readouts).toContainText(/exact cycloid time θ√\(r\/g\) = 0\.\d{4} s/)
  // Dragging B further across slows every curve down.
  const before = Number((await readouts.innerText()).match(/= (0\.\d+) s/)![1])
  await page.goto('/sim/brachistochrone?bx=3.5')
  await expect(readouts).toContainText('below B')
  const after = Number((await readouts.innerText()).match(/= ([\d.]+) s/)![1])
  expect(after).toBeGreaterThan(before)
  await page.goto('/sim/brachistochrone?mode=tautochrone')
  await expect(readouts).toContainText('all four reach the bottom at 0.709 s')
})

test('polarisation: three polarisers pass an eighth, and a quarter-wave plate at 45° makes circular light', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/polarisation?setup=three&a1=45')
  await expect(readouts).toContainText('at the end 12.5% of the source, linear at 90°')
  await page.goto('/sim/polarisation?setup=three&a1=0')
  await expect(readouts).toContainText('at the end 0.000% of the source')
  await page.goto('/sim/polarisation?setup=quarter&a1=45&a2=30')
  await expect(readouts).toContainText('after the plate: circular')
  await expect(readouts).toContainText('at the end 25.0% of the source')
})

test('rainbow: the bows sit at 42° and 51°, and glass makes a smaller bow', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/rainbow')
  await expect(readouts).toContainText(/primary 4[12]\.\d°/)
  await expect(readouts).toContainText(/secondary 5[01]\.\d°/)
  await page.goto('/sim/rainbow?medium=glass')
  const m = (await readouts.innerText()).match(/primary ([\d.]+)°/)!
  expect(Number(m[1])).toBeLessThan(25)
})

test('mandelbrot: the rabbit has period 3, clicking picks c, and scrolling zooms in', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/mandelbrot')
  await expect(readouts).toContainText('settles on a 3-cycle')
  await expect(readouts).toContainText('finished', { timeout: 20_000 })
  const canvas = page.getByRole('img', { name: /The Mandelbrot set centred/ })
  const box = (await canvas.boundingBox())!
  // The top-right corner of the whole-set view is well outside the set.
  await canvas.click({ position: { x: box.width - 5, y: 5 } })
  await expect(readouts).toContainText('outside the set')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(0, -400)
  await expect(readouts).toContainText(/magnified 2\.\d×/)
  await expect(page).toHaveURL(/z=/)
})

test('coriolis: a straight throw misses to the right, and Foucault turns 11° an hour in Paris', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/coriolis')
  await expect(readouts).toContainText('to their right')
  await expect(readouts).toContainText(/aim 3\d\.\d° to hit them/)
  await page.goto('/sim/coriolis?rpm=0')
  await expect(readouts).toContainText('lands 0° round the rim')
  await page.goto('/sim/coriolis?mode=foucault&lat=48.85')
  await expect(readouts).toContainText(/turns 11\.\d+° an hour/)
  await expect(readouts).toContainText('full turn in 31 h')
})

test('vdw: boiling at a flat pressure, and no boiling above the critical point', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/vdw?t=0.9&v=1.5&sweep=false')
  await expect(readouts).toContainText('boiling:')
  await expect(readouts).toContainText('pressure 0.647')
  await expect(readouts).toContainText('boils at 0.647')
  await page.goto('/sim/vdw?t=0.9&v=0.5&sweep=false')
  await expect(readouts).toContainText('all liquid')
  await page.goto('/sim/vdw?t=1.1&v=1.5&sweep=false')
  await expect(readouts).toContainText('supercritical fluid')
})

test('thin-films: a black film at the top, and a coating that cuts glass reflection', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/thin-films?at=0&drain=false')
  await expect(readouts).toContainText('thickness at the probe 6 nm')
  await expect(readouts).toContainText(/reflects 0\.\d\d% of green/)
  await page.goto('/sim/thin-films?mode=coating&n=1.38&at=0.25')
  await expect(readouts).toContainText('thickness at the probe 100 nm')
  await expect(readouts).toContainText('reflects 1.2')
  await page.goto('/sim/thin-films?mode=rings&at=0')
  await expect(readouts).toContainText('reflects 0.00% of green')
})

test('magnetic-pendulum: maps the basins and lands next to the nearest magnet', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/magnetic-pendulum?x=0&y=0.95')
  await expect(readouts).toContainText('comes to rest over the red magnet')
  await page.goto('/sim/magnetic-pendulum?x=0.82&y=-0.47')
  await expect(readouts).toContainText('comes to rest over the yellow magnet')
  await expect(readouts).toContainText('basin map 100% drawn', { timeout: 20000 })
})

test('kapitza: upside down is stable above the threshold and not below', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/kapitza')
  await expect(readouts).toContainText('upside down is stable')
  await expect(readouts).toContainText('needs at least 15.8 Hz')
  await page.goto('/sim/kapitza?freq=12')
  await expect(readouts).toContainText('upside down is unstable')
  await page.goto('/sim/kapitza?freq=2.25&amp=1.5&start=5&damp=0.05')
  await expect(readouts).toContainText('parametric resonance')
})

test('rlc: the current peaks in step at resonance, and leads below it', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/rlc?freq=503')
  await expect(readouts).toContainText('resonates at 503 Hz')
  await expect(readouts).toContainText('in step with the voltage')
  await expect(readouts).toContainText('current 2.000 A')
  await page.goto('/sim/rlc?freq=200')
  await expect(readouts).toContainText('leading by')
})

test('chladni: the sand gathers on the nodal lines', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/chladni?n=3&m=2')
  await expect(readouts).toContainText('pattern (3, 2) plus')
  await expect(readouts).toContainText(/sand on the nodal lines ([6-9]\d|100)%/, { timeout: 15000 })
})

test('rutherford: a few alphas bounce back off the nucleus, none off the pudding', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/rutherford?Z=79&E=2&rate=150')
  await expect(readouts).toContainText('head-on closest approach 113.8 fm')
  await expect(readouts).toContainText(/turned back past 90° [1-9]\d*/, { timeout: 15000 })
  await page.goto('/sim/rutherford?model=pudding&rate=150')
  await expect(readouts).toContainText(/alphas counted [1-9]\d{2,}/, { timeout: 15000 })
  await expect(readouts).toContainText('turned back past 90° 0')
})

test('lagrange: Trojans stay below Routh\'s limit, and a click adds a body', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/lagrange?start=trojans&speed=60')
  await expect(readouts).toContainText('L4 and L5 stable')
  await expect(readouts).toContainText(/time ([3-9]|\d{2,})\.\d planet orbits/, { timeout: 15000 })
  await expect(readouts).toContainText('bodies in orbit 50')
  await page.locator('canvas.main').click({ position: { x: 30, y: 30 } })
  await expect(readouts).toContainText(/bodies in orbit 5[01]/)
  await page.goto('/sim/lagrange?start=trojans&logMu=-1')
  await expect(readouts).toContainText('L4 and L5 unstable')
})

test('pendulum-wave: the row splits in two and comes back in line', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/pendulum-wave?cycle=20')
  await expect(readouts).toContainText('back in line every 20.1 s')
  await expect(readouts).toContainText('pattern two lines', { timeout: 15000 })
  await page.goto('/sim/pendulum-wave?amp=60')
  await expect(readouts).toContainText('swing 7.3% slower')
  await expect(readouts).toContainText('back in line every 64.4 s')
})

test('photoelectric: red light frees nothing, and the stopping voltage turns electrons back', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/photoelectric?metal=sodium&nm=650&power=100')
  await expect(readouts).toContainText('no electrons: light must be shorter than 544 nm')
  await expect(readouts).toContainText('current 0.0 electrons/s')
  await page.goto('/sim/photoelectric?metal=potassium&nm=350&V=-0.6')
  await expect(readouts).toContainText('fastest electrons 1.24 eV, stopped by −1.24 V')
  await page.goto('/sim/photoelectric?metal=potassium&nm=350&V=-1.3')
  await expect(readouts).toContainText('current 0.0 electrons/s')
})

test('pi-blocks: the collisions spell out π', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/pi-blocks?digits=3&speed=3')
  await expect(readouts).toContainText('finished', { timeout: 15000 })
  await expect(readouts).toContainText('collisions 314')
  await page.goto('/sim/pi-blocks?digits=6&speed=3')
  await expect(readouts).toContainText('collisions 314,159', { timeout: 15000 })
})

test('driven-pendulum: periods double on the way to chaos', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/driven-pendulum?gamma=1.06')
  await expect(readouts).toContainText('repeats every drive cycle')
  await page.goto('/sim/driven-pendulum?gamma=1.07')
  await expect(readouts).toContainText('repeats every 2 drive cycles')
  await page.goto('/sim/driven-pendulum?gamma=1.081')
  await expect(readouts).toContainText('repeats every 4 drive cycles')
  await page.goto('/sim/driven-pendulum?gamma=1.105')
  await expect(readouts).toContainText('chaotic: never repeats')
})

test('tides: spring tides at new moon, neaps a week later', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/tides?speed=24')
  await expect(readouts).toContainText('new moon')
  await expect(readouts).toContainText('spring tides')
  await expect(readouts).toContainText('first quarter', { timeout: 20000 })
  await expect(readouts).toContainText('neap tides')
})

test('decay: the counted nuclei follow the exponential within their spread', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/decay?T1=8&N=10000&speed=2')
  await expect(readouts).toContainText(/\(([1-9]|0\.[5-9])\d*\.?\d* half-lives\)/, { timeout: 15000 })
  const text = (await readouts.textContent()) ?? ''
  const left = Number(/parent left (\d+)/.exec(text)![1])
  const expected = Number(/parent left \d+ \(expected (\d+)\)/.exec(text)![1])
  expect(left).toBeLessThan(9000)
  // Each nucleus decays at random, so the count strays from N₀e^(−λt) by about its square root.
  expect(Math.abs(left - expected)).toBeLessThan(5 * Math.sqrt(expected) + 5)
})

test('dla: the cluster grows to a fractal of dimension about 1.7', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/dla?target=3000')
  await expect(readouts).toContainText('particles 3,001', { timeout: 20000 })
  const text = await readouts.textContent()
  const D = Number(/fractal dimension (\d\.\d+)/.exec(text ?? '')![1])
  expect(D).toBeGreaterThan(1.5)
  expect(D).toBeLessThan(1.9)
})

test('sky: blue overhead at noon, the Sun reddened at sunset', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/sky?elevation=60')
  await expect(readouts).toContainText('sky overhead 100% as bright')
  const noon = (await readouts.textContent()) ?? ''
  const x = Number(/zenith colour x, y (0\.\d+)/.exec(noon)![1])
  expect(x).toBeLessThan(0.27)
  await page.goto('/sim/sky?elevation=1')
  await expect(readouts).toContainText(/blue \(450 nm\) getting through [0-9]%/)
  await page.goto('/sim/sky?elevation=60&law=grey')
  await expect(readouts).toContainText('zenith colour x, y 0.313')
})

test('edge settings show words, not NaN or Infinity', async ({ page }) => {
  const readouts = page.locator('.readouts')
  const cases: [string, string | RegExp][] = [
    ['/sim/coriolis?aim=90', 'the ball leaves the carousel at once'],
    ['/sim/thin-films?mode=rings&angle=60', 'totally reflected inside the glass'],
    ['/sim/lorenz?sigma=1', 'C± stay stable for every ρ'],
  ]
  for (const [url, text] of cases) {
    await page.goto(url)
    await expect(readouts).toContainText(text)
    await expect(readouts).not.toContainText(/NaN|Infinity/)
  }
  await page.goto('/sim/double-pendulum?theta1=180&theta2=180&mass=5&length=2&g=25&dt=0.05&delta=-2&speed=3')
  await expect(page.getByRole('alert')).toContainText('The integration became unstable')
  await expect(readouts).not.toContainText(/NaN|Infinity/)
})

test('lagrange: the potential behind the orbits follows the theme', async ({ page }) => {
  await page.goto('/sim/lagrange?start=trojans')
  const corner = () =>
    page.locator('.stage canvas').first().evaluate((c) => {
      const d = (c as unknown as { getContext(k: '2d'): { getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray } } }).getContext('2d').getImageData(4, 4, 1, 1).data
      return d[0]! + d[1]! + d[2]!
    })
  await page.waitForTimeout(300)
  const before = await corner()
  await page.getByRole('button', { name: /Switch to (light|dark) theme/ }).click()
  await expect.poll(corner).not.toBe(before)
  expect(Math.abs((await corner()) - before)).toBeGreaterThan(200)
})

test('the keyboard can point, click and drag on the picture', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/lagrange?start=trojans')
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(readouts).toContainText('bodies in orbit 50')
  const stage = page.getByRole('region', { name: 'Simulation view' })
  await stage.focus()
  await expect(page.locator('.kb-cursor')).toBeVisible()
  // Move the pointer off the planet's path (Shift moves it further), then click there.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowUp')
  await page.keyboard.press('Enter')
  await expect(readouts).toContainText('bodies in orbit 51')

  // Drag horizontally with G … G to turn the Lorenz attractor.
  await page.goto('/sim/lorenz')
  await page.getByRole('button', { name: 'Pause' }).click()
  const picture = () => page.locator('canvas.main').evaluate((c) => (c as unknown as { toDataURL(): string }).toDataURL())
  const before = await picture()
  await stage.focus()
  await page.keyboard.press('g')
  for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('g')
  await expect.poll(picture).not.toBe(before)
})

test('rolling: the ball beats the hoop by √(1.4/2), and skidders arrive together', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/rolling?angle=20&mu=0.6&length=2')
  await expect(readouts).toContainText('all roll without slipping')
  const text = (await readouts.textContent()) ?? ''
  const ball = Number(/solid ball ([\d.]+) s/.exec(text)![1])
  const hoop = Number(/hoop ([\d.]+) s/.exec(text)![1])
  expect(hoop / ball).toBeCloseTo(Math.sqrt(2 / 1.4), 2)
  await page.goto('/sim/rolling?angle=40&mu=0.25')
  await expect(readouts).toContainText('the solid cylinder, hollow ball and hoop skid')
  await expect(readouts).toContainText('hoop 0.95 s (skids)')
  await expect(readouts).toContainText('hollow ball 0.95 s (skids)')
})

test('entropy: heat flows to the cold solid and settles at the likeliest split', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/entropy?contact=false&rate=5000')
  await expect(readouts).toContainText('the wall insulates')
  await page.waitForTimeout(800)
  await expect(readouts).toContainText('A 300 quanta')
  await expect(readouts).toContainText('likeliest split 180 ±')
  await page.goto('/sim/entropy?rate=5000')
  await expect
    .poll(async () => Number(/A (\d+) quanta/.exec((await readouts.textContent()) ?? '')![1]), { timeout: 15000 })
    .toBeLessThan(215)
  const text = (await readouts.textContent()) ?? ''
  expect(text).toMatch(/entropy S\/k = ln ΩAΩB = [\d.]+ \(up/)
})

test('spectra: hydrogen\'s red line at 656 nm, and helium\'s levels four times deeper', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/spectra?atom=H&top=3&rate=20')
  await expect(readouts).toContainText('3 possible lines, 1 visible')
  await expect(readouts).toContainText(/jump \d → \d/)
  await expect(readouts).toContainText('Balmer series limit 364.7 nm')
  await expect(readouts).toContainText('visible lines seen: 656.5 nm', { timeout: 15000 })
  await page.goto('/sim/spectra?atom=He')
  await expect(readouts).toContainText('Balmer series limit 91.1 nm')
})

test('compton: caesium-137\'s edge at 477 keV, and soft X-rays scatter like Thomson', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/compton?energy=662&rate=600')
  await expect(readouts).toContainText('Compton edge 477.7 keV')
  await expect(readouts).toContainText('σ 0.256 b')
  await expect(readouts).toContainText(/last: θ \d+°/)
  await page.goto('/sim/compton?energy=5')
  await expect(readouts).toContainText('0.981 × Thomson')
  await expect(readouts).toContainText('(Klein–Nishina 49.5%)')
})

test('a setting changed just before following a link is still there on coming back', async ({ page }) => {
  await page.goto('/sim/compton')
  const energy = page.getByLabel('Photon energy (keV)')
  await energy.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  // Follow a related-simulation link at once, before the address bar has caught up.
  await page.locator('a[href^="/sim/photoelectric"]').first().click()
  await expect(page).toHaveURL(/\/sim\/photoelectric/)
  await page.goBack()
  await expect(page).toHaveURL(/energy=664/)
  await expect(page.getByLabel('Photon energy (keV)')).toHaveValue('664')
})

test('fermions-bosons: a cold Fermi sea fills one to a level, and bosons crowd the ground state', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/fermions-bosons?stats=fermions&N=20&T=0.6&speed=2000')
  await expect(readouts).toContainText('μ 19.50')
  await expect(readouts).toContainText('lowest level 1.00 (law 1.00)')
  await page.goto('/sim/fermions-bosons?stats=bosons&N=30&T=2&speed=2000')
  await expect(readouts).toContainText('(law 27.40)')
  // Most of the 30 bosons sit in the lowest level, against about 1 in 3 for classical particles.
  await expect.poll(async () => Number((await readouts.textContent())?.match(/lowest level (\d+\.\d+)/)?.[1]), { timeout: 10000 }).toBeGreaterThan(20)
})

test('stern-gerlach: z, x, z passes an eighth, and z then −z passes nothing', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/stern-gerlach?magnets=3&a1=0&a2=90&a3=0&rate=400')
  await expect(readouts).toContainText('(theory 12.5%)')
  await expect(readouts).toContainText('(cos² of half its turn: 50.0%)')
  await expect.poll(async () => Number((await readouts.textContent())?.match(/atoms (\d+)/)?.[1]), { timeout: 10000 }).toBeGreaterThan(100)
  await page.goto('/sim/stern-gerlach?magnets=2&a1=0&a2=180&rate=400')
  await expect(readouts).toContainText('(theory 0.0%)')
  await expect(page.getByLabel("Third magnet's axis")).toHaveCount(0)
})

test('top: a fast top precesses at about M g l / I₃ω and nods between its turning points', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/top?tilt=50&spin=150&push=0&speed=3')
  await expect(readouts).toContainText('M g l / I₃ω 0.27 rad/s')
  await expect(readouts).toContainText('nodding between 50.0°')
  await expect(readouts).toContainText('fast enough to stand upright')
  await expect(readouts).toContainText(/average 0\.2[5-9]/, { timeout: 10000 })
  await page.goto('/sim/top?spin=15')
  await expect(readouts).toContainText('too slow to stand upright (needs 17.9 rad/s)')
})

test('transmission-line: echoes by Γ, and a switched-on battery settles at the divider', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/transmission-line?source=pulse&load=open&Z2=50&Rs=50')
  await expect(readouts).toContainText('Γ at the load 1.000')
  await expect(readouts).toContainText('at the join 0')
  await expect(readouts).toContainText('at the generator 0')
  await page.goto('/sim/transmission-line?source=sine&load=resistor&RL=150&Z2=50')
  await expect(readouts).toContainText('Γ at the load 0.500')
  await expect(readouts).toContainText('VSWR on the second section 3.00')
  await page.goto('/sim/transmission-line?source=step&Rs=10&load=resistor&RL=200&Z2=50&speed=8')
  await expect(readouts).toContainText('settles to 0.952 V')
  await expect(readouts).toContainText('load now 0.952 V', { timeout: 15000 })
})

test('resistor-grid: neighbours on a big grid are close to ½ Ω, and dragging B moves it', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/resistor-grid?n=41&ax=20&ay=20&bx=21&by=20')
  await expect(readouts).toContainText('endless grid ½ Ω = 0.5000 Ω')
  await expect(readouts).toContainText(/resistance A to B 0\.50\d\d Ω/)
  await expect(readouts).toContainText(/through the resistor between them 0\.50\d A/)
  // Drag B a long way off along the row.
  const box = (await page.locator('canvas.main').boundingBox())!
  const s = Math.min((box.width - 40) / 40, (box.height - 40) / 40)
  const ox = box.x + (box.width - 40 * s) / 2
  const oy = box.y + (box.height - 40 * s) / 2
  await page.mouse.move(ox + 21 * s, oy + 20 * s)
  await page.mouse.down()
  await page.mouse.move(ox + 35 * s, oy + 20 * s, { steps: 5 })
  await page.mouse.up()
  await expect(page).toHaveURL(/bx=35/)
  await expect(readouts).toContainText('B (35, 20)')
  await page.goto('/sim/resistor-grid?n=21&cut=0.6&seed=2&ax=2&ay=10&bx=18&by=10')
  await expect(readouts).toContainText('A and B are not connected')
})

test('buffon: thousands of needles put π within its error bar', async ({ page }) => {
  const readouts = page.locator('.readouts')
  await page.goto('/sim/buffon?length=1&rate=2000')
  await expect(readouts).toContainText('(theory 63.7%)')
  await expect.poll(async () => Number((await readouts.textContent())?.match(/needles (\d+)/)?.[1]), { timeout: 15000 }).toBeGreaterThan(5000)
  const text = (await readouts.textContent()) ?? ''
  const [, est, err] = text.match(/π ≈ ([\d.]+) ± ([\d.]+)/)!
  expect(Math.abs(Number(est) - Math.PI)).toBeLessThan(5 * Number(err))
  await page.goto('/sim/buffon?length=3')
  await expect(readouts).toContainText('(theory 89.3%)')
})

test('a simulation stops asking for frames once you leave it', async ({ page }) => {
  // Page scripts as strings: this file is type-checked without the DOM library.
  await page.addInitScript({
    content: `window.frames_ = 0
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb) => { window.frames_++; return raf(cb) }`,
  })
  const go = (url: string) =>
    page.evaluate(`history.pushState({}, '', ${JSON.stringify(url)}); dispatchEvent(new PopStateEvent('popstate'))`)
  const perSecond = () =>
    page.evaluate<number>(
      `new Promise((resolve) => { const start = window.frames_; setTimeout(() => resolve(window.frames_ - start), 1000) })`,
    )
  await page.goto('/')
  await expect(page.locator('a[href="/sim/mandelbrot"]').first()).toBeVisible()
  await page.waitForTimeout(500)
  const gallery = await perSecond()
  // The Mandelbrot view draws every frame while it runs; leave it, by way of another simulation.
  await go('/sim/mandelbrot')
  await expect(page.locator('canvas.main')).toBeVisible()
  await page.waitForTimeout(300)
  await go('/sim/ising')
  await expect(page.getByLabel('Temperature T')).toBeVisible()
  await go('/')
  await expect(page.locator('a[href="/sim/mandelbrot"]').first()).toBeVisible()
  await page.waitForTimeout(500)
  expect(await perSecond()).toBeLessThan(gallery + 20)
})

test('a simulation sleeps while its picture is scrolled out of view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.addInitScript({
    content: `window.frames_ = 0
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb) => { window.frames_++; return raf(cb) }`,
  })
  const perSecond = () =>
    page.evaluate<number>(
      `new Promise((resolve) => { const start = window.frames_; setTimeout(() => resolve(window.frames_ - start), 1000) })`,
    )
  await page.goto('/sim/ising')
  await expect(page.locator('canvas.main')).toBeVisible()
  const sweeps = page.locator('.readouts').first()
  expect(await perSecond()).toBeGreaterThan(20)
  await page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
  await page.waitForTimeout(300)
  expect(await perSecond()).toBeLessThan(5)
  // It carries on when it comes back.
  await page.evaluate('window.scrollTo(0, 0)')
  const before = await sweeps.innerText()
  await expect.poll(() => sweeps.innerText()).not.toBe(before)
})

test('a hand-edited link with an unusable value is corrected in the address bar', async ({ page }) => {
  await page.goto('/sim/ising?T=abc&size=64')
  await expect(page.getByLabel('Temperature T')).toHaveValue('2.27')
  await expect(page).toHaveURL(/\/sim\/ising\?size=64$/)
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('every simulation starts paused', async ({ page }) => {
    // One page load per simulation.
    test.setTimeout(120_000)
    for (const slug of SIMS) {
      await page.goto(`/sim/${slug}`)
      await expect(page.locator('canvas.main'), slug).toBeVisible()
      await expect(page.getByRole('button', { name: /^Play/ }).first(), slug).toBeVisible()
    }
  })
})
