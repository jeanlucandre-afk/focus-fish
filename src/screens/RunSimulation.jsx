import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Header from '../components/Header'
import StatusPill from '../components/StatusPill'
import TerminalLog from '../components/TerminalLog'
import EntityPillCloud from '../components/EntityPillCloud'
import StagedCounter from '../components/StagedCounter'
import AgentProfileCard from '../components/AgentProfileCard'
import CountrySessionCard from '../components/CountrySessionCard'
import PersonaGraph from '../components/PersonaGraph'
import PersonaGraphErrorBoundary from '../components/PersonaGraphErrorBoundary'
import ChatMessage from '../components/ChatMessage'
import StageEventCard from '../components/StageEventCard'
import AgentProfileGrid from '../components/AgentProfileGrid'
import {
  COUNTRIES,
  ENTITY_TYPES,
  RELATION_TYPES,
  TOPIC_CLUSTERS,
  getCombinedMessageStream,
  getCrossTalkEvents,
  isPublicPlatform,
  avatarUrl,
  generateProceduralPersonas,
} from '../utils/data'
import { useRun } from '../context/RunContext'

// Phase / sub-stage state machine.
// Phases: A1, A2 = Graph Build. B1..B4 = Env Setup. C = Live Sim. DONE.
const STAGES = ['A1', 'A2', 'B1', 'B2', 'B3', 'B4', 'C', 'DONE']

const SUB_STAGE_DURATIONS = {
  A1: 2500,  // Ontology pills pop in
  A2: 12000, // GraphRAG progressive cluster-wave reveal + edge cascade
  B1: 3300,  // Agent profiles
  B2: 1500,  // Stimulus config
  B3: 2400,  // Activation orchestration
  B4: 1200,  // Environment ready
}

