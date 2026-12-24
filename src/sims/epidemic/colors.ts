import { packRgba } from '@/lib/colormap'

/** Susceptible, infectious, recovered, vaccinated. */
export const EPI_DARK = [packRgba(30, 36, 50), packRgba(255, 112, 67), packRgba(64, 156, 170), packRgba(120, 104, 170)]
export const EPI_LIGHT = [packRgba(226, 230, 236), packRgba(222, 70, 30), packRgba(40, 120, 150), packRgba(150, 130, 200)]
