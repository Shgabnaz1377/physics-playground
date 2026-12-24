import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Squeezing a gas until it condenses',
    look: 'At 90% of the critical temperature, squeeze the gas and its pressure rises, until drops of liquid appear. Then the pressure stops rising: you are only turning gas into liquid, along the flat line, until it is all liquid and hard to squeeze.',
    query: { t: '0.9', sweep: 'true', loop: 'true' },
  },
  {
    title: 'Equal areas',
    look: "The van der Waals curve wiggles through the boiling region. Maxwell's flat line cuts it so that the two shaded lobes have the same area: then liquid and gas have the same free energy and can sit side by side.",
    query: { t: '0.85', v: '1.2', sweep: 'false', loop: 'true' },
  },
  {
    title: 'Near the critical point',
    look: 'At 99% of the critical temperature the liquid and gas are almost the same density, the flat stretch is short, and the meniscus all but vanishes: the fluid is close to its critical point, where it scatters light and turns milky.',
    query: { t: '0.99', v: '1', sweep: 'true' },
  },
  {
    title: 'Above the critical temperature',
    look: 'At 1.1 there is no flat stretch and no surface: squeezing makes the fluid denser smoothly, from gas-like to liquid-like, without ever boiling. Going round the critical point turns gas into liquid with no phase change at all.',
    query: { t: '1.1', sweep: 'true' },
  },
  {
    title: 'Liquid under tension',
    look: 'At 0.7 the van der Waals loop dips below zero pressure: a stretched liquid can hold negative pressure before it boils, as sap does in tall trees. The dotted parts of the curve are superheated liquid and supercooled vapour, which last until something nucleates the change.',
    query: { t: '0.7', v: '0.6', sweep: 'false', loop: 'true' },
  },
]
