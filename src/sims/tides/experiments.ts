import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Two bulges, two tides a day',
    look: 'The Moon stretches the oceans into two bulges, one facing it and one facing away. The town turns through both each day, so high water comes about every 12 hours 25 minutes.',
    query: { source: 'moon', speed: '2' },
  },
  {
    title: 'Spring and neap tides',
    look: 'Speed up and watch the plot: when Sun and Moon line up, at new and full moon, their tides add into big spring tides; at the quarters they partly cancel, giving small neap tides.',
    query: { source: 'both', speed: '24' },
  },
  {
    title: 'The Sun alone',
    look: 'The Sun pulls on the Earth 180 times harder than the Moon does, yet its tide is less than half as big. Tides come from the difference in pull across the Earth, which falls off as distance cubed.',
    query: { source: 'sun', speed: '4' },
  },
]
