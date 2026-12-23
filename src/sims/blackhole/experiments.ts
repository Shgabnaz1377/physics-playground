import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'An orbit that will not close',
    look: 'Close to the hole each loop swings round further than the last: the ellipse precesses, a rosette instead of Newton’s closed ellipse (faint). Mercury does the same, 43″ a century.',
    query: { scene: 'orbit', r0: '20', speed: '0.2', angle: '90' },
  },
  {
    title: 'Too close to circle',
    look: 'Inside r = 6 there are no stable circular orbits. Launched sideways at r = 5.5 the particle whirls a few times on the photon-sphere side and then falls in, though Newton would keep it orbiting.',
    query: { scene: 'orbit', r0: '5.5', speed: '0.53', angle: '90', zoom: '16' },
  },
  {
    title: 'Bending light',
    look: 'Rays far from the hole bend by 4GM/(bc²). Inside b = 3√3 ≈ 5.2 they are swallowed, and just outside they loop round the photon sphere before escaping.',
    query: { scene: 'light', rays: '41', spread: '10', zoom: '20' },
  },
  {
    title: 'Frozen at the horizon',
    look: 'By the distant clock the falling probe slows and never quite reaches r = 2. Switch to its own clock and it crosses in a finite time.',
    query: { scene: 'infall', r0: '12', clock: 'distant', zoom: '14' },
  },
]
