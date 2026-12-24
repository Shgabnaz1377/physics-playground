import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Why blue?',
    look: 'Air molecules scatter short wavelengths far more than long ones, as 1/λ⁴. Blue light is bounced around the sky and reaches you from every direction; the Sun itself looks slightly yellow.',
    query: { elevation: '50', law: 'rayleigh' },
  },
  {
    title: 'Sunset',
    look: 'Low in the sky the sunlight crosses almost forty times as much air. The blue is scattered out on the way, leaving the Sun orange-red and the sky around it warm. It sets on its own; press play to start again from any height.',
    query: { elevation: '1.5' },
  },
  {
    title: 'If every colour scattered equally',
    look: 'Switch to grey scattering: the same amount of scattering, but the same for every colour. The sky turns white, like a cloudy day, since cloud droplets are big enough to scatter all colours alike.',
    query: { law: 'grey', elevation: '50' },
  },
  {
    title: 'A thicker atmosphere',
    look: 'Pile on more air and even the noon sky turns pale and the Sun yellow-orange: so much blue is scattered that it is lost again on the way down.',
    query: { thickness: '5', elevation: '50' },
  },
]
