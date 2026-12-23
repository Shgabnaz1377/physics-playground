import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Rabi flopping',
    look: 'On resonance the drive flips the spin all the way over and back, once per 1/Ω. Each spin in the cloud does the same, so the average follows Rabi’s formula until the spread blurs it.',
    query: { mode: 'rabi', rabi: '1', detuning: '0', spread: '0' },
  },
  {
    title: 'Detuned drive',
    look: 'Off resonance the spin circles a tilted axis: it flips faster but never fully, reaching at most Ω²/(Ω² + Δ²), here a half.',
    query: { mode: 'rabi', rabi: '1', detuning: '1', spread: '0' },
  },
  {
    title: 'Ramsey fringes',
    look: 'Two short π/2 pulses separated by a wait τ. The spin precesses at Δ during the wait, so the final flip probability oscillates with τ at exactly the detuning: the principle of every atomic clock.',
    query: { mode: 'ramsey', rabi: '10', detuning: '0.8', spread: '0.05' },
  },
  {
    title: 'The spin echo',
    look: 'A spread of detunings fans the spins out until their average vanishes. A π pulse turns the fan round and they meet again at 2τ: Hahn’s echo. Only true T2 loss survives the refocusing.',
    query: { mode: 'echo', rabi: '20', spread: '0.5', tau: '1.5', T2: '8' },
  },
]
