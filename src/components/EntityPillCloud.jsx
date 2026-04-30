import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

// Animated pill cloud — pills appear one-by-one with a stagger.
// `pills` is an array of strings. `start` is a boolean to begin reveal.
// `staggerMs` is the delay between each pill.
// `variant` is 'mono' (default), 'success' or 'tag'.
export default function EntityPillCloud({ pills = [], start = true, staggerMs = 180, variant = 'mono' }) {
  const [visible, setVisible] = useState(0)

  useEffect(() => {
    if (!start) {
      setVisible(0)
      return
    }
    setVisible(0)
    const ts = []
    pills.forEach((_, i) => {
      ts.push(setTimeout(() => setVisible((v) => Math.max(v, i + 1)), 200 + i * staggerMs))
    })
    return () => ts.forEach(clearTimeout)
  }, [start, pills.length, staggerMs])

  const cls = variant === 'success' ? 'pill pill-success' : 'tag'

  return (
    <div className="flex flex-wrap gap-1.5">
      <AnimatePresence>
        {pills.slice(0, visible).map((p) => (
          <motion.span
            key={p}
            initial={{ opacity: 0, scale: 0.7, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
            className={cls}
          >
            {p}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}
