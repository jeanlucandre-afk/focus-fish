import { useEffect, useRef, useState } from 'react'

// Number that animates from 0 to `value` using requestAnimationFrame.
// `start` triggers the animation. `duration` in ms.
export default function StagedCounter({ value = 0, duration = 1500, start = true, prefix = '', suffix = '', className = '' }) {
  const [n, setN] = useState(0)
  const rafRef = useRef(null)

  useEffect(() => {
    if (!start) {
      setN(0)
      return
    }
    const target = Number(value) || 0
    const t0 = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / duration)
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3)
      setN(Math.round(target * eased))
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick)
      }
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [start, value, duration])

  return (
    <span className={`tabular ${className}`}>{prefix}{n}{suffix}</span>
  )
}
