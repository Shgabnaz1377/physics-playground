/** Camera for the Lorenz views: rotate about the vertical z axis, then tilt slightly. */
export interface Camera {
  yaw: number
  cx: number
  cy: number
  scale: number
  /** z value drawn at the vertical centre. */
  zc: number
}

const TILT = 0.25

export function project(cam: Camera, x: number, y: number, z: number): [number, number, number] {
  const c = Math.cos(cam.yaw)
  const s = Math.sin(cam.yaw)
  const u = c * x - s * y
  const depth = s * x + c * y
  const v = (z - cam.zc) * Math.cos(TILT) + depth * Math.sin(TILT)
  return [cam.cx + u * cam.scale, cam.cy - v * cam.scale, depth]
}

/** Fit the attractor for this ρ into a w × h canvas. */
export function fitCamera(w: number, h: number, rho: number, yaw: number): Camera {
  const r = Math.max(rho, 2)
  const halfX = 0.8 * r + 6
  const halfZ = 0.95 * r + 6
  return { yaw, cx: w / 2, cy: h / 2, scale: Math.min(w / (2 * halfX), h / (2 * halfZ)) * 0.95, zc: 0.85 * r }
}
