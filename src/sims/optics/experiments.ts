import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Spherical aberration',
    look: 'A strongly curved lens filled edge to edge: the outer rays cross the axis well before the paraxial focus, so there is no single sharp point.',
    query: { scene: 'convex', R: '40', t: '16', beam: '1', rays: '21' },
  },
  {
    title: 'An image, real and inverted',
    look: 'Move the point source in. As it nears the focal length the image runs away to infinity, then becomes virtual, on the same side as the source.',
    query: { scene: 'convex', source: 'point', dist: '250', R: '100', t: '8' },
  },
  {
    title: 'Colour fringes',
    look: 'White light through a lens of strongly dispersive glass: blue comes to a focus first, then green, then red.',
    query: { scene: 'convex', light: 'white', disp: '4', R: '80', beam: '0.6' },
  },
  {
    title: 'Newton’s prism',
    look: 'At minimum deviation the ray crosses the prism parallel to its base. Turn the beam either way and the deviation grows; the colours fan out.',
    query: { scene: 'prism', light: 'white', disp: '3', apex: '60', n: '1.6' },
  },
  {
    title: 'Snell’s window',
    look: 'Light from under water escapes only inside a cone of about 49°. Beyond it the surface is a perfect mirror: total internal reflection.',
    query: { scene: 'water', n: '1.33', rays: '31', dist: '240' },
  },
]
