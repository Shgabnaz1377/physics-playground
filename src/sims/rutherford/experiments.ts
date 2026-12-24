import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'The bounce that found the nucleus',
    look: 'Most alphas sail through gold almost undeflected, but now and then one comes straight back. Watch the far right of the histogram fill slowly, right on the 1/sin⁴(θ/2) curve.',
    query: { Z: '79', E: '5', model: 'nucleus' },
  },
  {
    title: "Thomson's plum pudding",
    look: 'Spread the same charge through the whole atom and nothing ever bounces back: every alpha is nudged by a few degrees at most. This is the result Rutherford expected, and did not get.',
    query: { model: 'pudding' },
  },
  {
    title: 'Faster alphas, smaller shadow',
    look: 'Six times the energy brings the head-on turning point six times closer, so far fewer alphas are turned back. The curve keeps its shape; only its scale shrinks.',
    query: { E: '30' },
  },
  {
    title: 'A light target',
    look: 'Carbon has a twelfth of gold’s charge. Nearly every alpha goes straight through, and at high energy the turning point falls inside the nucleus itself, where Rutherford’s law breaks down.',
    query: { Z: '6', E: '20' },
  },
]
