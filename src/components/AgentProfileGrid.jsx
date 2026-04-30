import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import AgentProfileCard from './AgentProfileCard'
import { TOPIC_CLUSTERS } from '../utils/data'

// Deterministic 3-topic affinity per persona — same logic the original
// StageB1AgentProfiles used; lifted into its own component so we can
// surface the cards underneath the stage event panel during Phase B.
function topicAffinitiesFor(persona) {
  const seed = (persona.id || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const picks = []
  for (let i = 0; i < 3; i++) picks.push(TOPIC_CLUSTERS[(seed + i * 3) % TOPIC_CLUSTERS.length])
  return picks
}

// Rolls in `allPersonas` as AgentProfileCards with a 90ms stagger.
// `start` toggles the reveal so cards re-animate when stage transitions to B1.
export default function AgentProfileGrid({ allPersonas, start, totalAgents }) {
  const [revealCount, setRevealCount] = useState(0)
  const gridRef = useRef(null)
  const sectionRef = useRef(null)

  useEffect(() => {
    if (!start || !allPersonas.length) {
      setRevealCount(0)
      return
    }
    setRevealCount(0)
    const ts = []
    allPersonas.forEach((_, i) => {
      // Slower stagger (420ms per card) — user feedback was that 260ms felt too
      // hectic; this gives each card ~half a second of solo screen time before
      // the next one starts entering.
      ts.push(setTimeout(() => setRevealCount((v) => Math.max(v, i + 1)), 480 + i * 420))
    })
    return () => ts.forEach(clearTimeout)
  }, [start, allPersonas.length])

  // Auto-scroll: keep the latest card in view by scrolling whichever container
  // (inner grid OR the page) needs to move. `scrollIntoView({block: 'nearest'})`
  // is the magic — it only scrolls when the element is actually off-screen,
  // and it walks UP through the layout so a card that's below the viewport
  // pulls the PAGE down too. Skips revealCount=1 so the grid starts at top.
  useEffect(() => {
    if (!gridRef.current || revealCount < 2) return
    // requestAnimationFrame so we run after framer-motion has placed the new
    // card in its final position.
    const raf = requestAnimationFrame(() => {
      const last = gridRef.current?.lastElementChild
      if (last && typeof last.scrollIntoView === 'function') {
        last.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
      }
    })
    return () => cancelAnimationFrame(raf)
  }, [revealCount])

  if (!start) return null

  return (
    <div ref={sectionRef} className="card" style={{ padding: 16 }}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="mono text-[10px] text-muted tracking-wider mb-0.5">AGENT PROFILES · DEEP CONTEXT</div>
          <div className="font-display text-lg font-semibold text-ink">Agent population — featured detail cards</div>
        </div>
        <div className="mono text-[11px] text-muted tabular">
          {revealCount} / {allPersonas.length} cards · {totalAgents?.toLocaleString?.() || ''} total agents
        </div>
      </div>
      <div ref={gridRef} className="grid grid-cols-2 lg:grid-cols-3 gap-3 max-h-[640px] overflow-y-auto scrollbar-thin pr-1">
        <AnimatePresence>
          {allPersonas.slice(0, revealCount).map((p, idx) => (
            <motion.div
              key={p.id}
              // Softer, longer entry — 900ms ease-in-out fade with a gentle 18px
              // upward drift so cards don't "pop"; they appear to settle in.
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            >
              <AgentProfileCard persona={p} country={p.country} topicAffinities={topicAffinitiesFor(p)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
