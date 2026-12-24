import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The rainbow ray',
    look: 'Rays enter the drop at every height, but those near 86 % of the radius all come out at almost the same angle, about 42° from the direction straight away from the Sun. That bunching is the bow.',
    query: { bow: 'primary', b: '0.86' },
  },
  {
    title: 'Why the colours split',
    look: 'Violet light bends a little more than red in water, so its rainbow angle is about 1.7° smaller: red on the outside of the primary bow, violet on the inside.',
    query: { bow: 'primary', b: '0.86' },
  },
  {
    title: "The secondary bow and Alexander's band",
    look: 'Two reflections inside the drop give a fainter bow at about 51°, with the colours reversed. Between the two, no once- or twice-reflected light can arrive, so the sky is darker there.',
    query: { bow: 'both', b: '0.95' },
  },
  {
    title: 'A low Sun, a high bow',
    look: 'The bow is a circle around the antisolar point, the shadow of your head. With the Sun on the horizon you see a full half circle; once the Sun is higher than 42° the primary is below the horizon.',
    query: { sun: '2', bow: 'both' },
  },
  {
    title: 'Glass beads',
    look: 'Glass bends light more than water (n ≈ 1.52), so its bow is much smaller, about 22° across the radius. You can see one in the glass beads on road markings, with the Sun low behind you.',
    query: { medium: 'glass', bow: 'primary', b: '0.75' },
  },
]
