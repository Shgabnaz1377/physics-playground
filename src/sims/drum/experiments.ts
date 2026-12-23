import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Strike the centre',
    look: 'Only the round modes (no nodal diameters) are excited: the spectrum is sparse and the motion stays round. Listen: a dull thud.',
    query: { view: 'strike', r0: '0', width: '0.08' },
  },
  {
    title: 'Strike near the rim',
    look: 'Many modes with nodal diameters join in. Drummers play timpani about a third of the way in from the rim for exactly this richer, more pitched tone.',
    query: { view: 'strike', r0: '0.7', width: '0.06' },
  },
  {
    title: 'Soft and hard mallets',
    look: 'A wide, soft mallet cannot excite modes smaller than itself, so the high overtones vanish and the sound is mellow.',
    query: { view: 'strike', r0: '0.6', width: '0.25' },
  },
  {
    title: 'One mode alone',
    look: 'Mode (2, 2): two nodal diameters and one nodal circle stay perfectly still while the patches between them swing in opposite directions.',
    query: { view: 'mode', m: '2', n: '2' },
  },
  {
    title: 'Not harmonic',
    look: 'Look at the spectrum: the overtones fall between the dotted whole-number lines (1.59, 2.14, 2.30 …). That is why a drum does not have a clear note like a string.',
    query: { view: 'strike', r0: '0.5', width: '0.05', damping: '0.4' },
  },
]