// Stable timestamp helpers — used to lay out the rich console log
// with sequential timestamps (each stage advances seconds from a base time)
function stampAt(baseDate, offsetSec) {
  const d = new Date(baseDate.getTime() + offsetSec * 1000)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

// MiroFish-style PanoramaSearch console log script.
// Each stage emits a batch of INFO lines progressively (60ms inter-line delay).
function buildLogScript({ scenarioId, totalNodes, totalEdges, countries, baseDate }) {
  const at = (s) => stampAt(baseDate, s)
  const upper = scenarioId.replace(/-/g, '_').toUpperCase()
  return {
    A1: [
      { time: at(0), level: 'INFO', text: `PanoramaSearch broad search: ${scenarioId.replace(/-/g, ' ')} stakeholder reaction modeling cultural context...` },
      { time: at(0), level: 'INFO', text: `Ontology service online · entity types=9 · relation types=6` },
      { time: at(1), level: 'INFO', text: `Embedding model: panorama-v3 (384d) loaded` },
    ],
    A2: [
      { time: at(2), level: 'INFO', text: `Building graph focusfish_${scenarioId.replace(/-/g, '_')}_q2...` },
      { time: at(2), level: 'INFO', text: `Inserting ${totalNodes.toLocaleString()} entity nodes` },
      { time: at(4), level: 'INFO', text: `Computing edge embeddings (panorama-v3, 384d)` },
      { time: at(7), level: 'INFO', text: `Retrieved ${totalNodes.toLocaleString()} nodes` },
      { time: at(8), level: 'INFO', text: `Retrieved ${totalEdges.toLocaleString()} edges` },
      { time: at(10), level: 'INFO', text: `Semantic clustering by stakeholder role complete` },
      { time: at(11), level: 'SUCCESS', text: `Graph build complete · indexed in ${countries.length} regions` },
    ],
    B1: [
      { time: at(13), level: 'INFO', text: `Profiling agents (${totalNodes.toLocaleString()} total)` },
      { time: at(14), level: 'INFO', text: `Topic clustering: 8 thematic clusters identified` },
      { time: at(15), level: 'SUCCESS', text: `Agent profiles complete · memory window 4096` },
    ],
    B2: [
      { time: at(16), level: 'INFO', text: `Loading stimulus ${upper}` },
      { time: at(17), level: 'INFO', text: `Stimulus encoded into 14 thematic vectors` },
      { time: at(17), level: 'INFO', text: `Channels open: public, private, leak` },
    ],
    B3: [
      { time: at(18), level: 'INFO', text: `Orchestrating activation sequence...` },
      { time: at(19), level: 'INFO', text: `Influence-rank computed across ${totalNodes.toLocaleString()} agents` },
      { time: at(20), level: 'SUCCESS', text: `Activation chain locked · 8 lead agents queued` },
    ],
    B4: [
      { time: at(21), level: 'INFO', text: `Environment ready · ${totalNodes.toLocaleString()} agents · 10 rounds queued` },
    ],
  }
}

const PHASE_LABEL = {
  A: 'Cultural Graph Build',
  B: 'Environment Setup',
  C: 'Live Simulation',
}

function Stage01Ontology({ active, done }) {
  return (
    <div className="card-strong">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="section-num">01</span>
          <span className="font-semibold">Cultural Ontology Generation</span>
        </div>
        <StatusPill status={done ? 'success' : active ? 'processing' : 'ready'} />
      </div>
      <div className="mono text-xs text-muted mb-1">POST /api/graph/ontology/generate</div>
      <div className="text-xs text-muted mb-3">LLM analyzes the scenario brief, extracts cultural axes, and synthesizes the ontology that the simulation will operate over.</div>

      <div className="mono text-[10px] text-muted mb-1.5 tracking-wider">GENERATED ENTITY TYPES</div>
      <EntityPillCloud pills={ENTITY_TYPES} start={active || done} variant="tag" />

      <div className="mono text-[10px] text-muted mt-3 mb-1.5 tracking-wider">GENERATED RELATION TYPES</div>
      <EntityPillCloud pills={RELATION_TYPES} start={active || done} variant="success" staggerMs={150} />

      {done && (
        <div className="mt-3 text-[11px] mono text-muted">{ENTITY_TYPES.length} entity · {RELATION_TYPES.length} relation types committed.</div>
      )}
    </div>
  )
}

function Stage02GraphRAG({ active, done, totalNodes }) {
  const target = totalNodes
  return (
    <div className={`card ${active ? 'border-ink' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="section-num">02</span>
          <span className="font-semibold">Cultural GraphRAG Build</span>
        </div>
        <StatusPill status={done ? 'success' : active ? 'processing' : 'ready'} />
      </div>
      <div className="mono text-xs text-muted mb-1">POST /api/graph/build</div>
      <div className="text-xs text-muted mb-3">Chunks personas + scenario context, builds the relationship graph, forms persona-platform-demographic links.</div>
      <div className="grid grid-cols-3 gap-3 pt-2">
        <div className="text-center">
          <div className="stat-num" style={{ fontSize: 26 }}><StagedCounter value={target} duration={2200} start={active || done} /></div>
          <div className="mono text-[10px] text-muted mt-1">PERSONA NODES</div>
        </div>
        <div className="text-center">
          <div className="stat-num" style={{ fontSize: 26 }}><StagedCounter value={47} duration={2200} start={active || done} /></div>
          <div className="mono text-[10px] text-muted mt-1">PLATFORM EDGES</div>
        </div>
        <div className="text-center">
          <div className="stat-num" style={{ fontSize: 26 }}><StagedCounter value={14} duration={2200} start={active || done} /></div>
          <div className="mono text-[10px] text-muted mt-1">DEMOGRAPHIC LINKS</div>
        </div>
      </div>
    </div>
  )
}

function StageB1AgentProfiles({ active, done, allPersonas, totalAgents }) {
  const [revealCount, setRevealCount] = useState(0)
  useEffect(() => {
    if (!(active || done)) {
      setRevealCount(0)
      return
    }
    const ts = []
    allPersonas.forEach((_, i) => {
      ts.push(setTimeout(() => setRevealCount((v) => Math.max(v, i + 1)), 200 + i * 90))
    })
    return () => ts.forEach(clearTimeout)
  }, [active, done, allPersonas.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pick a per-persona topic affinity sample by hashing the persona id deterministically
  function topicAffinitiesFor(persona) {
    const seed = (persona.id || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)
    const picks = []
    for (let i = 0; i < 3; i++) picks.push(TOPIC_CLUSTERS[(seed + i * 3) % TOPIC_CLUSTERS.length])
    return picks
  }

  return (
    <div className={`card ${active ? 'border-ink' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="section-num">03</span>
          <span className="font-semibold">Generate Agent Profiles</span>
        </div>
        <StatusPill status={done ? 'success' : active ? 'processing' : 'ready'} />
      </div>
      <div className="mono text-xs text-muted mb-1">POST /api/agents/profile</div>
      <div className="text-xs text-muted mb-3">Each persona gets a deep agent profile: topic affinities, value tags, platform habits, language style.</div>

      <div className="mono text-[10px] text-muted mb-1.5 tracking-wider">TOPIC CLUSTERS</div>
      <EntityPillCloud pills={TOPIC_CLUSTERS} start={active || done} variant="success" staggerMs={140} />

      <div className="mt-4">
        <div className="flex items-center justify-between mb-2">
          <div className="mono text-[10px] text-muted tracking-wider">AGENT PROFILES</div>
          <div className="mono text-[11px] text-muted">
            <StagedCounter value={revealCount} duration={250} start /> / {totalAgents} synthesized
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 max-h-[420px] overflow-y-auto scrollbar-thin pr-1">
          <AnimatePresence>
            {allPersonas.slice(0, revealCount).map((p) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <AgentProfileCard
                  persona={p}
                  country={p.country}
                  topicAffinities={topicAffinitiesFor(p)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

function StageB2Config({ active, done, scenario, countries }) {
  return (
    <div className={`card ${active ? 'border-ink' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="section-num">04</span>
          <span className="font-semibold">Generate Stimulus Config</span>
        </div>
        <StatusPill status={done ? 'success' : active ? 'processing' : 'ready'} />
      </div>
      <div className="mono text-xs text-muted mb-2">POST /api/simulation/configure</div>
      <pre className="mono text-[11px] bg-bg border border-border rounded p-3 leading-relaxed overflow-x-auto">
{`{
  "stimulus_id": "${scenario || 'coke-launch'}",
  "target_markets": ${JSON.stringify(countries)},
  "injection_platforms": "auto",
  "simulated_duration": "24h",
  "rounds": 10,
  "noise_floor": 0.12
}`}
      </pre>
    </div>
  )
}

function StageB3Orchestration({ active, done, personas }) {
  return (
    <div className={`card ${active ? 'border-ink' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="section-num">05</span>
          <span className="font-semibold">Initial Activation Orchestration</span>
        </div>
        <StatusPill status={done ? 'success' : active ? 'processing' : 'ready'} />
      </div>
      <div className="mono text-xs text-muted mb-1">POST /api/simulation/orchestrate</div>
      <div className="text-xs text-muted mb-3">Determines which agents see the stimulus first, ranked by platform reach + influence.</div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        {personas.slice(0, 8).map((p, i) => (
          <div key={p.id} className="flex items-center flex-shrink-0">
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={(active || done) ? { opacity: 1, x: 0 } : { opacity: 0 }}
              transition={{ delay: 0.1 + i * 0.12 }}
              className="flex flex-col items-center"
            >
              <img src={avatarUrl(p.id, p.country)} alt="" className="w-8 h-8 rounded-full border border-border bg-bg" />
              <span className="mono text-[9px] text-muted mt-1">{i + 1}</span>
            </motion.div>
            {i < 7 && <span className="mx-1 text-muted text-xs">→</span>}
          </div>
        ))}
      </div>
    </div>
  )
}

function StageB4Ready({ active, done, totalAgents, countries, totalRounds }) {
  return (
    <div className={`card ${active ? 'border-ink' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="section-num">06</span>
          <span className="font-semibold">Ready</span>
        </div>
        <StatusPill status={done ? 'success' : active ? 'processing' : 'ready'} />
      </div>
      <div className="mono text-xs text-muted mb-2">POST /api/simulation/start</div>
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          { v: totalAgents, l: 'AGENTS' },
          { v: countries.length, l: 'MARKETS' },
          { v: 1, l: 'STIMULUS' },
          { v: totalRounds, l: 'ROUNDS' },
        ].map((s) => (
          <div key={s.l}>
            <div className="stat-num tabular" style={{ fontSize: 22 }}>{s.v}</div>
            <div className="mono text-[10px] text-muted mt-0.5">{s.l}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ----- PHASE C — LIVE SIMULATION (canvas + floating sidebar) -----
function PhaseCLive({ countries, scenario, selectedPersonas, onComplete }) {
  const stream = useMemo(() => getCombinedMessageStream(countries, scenario, selectedPersonas), [countries, scenario, selectedPersonas])
  const crossTalkEvents = useMemo(() => getCrossTalkEvents(stream), [stream])
  const [visibleCount, setVisibleCount] = useState(0)
  const [round, setRound] = useState(0)
  const [crossTalk, setCrossTalk] = useState(null)
  const [logLines, setLogLines] = useState([])
  const [complete, setComplete] = useState(false)
  const [overviewMode, setOverviewMode] = useState('general') // 'general' | 'per-country' | 'by-stream'
  const [activeCountry, setActiveCountry] = useState(countries[0])
  const [activeStream, setActiveStream] = useState(null)
  const [activeCountryPlatform, setActiveCountryPlatform] = useState('All') // Per-country platform sub-tab
  const [showEdgeLabels, setShowEdgeLabels] = useState(false)
  const [recentlyJoined, setRecentlyJoined] = useState(new Set())
  const seenPersonasRef = useRef(new Set())
  // Auto-scroll the live chat: only when user is already pinned at the bottom
  // (within 60px) — preserves scroll position if they've scrolled up to read.
  const chatScrollRef = useRef(null)

  const totalRounds = 10

  // Per-country act counters
  const counters = useMemo(() => {
    const acc = { china: { pub: 0, priv: 0 }, usa: { pub: 0, priv: 0 }, india: { pub: 0, priv: 0 } }
    stream.slice(0, visibleCount).forEach((m) => {
      const isPub = isPublicPlatform(m.country, m.platform || '')
      acc[m.country] = acc[m.country] || { pub: 0, priv: 0 }
      if (isPub) acc[m.country].pub++
      else acc[m.country].priv++
    })
    return acc
  }, [stream, visibleCount])

  const speakingPersonaId = stream[visibleCount - 1]?.personaId ?? null

  // Auto-scroll the live chat — only when the user is already pinned at the
  // bottom (sticky-bottom behavior, like Slack/Discord). Uses INSTANT scroll
  // (not smooth) so consecutive messages can't overlap their scroll animations
  // and produce the "phase-out / stutter" the user reported. The sentinel-div
  // pattern + scrollIntoView keeps it bulletproof even when message height varies.
  const chatBottomRef = useRef(null)
  useEffect(() => {
    const el = chatScrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    if (distanceFromBottom < 120) {
      // requestAnimationFrame so we run AFTER React commits the new message DOM
      // — otherwise we scroll to the height before the new node is laid out.
      requestAnimationFrame(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' })
      })
    }
  }, [visibleCount])

  // Reveal messages over time
  useEffect(() => {
    if (!stream.length) return
    let cancelled = false
    setVisibleCount(0)
    setRound(0)
    setComplete(false)
    setLogLines([])
    const ts = []
    const stamp = () => {
      const d = new Date()
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`
    }
    const initialLog = [
      { time: stamp(), text: '[Phase C] Round 1/10 starting — public + private channels open' },
    ]
    setLogLines(initialLog)

    let acc = 600
    stream.forEach((m, i) => {
      ts.push(setTimeout(() => {
        if (cancelled) return
        setVisibleCount((v) => Math.max(v, i + 1))
        // Tick the round every (length / 10) messages
        const r = Math.min(totalRounds, Math.ceil(((i + 1) / stream.length) * totalRounds))
        setRound(r)
        // Cross-talk
        const ev = crossTalkEvents.find((e) => e.atIndex === i)
        if (ev) {
          setCrossTalk(ev)
          setLogLines((prev) => [...prev, { time: stamp(), text: `[${ev.fromCountry.toUpperCase()}→${ev.toCountry.toUpperCase()}] cross-talk: ${m.persona.nameRoman} on ${m.platform}` }])
        }
        // Log line
        const tag = isPublicPlatform(m.country, m.platform) ? 'pub' : 'priv'
        setLogLines((prev) => [...prev, {
          time: stamp(),
          text: `[${m.country.toUpperCase()}-${tag}] ${m.persona.nameRoman} posted on ${m.platform}`,
        }])
      }, acc))
      acc += 700 + Math.random() * 600
    })
    ts.push(setTimeout(() => {
      if (cancelled) return
      setComplete(true)
      setLogLines((prev) => [...prev, { time: stamp(), kind: 'success', text: 'Simulation complete · all channels closed · ready for report' }])
      onComplete?.()
    }, acc + 400))
    return () => {
      cancelled = true
      ts.forEach(clearTimeout)
    }
  }, [stream, crossTalkEvents, onComplete])

  // Top streams (platforms) detected from the message stream
  const streamsList = useMemo(() => {
    const platformCounts = {}
    stream.forEach((m) => { platformCounts[m.platform] = (platformCounts[m.platform] || 0) + 1 })
    return Object.entries(platformCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p]) => p)
  }, [stream])

  // Initialize active stream when streamsList becomes available
  useEffect(() => {
    if (!activeStream && streamsList.length) setActiveStream(streamsList[0])
  }, [streamsList, activeStream])

  // Track new voices: when a persona speaks for the first time, flag them as "joining"
  useEffect(() => {
    if (visibleCount === 0) return
    const lastMsg = stream[visibleCount - 1]
    if (!lastMsg) return
    const personaId = lastMsg.personaId
    if (!seenPersonasRef.current.has(personaId)) {
      seenPersonasRef.current.add(personaId)
      setRecentlyJoined((prev) => new Set([...prev, personaId]))
      // Remove "joined" badge after 4 seconds
      setTimeout(() => {
        setRecentlyJoined((prev) => {
          const next = new Set(prev)
          next.delete(personaId)
          return next
        })
      }, 4000)
    }
  }, [visibleCount, stream])

  // Per-country platform list (auto-detected from messages)
  const countryPlatforms = useMemo(() => {
    const counts = {}
    stream.forEach((m) => {
      if (m.country !== activeCountry) return
      counts[m.platform] = (counts[m.platform] || 0) + 1
    })
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([p, c]) => ({ platform: p, count: c }))
  }, [stream, activeCountry])

  // Reset per-country platform filter when country changes
  useEffect(() => {
    setActiveCountryPlatform('All')
  }, [activeCountry])

  // Filter visible messages based on overview mode
  const visibleStream = useMemo(() => {
    const all = stream.slice(0, visibleCount)
    if (overviewMode === 'general') return all
    if (overviewMode === 'per-country') {
      let filtered = all.filter((m) => m.country === activeCountry)
      if (activeCountryPlatform !== 'All') {
        filtered = filtered.filter((m) => m.platform === activeCountryPlatform)
      }
      return filtered
    }
    if (overviewMode === 'by-stream') return all.filter((m) => m.platform === activeStream)
    return all
  }, [stream, visibleCount, overviewMode, activeCountry, activeStream, activeCountryPlatform])

  const totalActs = visibleCount

  return (
    <div className="space-y-3">
      {/* CANVAS — graph fills the wide canvas, floating panel pinned right */}
      <div className="card relative overflow-hidden" style={{ padding: 0, height: 640 }}>
        {/* Graph fills entire canvas */}
        <div className="absolute inset-0">
          <PersonaGraphErrorBoundary>
            <PersonaGraph
              countries={countries}
              scenario={scenario}
              selectedPersonas={selectedPersonas}
              speakingPersonaId={speakingPersonaId}
              crossTalk={crossTalk}
              showEdgeLabels={showEdgeLabels}
              highlightCountry={overviewMode === 'per-country' ? activeCountry : null}
              highlightPersonaIds={overviewMode === 'by-stream' && activeStream ? new Set(stream.filter((m) => m.platform === activeStream).map((m) => m.personaId).map((id) => `p:${id}`)) : null}
            />
          </PersonaGraphErrorBoundary>
        </div>

        {/* Top-left status indicator + edge label toggle */}
        <div className="absolute top-4 left-4 flex items-center gap-2">
          <div className="flex items-center gap-2 mono text-[11px] bg-surface border border-border rounded px-2 py-1.5" style={{ background: 'rgba(255,255,255,0.92)' }}>
            <span className={`w-2 h-2 rounded-full ${complete ? 'bg-success' : 'bg-processing animate-pulse-soft'}`} />
            <span className="text-muted">{complete ? 'sync stable' : 'GraphRAG memory updating'}</span>
            <span className="mx-1 text-subtle">·</span>
            <span className="text-ink">{visibleCount}/{stream.length} acts</span>
          </div>
          <label className="flex items-center gap-1.5 mono text-[11px] bg-surface border border-border rounded px-2 py-1.5 cursor-pointer hover:border-ink" style={{ background: 'rgba(255,255,255,0.92)' }}>
            <input type="checkbox" checked={showEdgeLabels} onChange={(e) => setShowEdgeLabels(e.target.checked)} className="w-3 h-3 accent-black" />
            <span className="text-muted">Show edge labels</span>
          </label>
        </div>

        {/* Bottom-left legend */}
        <div className="absolute bottom-4 left-4 flex gap-3 mono text-[10px] bg-surface/85 border border-border rounded px-2 py-1.5" style={{ background: 'rgba(255,255,255,0.85)' }}>
          {countries.map((c) => {
            const region = COUNTRIES[c]
            return (
              <span key={c} className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full bg-${c === 'us-corporate' ? 'usa' : c}`} style={{ background: `var(--${c === 'us-corporate' ? 'usa' : c})` }} />
                {region?.flag} {region?.name}
              </span>
            )
          })}
        </div>

        {/* FLOATING PANEL — right-pinned over graph */}
        <div
          className="absolute top-4 right-4 flex flex-col"
          style={{
            width: 380,
            maxHeight: 'calc(100% - 32px)',
            background: 'rgba(255,255,255,0.95)',
            backdropFilter: 'blur(8px)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            boxShadow: '0 8px 24px rgba(0,0,0,0.06)',
          }}
        >
          {/* Pill toggle */}
          <div className="px-3 pt-3 pb-2">
            <div className="flex bg-bg rounded p-0.5 border border-border">
              {[
                { id: 'general', label: 'General' },
                { id: 'per-country', label: 'Country' },
                { id: 'by-stream', label: 'Stream' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setOverviewMode(opt.id)}
                  className={`flex-1 py-1.5 text-[11px] font-medium rounded transition-all ${
                    overviewMode === opt.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* General Overview */}
          {overviewMode === 'general' && (
            <>
              <div className="px-4 pb-2">
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {countries.map((c) => (
                    <div key={c} className="text-center text-[10px] mono py-1 px-1 rounded bg-bg border border-border">
                      <div>{COUNTRIES[c]?.flag}</div>
                      <div className="tabular text-ink mt-0.5">{(counters[c]?.pub ?? 0) + (counters[c]?.priv ?? 0)}</div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between mono text-[11px]">
                  <span className="text-muted">Round</span>
                  <span className="tabular text-ink font-semibold">{complete ? totalRounds : round}/{totalRounds}</span>
                </div>
              </div>
              <div ref={chatScrollRef} className="border-t border-border px-3 py-2 flex-1 overflow-y-auto scrollbar-thin">
                <div className="mono text-[9px] text-muted tracking-wider mb-1.5">LIVE STREAM · ALL REGIONS</div>
                <div className="space-y-1.5">
                  <AnimatePresence initial={false}>
                    {(() => {
                      // Compute the slice ONCE so the same i offset can drive both the
                      // stream-index lookup (for cross-talk events) AND the React key.
                      const last12 = visibleStream.slice(-12)
                      const baseIdx = Math.max(0, visibleStream.length - last12.length)
                      return last12.map((m, i) => {
                        const streamIdx = baseIdx + i
                        const ev = crossTalkEvents.find((e) => e.atIndex === streamIdx)
                        const isNew = recentlyJoined.has(m.personaId)
                        // STABLE key: derived from the message's identity in the full
                        // stream (country + persona + originalIndex), not its slice
                        // position. Was previously `${personaId}-${i}-${streamIdx}`,
                        // which CHANGED every time the slice shifted (after 12 msgs)
                        // — that's what caused AnimatePresence to re-fade the whole
                        // list ("phasing") when the stream rolled over to a new country.
                        const k = `${m.country}:${m.personaId}:${m.originalIndex ?? streamIdx}`
                        return (
                          <motion.div
                            key={k}
                            layout
                            initial={{ opacity: 0, x: -4 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.28, ease: 'easeOut' }}
                            className="text-[11px]"
                          >
                            {ev && (
                              <div className="mono text-[9px] text-processing mb-0.5">🌐 {ev.label}</div>
                            )}
                            <div className="flex items-baseline gap-1.5">
                              {isNew && <span className="text-[8px] mono px-1 rounded bg-success-bg text-success">🆕 NEW</span>}
                              <span>{COUNTRIES[m.country]?.flag}</span>
                              <span className="font-medium text-ink truncate flex-shrink-0">{m.persona?.nameRoman}</span>
                              <span className="mono text-[9px] text-muted flex-shrink-0">{m.platform}</span>
                            </div>
                            <div className={`text-[11px] text-ink leading-snug pl-5 ${m.country === 'china' ? 'cn' : ''}`}>{m.text}</div>
                          </motion.div>
                        )
                      })
                    })()}
                  </AnimatePresence>
                  {/* Sentinel for auto-scroll — kept just below the last message
                      so scrollIntoView can target it directly. */}
                  <div ref={chatBottomRef} aria-hidden="true" />
                </div>
              </div>
            </>
          )}

          {/* Per-Country */}
          {overviewMode === 'per-country' && (
            <>
              <div className="px-3 pb-2">
                <div className="mono text-[9px] text-muted tracking-wider mb-1.5">COUNTRY</div>
                <div className="flex flex-wrap gap-1">
                  {countries.map((c) => (
                    <button
                      key={c}
                      onClick={() => setActiveCountry(c)}
                      className={`text-[11px] mono px-2 py-1 rounded border transition-all ${
                        activeCountry === c ? 'border-ink bg-ink text-white' : 'border-border hover:border-muted'
                      }`}
                    >
                      {COUNTRIES[c]?.flag} {COUNTRIES[c]?.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Platform sub-tabs within the active country */}
              <div className="px-3 pb-2">
                <div className="mono text-[9px] text-muted tracking-wider mb-1.5">PLATFORMS IN {COUNTRIES[activeCountry]?.name?.toUpperCase()}</div>
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => setActiveCountryPlatform('All')}
                    className={`text-[10px] mono px-2 py-1 rounded border transition-all ${
                      activeCountryPlatform === 'All' ? 'border-ink bg-ink text-white' : 'border-border hover:border-muted'
                    }`}
                  >
                    All <span className={activeCountryPlatform === 'All' ? 'text-white/70' : 'text-muted'}>{countryPlatforms.reduce((acc, p) => acc + p.count, 0)}</span>
                  </button>
                  {countryPlatforms.map((p) => (
                    <button
                      key={p.platform}
                      onClick={() => setActiveCountryPlatform(p.platform)}
                      className={`text-[10px] mono px-2 py-1 rounded border transition-all flex items-center gap-1 ${
                        activeCountryPlatform === p.platform ? 'border-ink bg-ink text-white' : 'border-border hover:border-muted'
                      }`}
                    >
                      <span>{p.platform}</span>
                      <span className={activeCountryPlatform === p.platform ? 'text-white/70' : 'text-muted'}>{p.count}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="px-4 pb-2 grid grid-cols-3 gap-2 mono text-[10px] text-center">
                <div className="py-1.5 rounded bg-bg border border-border">
                  <div className="text-muted">Round</div>
                  <div className="tabular text-ink mt-0.5">{complete ? totalRounds : round}/{totalRounds}</div>
                </div>
                <div className="py-1.5 rounded bg-bg border border-border">
                  <div className="text-muted">Public</div>
                  <div className="tabular text-ink mt-0.5">{counters[activeCountry]?.pub ?? 0}</div>
                </div>
                <div className="py-1.5 rounded bg-bg border border-border">
                  <div className="text-muted">Private</div>
                  <div className="tabular text-ink mt-0.5">{counters[activeCountry]?.priv ?? 0}</div>
                </div>
              </div>
              <div className="border-t border-border px-3 py-2 flex-1 overflow-y-auto scrollbar-thin">
                <div className="mono text-[9px] text-muted tracking-wider mb-1.5">
                  {COUNTRIES[activeCountry]?.flag} {COUNTRIES[activeCountry]?.name?.toUpperCase()} STREAM
                  {activeCountryPlatform !== 'All' && <span className="text-ink"> · {activeCountryPlatform}</span>}
                </div>
                <div className="space-y-1.5">
                  <AnimatePresence>
                    {visibleStream.slice(-12).map((m, i) => {
                      const isNew = recentlyJoined.has(m.personaId)
                      return (
                        <motion.div
                          key={`${m.personaId}-${i}`}
                          initial={{ opacity: 0, x: -4 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="text-[11px]"
                        >
                          <div className="flex items-baseline gap-1.5">
                            {isNew && <span className="text-[8px] mono px-1 rounded bg-success-bg text-success">🆕 NEW</span>}
                            <span className="font-medium text-ink truncate">{m.persona?.nameRoman}</span>
                            <span className="mono text-[9px] text-muted">{m.platform}</span>
                          </div>
                          <div className={`text-[11px] text-ink leading-snug ${m.country === 'china' ? 'cn' : ''}`}>{m.text}</div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                  {visibleStream.length === 0 && (
                    <div className="text-[11px] text-muted italic">No activity yet for {COUNTRIES[activeCountry]?.name}.</div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* By-Stream */}
          {overviewMode === 'by-stream' && (
            <>
              <div className="px-3 pb-2">
                <div className="mono text-[9px] text-muted tracking-wider mb-1.5">PLATFORM</div>
                <div className="flex flex-wrap gap-1">
                  {streamsList.map((p) => {
                    const cnt = stream.slice(0, visibleCount).filter((m) => m.platform === p).length
                    return (
                      <button
                        key={p}
                        onClick={() => setActiveStream(p)}
                        className={`text-[11px] mono px-2 py-1 rounded border transition-all flex items-center gap-1 ${
                          activeStream === p ? 'border-ink bg-ink text-white' : 'border-border hover:border-muted'
                        }`}
                      >
                        <span>{p}</span>
                        <span className={`tabular ${activeStream === p ? 'text-white/70' : 'text-muted'}`}>{cnt}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="px-4 pb-2 grid grid-cols-3 gap-2 mono text-[10px] text-center">
                <div className="py-1.5 rounded bg-bg border border-border">
                  <div className="text-muted">Posts</div>
                  <div className="tabular text-ink mt-0.5">{visibleStream.length}</div>
                </div>
                <div className="py-1.5 rounded bg-bg border border-border">
                  <div className="text-muted">Voices</div>
                  <div className="tabular text-ink mt-0.5">{new Set(visibleStream.map((m) => m.personaId)).size}</div>
                </div>
                <div className="py-1.5 rounded bg-bg border border-border">
                  <div className="text-muted">Regions</div>
                  <div className="tabular text-ink mt-0.5">{new Set(visibleStream.map((m) => m.country)).size}</div>
                </div>
              </div>
              <div className="border-t border-border px-3 py-2 flex-1 overflow-y-auto scrollbar-thin">
                <div className="mono text-[9px] text-muted tracking-wider mb-1.5">{activeStream?.toUpperCase()} · cross-country activity</div>
                <div className="space-y-1.5">
                  <AnimatePresence initial={false}>
                    {visibleStream.slice(-14).map((m) => {
                      const isNew = recentlyJoined.has(m.personaId)
                      const isCJK = m.country === 'china'
                      // Same stable-key fix as the all-regions view above —
                      // identity-based, not slice-position-based, so messages
                      // don't re-fade when the slice rolls over.
                      const k = `${m.country}:${m.personaId}:${m.originalIndex ?? m.text}`
                      return (
                        <motion.div
                          key={k}
                          layout
                          initial={{ opacity: 0, x: -4 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.28, ease: 'easeOut' }}
                          className="text-[11px]"
                        >
                          <div className="flex items-baseline gap-1.5">
                            {isNew && <span className="text-[8px] mono px-1 rounded bg-success-bg text-success">🆕 NEW</span>}
                            <span>{COUNTRIES[m.country]?.flag}</span>
                            <span className={`font-medium text-ink truncate ${isCJK ? 'cn' : ''}`}>{m.persona?.nameRoman}</span>
                            <span className="mono text-[9px] text-muted">· {m.persona?.role?.split(',')[0] || ''}</span>
                          </div>
                          <div className={`text-[11px] text-ink leading-snug pl-5 ${isCJK ? 'cn' : ''}`}>{m.text}</div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                  {visibleStream.length === 0 && (
                    <div className="text-[11px] text-muted italic">No activity yet on {activeStream}.</div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom: terminal log */}
      <TerminalLog lines={logLines.slice(-10)} title="SIMULATION DASHBOARD" projectId={`sim_${scenario}`} />
    </div>
  )
}

// Procedural target — must match TARGET_PERSONAS_PER_COUNTRY in data.js
const TARGET_PER_COUNTRY = 10

// ----- MAIN SCREEN -----
export default function RunSimulation() {
  const navigate = useNavigate()
  const { countries, scenario, selectedPersonas } = useRun()

  const [stage, setStage] = useState('A1')
  const [simComplete, setSimComplete] = useState(false)
  const [phaseALog, setPhaseALog] = useState([])
  const [awaitingNext, setAwaitingNext] = useState(null) // 'A' = waiting after Phase A, 'B' = waiting after Phase B
  const [revealFraction, setRevealFraction] = useState(0) // 0..1 — controls progressive graph build-up during Phase A2

  // Base time for the simulation run — all log/card timestamps derive from this
  const baseDateRef = useRef(new Date())

  const selectedAgentCount = useMemo(() => {
    return countries.reduce((acc, c) => {
      const sel = selectedPersonas?.[c] ?? COUNTRIES[c]?.personas?.map((p) => p.id) ?? []
      return acc + sel.length
    }, 0)
  }, [countries, selectedPersonas])

  // Total nodes/edges in the procedural graph build (visible in the entity counter)
  const totalGraphAgents = countries.length * TARGET_PER_COUNTRY
  const totalGraphEdges = Math.floor(totalGraphAgents * 3.1)

  // Use the procedural total as the top-line agent count throughout the run UI
  const totalAgents = totalGraphAgents

  // `allPersonas` mirrors the graph dot population exactly — featured personas
  // first, then procedural top-up to TARGET_PER_COUNTRY per country. Both the
  // graph and the agent-profile-card grid below render from this same list,
  // so dot count, names, and card count always match.
  const allPersonas = useMemo(() => {
    const out = []
    countries.forEach((c) => {
      const sel = selectedPersonas?.[c] ?? COUNTRIES[c]?.personas?.map((p) => p.id) ?? []
      const featured = (COUNTRIES[c]?.personas || []).filter((p) => sel.includes(p.id))
      featured.forEach((p) => out.push({ ...p, country: c, kind: 'featured' }))
      const need = Math.max(0, TARGET_PER_COUNTRY - featured.length)
      if (need > 0) {
        const procedural = generateProceduralPersonas(c, need, scenario)
        procedural.forEach((p) => out.push({ ...p, country: c, kind: 'procedural' }))
      }
    })
    return out
  }, [countries, selectedPersonas, scenario])

  const sampleAgent = allPersonas.find((p) => p.country === 'china') || allPersonas[0]

  // Per-stage timestamps — synchronized with buildLogScript offsets
  const stageStamps = useMemo(() => {
    const base = baseDateRef.current
    return {
      A1: stampAt(base, 0),
      A2: stampAt(base, 2),
      B1: stampAt(base, 13),
      B2: stampAt(base, 16),
      B3: stampAt(base, 18),
      B4: stampAt(base, 21),
    }
  }, [])

  // Stage progression — pauses for user click between phases.
  useEffect(() => {
    let cancelled = false
    const phaseAOrder = ['A1', 'A2']
    setStage('A1')
    let timeouts = []
    function runPhase(order, onDone) {
      let idx = 0
      const advance = () => {
        idx++
        if (cancelled) return
        if (idx >= order.length) {
          onDone()
          return
        }
        setStage(order[idx])
        timeouts.push(setTimeout(advance, SUB_STAGE_DURATIONS[order[idx]] || 1500))
      }
      timeouts.push(setTimeout(advance, SUB_STAGE_DURATIONS[order[0]] || 1500))
    }
    // Run Phase A then advance to A_DONE (so all sub-stages show BUILD COMPLETE) and pause
    runPhase(phaseAOrder, () => {
      if (cancelled) return
      setStage('A_DONE')
      setAwaitingNext('A')
    })
    return () => {
      cancelled = true
      timeouts.forEach(clearTimeout)
    }
  }, [])

  // Triggered by user click after Phase A
  function continueToPhaseB() {
    setAwaitingNext(null)
    setStage('B1')
    let cancelled = false
    const phaseBOrder = ['B1', 'B2', 'B3', 'B4']
    let idx = 0
    const timeouts = []
    const advance = () => {
      idx++
      if (cancelled) return
      if (idx >= phaseBOrder.length) {
        setStage('B_DONE')
        setAwaitingNext('B')
        return
      }
      setStage(phaseBOrder[idx])
      timeouts.push(setTimeout(advance, SUB_STAGE_DURATIONS[phaseBOrder[idx]] || 1500))
    }
    timeouts.push(setTimeout(advance, SUB_STAGE_DURATIONS.B1 || 1500))
  }

  // Triggered by user click after Phase B
  function startSimulation() {
    setAwaitingNext(null)
    setStage('C')
  }

  // Phase A2 — progressive node generation animation
  useEffect(() => {
    if (stage === 'A1') {
      setRevealFraction(0)
      return
    }
    if (stage === 'A2') {
      // Animate fraction from 0 → 1 over the A2 duration so nodes pop in one-by-one.
      // Quantize to 60 steps (5 fps for 12s) so React bails out of redundant re-renders;
      // each step still corresponds to ~2 personas appearing — visually smooth, but
      // avoids 720 reconciliations of a 400+ SVG-element graph per build cycle.
      const startTs = performance.now()
      const duration = SUB_STAGE_DURATIONS.A2 || 3200
      const STEPS = 60
      let raf
      const tick = (now) => {
        const t = Math.min(1, (now - startTs) / duration)
        const stepped = Math.round(t * STEPS) / STEPS
        setRevealFraction(stepped) // React.setState bails when value === prev (Object.is)
        if (t < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
      return () => cancelAnimationFrame(raf)
    }
    // After A2, all nodes shown
    setRevealFraction(1)
  }, [stage])

  // Phase A/B log lines — emit MiroFish-style PanoramaSearch INFO lines progressively (60ms inter-line)
  useEffect(() => {
    const script = buildLogScript({
      scenarioId: scenario,
      totalNodes: totalGraphAgents,
      totalEdges: totalGraphEdges,
      countries,
      baseDate: baseDateRef.current,
    })
    const lines = script[stage]
    if (!lines) return
    if (stage === 'A1') setPhaseALog([])
    const ts = []
    lines.forEach((ln, i) => {
      ts.push(setTimeout(() => {
        setPhaseALog((prev) => [...prev, {
          time: ln.time,
          kind: ln.level === 'SUCCESS' ? 'success' : 'info',
          text: `INFO: ${ln.text}`,
        }])
      }, 80 + i * 60))
    })
    return () => ts.forEach(clearTimeout)
  }, [stage, scenario, totalGraphAgents, totalGraphEdges, countries])

  const phase = stage[0] // 'A', 'B', 'C', 'DONE'
  const phaseLabel = PHASE_LABEL[phase] || ''

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        status={simComplete ? 'Simulation Complete' : phase === 'C' ? 'Live Simulation' : 'Simulating...'}
        statusKind={simComplete ? 'success' : 'processing'}
      />

      <main className="flex-1 px-6 py-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-end justify-between mb-5">
            <div className="flex items-center gap-3">
              <span className="section-num">04</span>
              <h2 className="font-display text-2xl font-semibold text-ink">Run Simulation</h2>
              <StatusPill status={simComplete ? 'success' : 'running'} label={simComplete ? 'COMPLETE' : `PHASE ${phase}`} />
              <span className="mono text-xs text-muted">· {phaseLabel}</span>
            </div>
            <div className="mono text-xs text-muted tabular">
              <span>Step</span> <span className="text-ink">4/6</span>
            </div>
          </div>

          {phase !== 'C' ? (
            <div className="grid grid-cols-12 gap-5">
              {/* LEFT: graph during phase A/B */}
              <div className="col-span-5">
                <div className="card" style={{ padding: 16, height: 540 }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="mono text-xs text-muted">Cultural Knowledge Graph</span>
                    <span className="mono text-[11px] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-processing animate-pulse-soft" />
                      <span className="text-muted">building</span>
                    </span>
                  </div>
                  <div className="h-[92%]">
                    <PersonaGraphErrorBoundary>
                      <PersonaGraph
                        countries={countries}
                        scenario={scenario}
                        selectedPersonas={selectedPersonas}
                        revealFraction={stage === 'A1' ? 0 : stage === 'A2' ? revealFraction : 1}
                      />
                    </PersonaGraphErrorBoundary>
                  </div>
                </div>
              </div>

              {/* RIGHT: MiroFish-style stage event cards — timestamped, key/value rows */}
              <div className="col-span-7 space-y-3 overflow-y-auto scrollbar-thin" style={{ maxHeight: 540 }}>
                <StageEventCard
                  title="ONTOLOGY PRIMED"
                  timestamp={stageStamps.A1}
                  status={stage === 'A1' ? 'active' : stage > 'A1' ? 'done' : 'pending'}
                  rows={[
                    { label: 'Scenario', value: <span className="mono">{scenario}</span> },
                    { label: 'Entity types', value: ENTITY_TYPES.length },
                    { label: 'Relation types', value: RELATION_TYPES.length },
                    { label: 'Embedding model', value: <span className="mono">panorama-v3 · 384d</span> },
                  ]}
                >
                  <EntityPillCloud pills={ENTITY_TYPES} start={stage >= 'A1'} variant="tag" />
                </StageEventCard>

                {stage >= 'A2' && (
                  <StageEventCard
                    title="GRAPH BUILD"
                    timestamp={stageStamps.A2}
                    status={stage === 'A2' ? 'active' : stage > 'A2' ? 'done' : 'pending'}
                    rows={[
                      { label: 'Source', value: <span className="mono text-[11px]">scenario_{scenario}.context</span> },
                      { label: 'Target nodes', value: <span className="tabular">{totalGraphAgents.toLocaleString()}</span> },
                      { label: 'Cluster count', value: countries.length },
                      { label: 'Edges (target)', value: <span className="tabular">{totalGraphEdges.toLocaleString()}</span> },
                      { label: 'Status', value: stage === 'A2' ? 'streaming entities…' : 'complete' },
                    ]}
                  />
                )}

                {stage >= 'B1' && (
                  <StageEventCard
                    title="AGENT PROFILES READY"
                    timestamp={stageStamps.B1}
                    status={stage === 'B1' ? 'active' : stage > 'B1' ? 'done' : 'pending'}
                    rows={[
                      { label: 'Agents', value: <span className="tabular">{totalGraphAgents.toLocaleString()}</span> },
                      { label: 'Featured', value: <span className="tabular">{selectedAgentCount}</span> },
                      { label: 'Topic clusters', value: TOPIC_CLUSTERS.length },
                      { label: 'Memory window', value: '4,096' },
                      { label: 'Tools enabled', value: '4 · search, recall, rerank, summarize' },
                    ]}
                  >
                    <EntityPillCloud pills={TOPIC_CLUSTERS} start={stage >= 'B1'} variant="success" staggerMs={140} />
                  </StageEventCard>
                )}

                {stage >= 'B2' && (
                  <StageEventCard
                    title="STIMULUS CONFIG"
                    timestamp={stageStamps.B2}
                    status={stage === 'B2' ? 'active' : stage > 'B2' ? 'done' : 'pending'}
                    rows={[
                      { label: 'Stimulus', value: <span className="mono">{(scenario || '').replace(/-/g, '_').toUpperCase()}</span> },
                      { label: 'Markets', value: countries.map((c) => COUNTRIES[c]?.name || c).join(', ') },
                      { label: 'Rounds', value: 10 },
                      { label: 'Noise floor', value: '0.12' },
                      { label: 'Channels', value: 'public · private · leak' },
                    ]}
                  />
                )}

                {stage >= 'B3' && (
                  <StageEventCard
                    title="ACTIVATION ORCHESTRATION"
                    timestamp={stageStamps.B3}
                    status={stage === 'B3' ? 'active' : stage > 'B3' ? 'done' : 'pending'}
                    rows={[
                      { label: 'Sequence', value: '8 lead agents' },
                      { label: 'First mover', value: allPersonas[0]?.nameRoman ? `${allPersonas[0].nameRoman} (${allPersonas[0].country})` : '—' },
                      { label: 'Influence rank', value: 'reach × platform-affinity × cross-cluster' },
                    ]}
                  >
                    <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-thin">
                      {allPersonas.slice(0, 8).map((p, i) => (
                        <div key={p.id} className="flex items-center flex-shrink-0">
                          <motion.div
                            initial={{ opacity: 0, x: -8 }}
                            animate={(stage === 'B3' || stage > 'B3') ? { opacity: 1, x: 0 } : { opacity: 0 }}
                            transition={{ delay: 0.1 + i * 0.12 }}
                            className="flex flex-col items-center"
                          >
                            <img src={avatarUrl(p.id, p.country)} alt="" className="w-7 h-7 rounded-full border border-border bg-bg" />
                            <span className="mono text-[9px] text-muted mt-0.5">{i + 1}</span>
                          </motion.div>
                          {i < 7 && <span className="mx-0.5 text-muted text-xs">→</span>}
                        </div>
                      ))}
                    </div>
                  </StageEventCard>
                )}

                {stage >= 'B4' && (
                  <StageEventCard
                    title="ENVIRONMENT READY"
                    timestamp={stageStamps.B4}
                    status={stage === 'B4' ? 'active' : stage > 'B4' ? 'done' : 'pending'}
                    rows={[
                      { label: 'Total agents', value: <span className="tabular">{totalGraphAgents.toLocaleString()}</span> },
                      { label: 'Markets', value: countries.length },
                      { label: 'Stimulus', value: 1 },
                      { label: 'Rounds queued', value: 10 },
                    ]}
                  />
                )}

                {/* Inter-phase CTA — Phase A complete. Lives at the bottom of the
                    right column (next to GRAPH BUILD card) so the user's eye stays
                    in the right column instead of jumping full-width. */}
                <AnimatePresence>
                  {awaitingNext === 'A' && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                      className="card-strong flex items-center justify-between gap-3"
                      style={{ padding: '12px 14px' }}
                    >
                      <div className="min-w-0">
                        <div className="font-display font-semibold text-sm text-ink">Phase A complete</div>
                        <div className="text-xs text-muted truncate">Cultural graph ready · {totalAgents} agents</div>
                      </div>
                      <button onClick={continueToPhaseB} className="btn btn-primary text-sm flex-shrink-0" style={{ padding: '6px 12px' }}>Continue →</button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Agent profile cards — full-width, rolls in once Phase B starts (B1). */}
              {stage >= 'B1' && (
                <div className="col-span-12 mt-2">
                  <AgentProfileGrid
                    allPersonas={allPersonas}
                    start={stage >= 'B1'}
                    totalAgents={totalGraphAgents}
                  />
                </div>
              )}

              {/* Inter-phase CTA — Phase B complete. Sits directly under the agent
                  profile grid so the page reads top-to-bottom: graph → cards → CTA. */}
              <AnimatePresence>
                {awaitingNext === 'B' && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className="col-span-12 card-strong flex items-center justify-between gap-3 mt-2"
                    style={{ padding: '14px 16px' }}
                  >
                    <div className="min-w-0">
                      <div className="font-display font-semibold text-sm text-ink">Phase B complete · Environment ready</div>
                      <div className="text-xs text-muted truncate">{totalAgents} agent profiles · {countries.length} markets · 10 rounds queued</div>
                    </div>
                    <button onClick={startSimulation} className="btn btn-primary text-sm flex-shrink-0" style={{ padding: '6px 12px' }}>Begin simulation →</button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Setup terminal log lives at the bottom of the run dashboard. */}
              <div className="col-span-12 mt-2">
                <TerminalLog lines={phaseALog.slice(-10)} title="SETUP DASHBOARD" projectId={`sim_${scenario}`} />
              </div>
            </div>
          ) : (
            <PhaseCLive
              countries={countries}
              scenario={scenario}
              selectedPersonas={selectedPersonas}
              onComplete={() => setSimComplete(true)}
            />
          )}

          {/* Generate Report CTA */}
          <AnimatePresence>
            {simComplete && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                className="mt-6 card-strong flex items-center justify-between"
              >
                <div>
                  <div className="font-display font-semibold text-lg">Simulation Complete</div>
                  <div className="text-sm text-muted">
                    {totalAgents} agents · {countries.length} markets · 10 rounds simulated · cross-cultural interactions captured
                  </div>
                </div>
                <button onClick={() => navigate('/insights')} className="btn btn-large btn-primary">
                  Generate Report →
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}

function stampNow() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`
}
