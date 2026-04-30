// Helpers for choreographed mock timing.

export function delay(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

// Generate a sequence of timestamps for the chat columns.
// Returns array of { index, delayMs } entries.
export function chatSchedule(messageCount, opts = {}) {
  const { initial = 600, between = 1100, jitter = 350 } = opts
  let t = initial
  const sched = []
  for (let i = 0; i < messageCount; i++) {
    sched.push({ index: i, delayMs: t })
    t += between + (Math.random() - 0.5) * 2 * jitter
  }
  return sched
}

// Format a current time-ish stamp for terminal lines.
export function nowStamp(offsetMs = 0) {
  const d = new Date(Date.now() + offsetMs)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  const ms = String(d.getMilliseconds()).padStart(3, '0')
  return `${hh}:${mm}:${ss}.${ms}`
}
