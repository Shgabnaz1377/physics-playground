/**
 * A shared queue that runs jobs in idle time, a few at a time while the
 * browser says it has time to spare, so many small start-up jobs (such as
 * building gallery thumbnails) never block the main thread together.
 */
const jobs: (() => unknown)[] = []
let pumping = false

interface Deadline {
  timeRemaining(): number
}

function later(cb: (d: Deadline) => void) {
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) window.requestIdleCallback(cb, { timeout: 300 })
  else setTimeout(() => cb({ timeRemaining: () => 8 }), 16)
}

function pump() {
  later(async (deadline) => {
    // Always run at least one job, then more while the idle period lasts.
    do {
      const job = jobs.shift()
      if (job) await job()
    } while (jobs.length && deadline.timeRemaining() > 6)
    if (jobs.length) pump()
    else pumping = false
  })
}

/** Queue a job; `urgent` jobs (say, something now on screen) go to the front. */
export function runWhenIdle(job: () => unknown, urgent = false): void {
  const i = jobs.indexOf(job)
  if (i >= 0) {
    if (!urgent) return
    jobs.splice(i, 1)
  }
  if (urgent) jobs.unshift(job)
  else jobs.push(job)
  if (!pumping) {
    pumping = true
    pump()
  }
}
