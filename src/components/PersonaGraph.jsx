import { useMemo, useEffect, useState, useRef, useCallback, memo } from 'react'
import { motion } from 'framer-motion'
import { COUNTRIES, buildKnowledgeGraph } from '../utils/data'
import { layoutGraph } from './PersonaGraph.layout'

// Memoized per-edge SVG renderer. `ed` and `onEdgeClick` are stable across renders
// (the edge object is identity-stable, and onEdgeClick is a useCallback in the parent),
// so the inline arrow handler created at render time is fine — it lives inside the
// memoized component and isn't a prop. React.memo bails when other visual props match.
const EdgeNode = memo(function EdgeNode({ ed, x1, y1, x2, y2, mx, my, stroke, strokeWidth, opacity, label, showLabel, labelColor, labelWeight, onEdgeClick }) {
  // Edge "draw-in" animation: stroke-dashoffset goes from full length → 0 on mount.
  // Length is approximated by the diagonal of the line's bounding box; SVG
  // dasharray supports any pattern length so we just use a sufficiently large value.
  const length = Math.hypot(x2 - x1, y2 - y1) || 200
  return (
    <g onClick={(e) => onEdgeClick(ed, e)} style={{ cursor: 'pointer' }}>
      <motion.line
        x1={x1} y1={y1} x2={x2} y2={y2}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={length}
        initial={{ strokeDashoffset: length, opacity: 0 }}
        animate={{ strokeDashoffset: 0, opacity }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
      />
      {showLabel && (
        <motion.text
          x={mx} y={my - 4}
          textAnchor="middle" fontSize="11" fill={labelColor} fontWeight={labelWeight}
          fontFamily="'JetBrains Mono', monospace" style={{ pointerEvents: 'none' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45, duration: 0.25 }}
        >
          {label}
        </motion.text>
      )}
    </g>
  )
})

// Memoized per-node SVG renderer. Same idea — bypasses reconciliation when the node's
// visual props are stable across renders (true for ~95% of nodes in any given frame).
const NodeRender = memo(function NodeRender({ n, x, y, r, color, isSpeaking, isSelected, isAnchor, isFeatured, dimmed, showLabel, label, onNodeClick }) {
  // Pop-in animation: each node mounts with a small overshoot (scale 0 → 1.15 → 1)
  // — MiroFish-style spring entrance per dot. Persisting nodes don't re-animate
  // because React.memo bails on identical props.
  return (
    <motion.g
      onClick={(e) => onNodeClick(n, e)}
      style={{ cursor: 'pointer', transformOrigin: `${x}px ${y}px` }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: dimmed ? 0.18 : 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 18, mass: 0.6 }}
    >
      {isSpeaking && (
        <circle cx={x} cy={y} r={r + 6} fill="none" stroke={color} strokeWidth={2} opacity={0.6}>
          <animate attributeName="r" from={r} to={r + 24} dur="1s" repeatCount="3" />
          <animate attributeName="opacity" from="0.95" to="0" dur="1s" repeatCount="3" />
        </circle>
      )}
      <circle cx={x} cy={y} r={r} fill={color} stroke={isSelected ? 'var(--ink)' : 'var(--surface)'} strokeWidth={isSelected ? 2.5 : isAnchor || isFeatured ? 1.2 : 0.6} />
      {showLabel && (
        <motion.text
          x={x} y={y + r + 9}
          textAnchor="middle"
          fontSize={isAnchor ? '13' : '8.5'}
          fill="var(--ink)"
          fontFamily="Inter, sans-serif"
          fontWeight={isAnchor || isSpeaking || isSelected ? 600 : 500}
          style={{ pointerEvents: 'none' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: dimmed ? 0.18 : 1 }}
          transition={{ delay: 0.18, duration: 0.32, ease: 'easeOut' }}
        >
          {label}
        </motion.text>
      )}
    </motion.g>
  )
})

// Persona stakeholder subtype color palette (MiroFish-style entity-type colors).
// Each role has a distinct color so the graph reads as a population mosaic.
const SUBTYPE_COLOR = {
  consumer:    '#dc2626', // red
  employee:    '#1d4ed8', // blue
  press:       '#9333ea', // purple
  regulator:   '#ea580c', // orange
  investor:    '#16a34a', // green
  ngo:         '#0ea5e9', // sky
  talent:      '#f59e0b', // amber
  partner:     '#475569', // slate
  // consumer-scenario subtypes
  influencer:  '#9333ea',
  critic:      '#dc2626',
  fan:         '#16a34a',
  family:      '#0ea5e9',
  friend:      '#06b6d4',
  shopkeeper:  '#475569',
  owner:       '#1d4ed8',
  analyst:     '#16a34a',
  dealer:      '#475569',
  athlete:     '#f59e0b',
  parent:      '#0ea5e9',
  creator:     '#9333ea',
  default:     '#475569',
}

const ANCHOR_COLOR = {
  Region: '#0ea5e9',
  Brand: '#ea580c',
}

// layoutGraph + hash01 + SUPER_REGION are now imported from ./PersonaGraph.layout
// (extracted so vitest tests can import them without dragging in React/framer-motion).

export default function PersonaGraph({
  countries = ['china', 'usa', 'india'],
  selectedPersonas = null,
  scenario,
  speakingPersonaId = null,
  crossTalk = null,
  showLabels = true,
  showEdgeLabels = false,
  highlightCountry = null,    // dim non-matching personas
  highlightPersonaIds = null, // Set of persona ids to highlight (for platform filter)
  revealCount = null,         // optional integer: only render the first N nodes (legacy)
  revealFraction = null,      // optional 0..1: render this fraction of nodes (progressive build)
  onSelect,
}) {
  // Render-loop guard: if this component re-renders >500x in <2s, throw so the
  // ErrorBoundary catches it instead of hanging Chrome.
  const renderCountRef = useRef({ count: 0, windowStart: 0 })
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const rc = renderCountRef.current
  if (now - rc.windowStart > 2000) { rc.count = 0; rc.windowStart = now }
  rc.count++
  if (rc.count > 500) {
    throw new Error(`PersonaGraph render loop detected: ${rc.count} renders in ${(now - rc.windowStart).toFixed(0)}ms`)
  }

  // Defer graph build to after first paint so navigation stays snappy regardless of node count.
  // buildKnowledgeGraph + layoutGraph both run synchronously; deferring them to useEffect
  // means the component mounts (empty canvas) → browser paints → then the graph fills in.
  const [graphState, setGraphState] = useState(() => ({
    allNodes: [], allEdges: [],
    positions: new Map(), W: 3600, H: 2400, superRegionLabels: {},
  }))
  useEffect(() => {
    const { nodes, edges } = buildKnowledgeGraph(scenario, countries, selectedPersonas)
    const layout = layoutGraph(nodes, edges, countries)
    setGraphState({ allNodes: nodes, allEdges: edges, ...layout })
  }, [scenario, countries, selectedPersonas]) // eslint-disable-line react-hooks/exhaustive-deps
  const { allNodes, allEdges, positions, W, H, superRegionLabels } = graphState

  // Compute how many nodes/edges to render based on revealFraction.
  // Phase A2 wave timeline:
  //   0.00 - 0.15  → anchors only (regions + brand pulse in)
  //   0.15 - 0.75  → personas reveal in country-cluster waves (one cluster swept at a time)
  //   0.75 - 1.00  → edges cascade in (lighting up between revealed nodes)
  const { nodes, edges } = useMemo(() => {
    const personaNodes = allNodes.filter((n) => n.type === 'Persona')
    const anchorNodes = allNodes.filter((n) => n.type !== 'Persona')

    // Anchors always show once revealFraction > 0 (or null = static use)
    const f = revealFraction
    const showAnchors = f === null || f >= 0
    const visibleAnchors = showAnchors ? anchorNodes : []

    // Persona reveal — cluster wave style during 0.15→0.75
    let personaLimit = personaNodes.length
    if (f !== null) {
      const personaPhase = (f - 0.15) / (0.75 - 0.15) // 0..1 across persona-reveal window
      const t = Math.max(0, Math.min(1, personaPhase))
      personaLimit = Math.floor(personaNodes.length * t)
    } else if (revealCount !== null) {
      personaLimit = Math.min(revealCount, personaNodes.length)
    }

    // Cluster-wave order: process country 1's personas in order, then country 2, etc.
    const orderedPersonas = []
    const byCountry = {}
    personaNodes.forEach((p) => {
      if (!byCountry[p.country]) byCountry[p.country] = []
      byCountry[p.country].push(p)
    })
    Object.values(byCountry).forEach((list) => {
      list.forEach((p) => orderedPersonas.push(p))
    })
    const visiblePersonas = orderedPersonas.slice(0, personaLimit)
    const visibleNodeIds = new Set([...visibleAnchors.map((n) => n.id), ...visiblePersonas.map((n) => n.id)])
    const visibleNodes = [...visibleAnchors, ...visiblePersonas]

    // Edge reveal — only in the last 25% of the timeline
    let edgeLimit = allEdges.length
    if (f !== null) {
      const edgePhase = (f - 0.75) / (1.0 - 0.75) // 0..1 across edge-reveal window
      const t = Math.max(0, Math.min(1, edgePhase))
      // Filter to edges where both endpoints are visible, then take a fraction
      const eligible = allEdges.filter((e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target))
      edgeLimit = Math.floor(eligible.length * t)
      return { nodes: visibleNodes, edges: eligible.slice(0, edgeLimit) }
    }
    const visibleEdges = allEdges.filter((e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target))
    return { nodes: visibleNodes, edges: visibleEdges }
  }, [allNodes, allEdges, revealCount, revealFraction])

  // Lookup map for nodes by id — avoids O(n²) edge endpoint scans on every render
  const nodesById = useMemo(() => {
    const m = new Map()
    for (const n of nodes) m.set(n.id, n)
    return m
  }, [nodes])

  // Pan / zoom state — start at fit-zoom so the whole graph is visible
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const panRef = useRef({ x: 0, y: 0 }) // shadow ref so lerp tick reads current value without closures
  const [zoom, setZoom] = useState(0.28)
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 })
  const containerRef = useRef(null)
  const [selected, setSelected] = useState(null) // {kind: 'node'|'edge', data}

  // Keep panRef in sync whenever pan state changes
  useEffect(() => { panRef.current = pan }, [pan])

  // Auto-scroll refs — no state needed; lerp runs in its own RAF loop
  const autoScrollCancelledRef = useRef(false)
  const targetPanRef = useRef(null)
  const lerpRafRef = useRef(null)
  const lastScrollCountryRef = useRef(null)
  const zoomRef = useRef(zoom)
  useEffect(() => { zoomRef.current = zoom }, [zoom])

  // Smooth lerp loop: glides pan toward targetPanRef at ~6% per frame.
  // RAF scheduling is OUTSIDE setPan updater to avoid React 18 StrictMode doubling side effects.
  const startLerpLoop = useCallback(() => {
    if (lerpRafRef.current) return
    const tick = () => {
      const target = targetPanRef.current
      if (!target || autoScrollCancelledRef.current) { lerpRafRef.current = null; return }
      const { x: px, y: py } = panRef.current
      const dx = target.x - px
      const dy = target.y - py
      if (Math.abs(dx) < 0.6 && Math.abs(dy) < 0.6) {
        lerpRafRef.current = null
        panRef.current = target
        setPan(target)
        return
      }
      const next = { x: px + dx * 0.06, y: py + dy * 0.06 }
      panRef.current = next
      setPan(next)
      lerpRafRef.current = requestAnimationFrame(tick)
    }
    lerpRafRef.current = requestAnimationFrame(tick)
  }, [])

  // Auto-scroll lerp DISABLED while diagnosing /run freeze. The lerp's setPan-per-frame
  // triggers PersonaGraph re-renders at 60fps during cluster-wave reveal — combined with
  // ~200 SVG elements at TARGET=15, that's the most likely freeze source.
  useEffect(() => {
    return
    // eslint-disable-next-line no-unreachable
    const isActive = revealFraction !== null && revealFraction > 0 && revealFraction < 1
    if (revealFraction !== null && revealFraction < 0.02) {
      autoScrollCancelledRef.current = false
      lastScrollCountryRef.current = null
    }
    if (!isActive || autoScrollCancelledRef.current) return
    if (!containerRef.current) return
    const personaNodes = nodes.filter((n) => n.type === 'Persona')
    if (personaNodes.length === 0) return
    const lastPersona = personaNodes[personaNodes.length - 1]
    if (lastPersona.country === lastScrollCountryRef.current) return
    lastScrollCountryRef.current = lastPersona.country
    const pos = positions.get(lastPersona.id)
    if (!pos) return
    const cw = containerRef.current.clientWidth
    const ch = containerRef.current.clientHeight
    const z = zoomRef.current
    targetPanRef.current = { x: cw / 2 - pos.x * z, y: ch / 2 - pos.y * z }
    startLerpLoop()
  }, [nodes, startLerpLoop]) // eslint-disable-line react-hooks/exhaustive-deps

  // Fit-to-view: zoom to the actual node bounding box (not full W×H canvas) so
  // small node counts render large enough to read names.
  useEffect(() => {
    if (!containerRef.current) return
    if (positions.size === 0) return
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const p of positions.values()) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
    }
    const padding = 240
    const bw = Math.max(1, (maxX - minX) + padding * 2)
    const bh = Math.max(1, (maxY - minY) + padding * 2)
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const cw = containerRef.current.clientWidth
    const ch = containerRef.current.clientHeight
    const z = Math.min(cw / bw, ch / bh, 0.95)
    setZoom(z)
    setPan({ x: cw / 2 - cx * z, y: ch / 2 - cy * z })
  }, [positions]) // eslint-disable-line react-hooks/exhaustive-deps

  const onMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    autoScrollCancelledRef.current = true // user takes manual control; stop lerp
    if (lerpRafRef.current) { cancelAnimationFrame(lerpRafRef.current); lerpRafRef.current = null }
    setIsDragging(true)
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: panRef.current.x, panY: panRef.current.y }
  }, [])

  const onMouseMove = useCallback((e) => {
    if (!isDragging) return
    const dx = e.clientX - dragStartRef.current.x
    const dy = e.clientY - dragStartRef.current.y
    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy })
  }, [isDragging])

  const onMouseUp = useCallback(() => setIsDragging(false), [])

  const onWheel = useCallback((e) => {
    e.preventDefault()
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const delta = -e.deltaY * 0.001
    const newZoom = Math.max(0.2, Math.min(2.5, zoom * (1 + delta)))
    // Zoom toward mouse position
    const ratio = newZoom / zoom
    setPan({
      x: mx - (mx - pan.x) * ratio,
      y: my - (my - pan.y) * ratio,
    })
    setZoom(newZoom)
  }, [zoom, pan])

  function nodeColor(n) {
    if (n.type === 'Persona') {
      const sub = n.subtype || n.meta?.role_type || 'default'
      return SUBTYPE_COLOR[sub] || SUBTYPE_COLOR.default
    }
    return ANCHOR_COLOR[n.type] || '#888'
  }

  // Resolve all nodes that connect to the speaking persona
  const speakingId = speakingPersonaId ? `p:${speakingPersonaId}` : null

  // Stable click handlers — passed as props to memoized NodeRender/EdgeNode children.
  // Without useCallback the handler reference changes every parent render, defeating React.memo.
  const handleNodeClick = useCallback((n, e) => {
    e.stopPropagation()
    setSelected({ kind: 'node', data: n })
    onSelect?.({ kind: 'node', data: n })
  }, [onSelect])
  const handleEdgeClick = useCallback((ed, e) => {
    e.stopPropagation()
    setSelected({ kind: 'edge', data: ed })
    onSelect?.({ kind: 'edge', data: ed })
  }, [onSelect])

  function fit() {
    if (!containerRef.current || positions.size === 0) return
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const p of positions.values()) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
    }
    const padding = 240
    const bw = Math.max(1, (maxX - minX) + padding * 2)
    const bh = Math.max(1, (maxY - minY) + padding * 2)
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const cw = containerRef.current.clientWidth
    const ch = containerRef.current.clientHeight
    const z = Math.min(cw / bw, ch / bh, 1.5)
    setZoom(z)
    setPan({ x: cw / 2 - cx * z, y: ch / 2 - cy * z })
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden"
      style={{ cursor: isDragging ? 'grabbing' : 'grab', userSelect: 'none' }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      onWheel={onWheel}
      onClick={() => setSelected(null)}
    >
      {/* Dotted grid background — fixed, doesn't pan */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, var(--border) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          opacity: 0.5,
        }}
      />

      {/* Pan/zoom transformed SVG */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', overflow: 'visible' }}>
          <defs>
            <marker id="arrow-soft-2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--subtle)" opacity="0.7" />
            </marker>
          </defs>

          {/* SUPER-REGION LABELS — Europe / Americas / Asia / Global header pills above clusters */}
          {superRegionLabels && Object.entries(superRegionLabels).map(([s, p]) => (
            <g key={`super-${s}`}>
              <text
                x={p.cx}
                y={p.cy}
                textAnchor="middle"
                fontSize="22"
                fontWeight={700}
                fill="var(--muted)"
                fontFamily="'Space Grotesk', Inter, sans-serif"
                letterSpacing="0.1em"
                style={{ textTransform: 'uppercase', pointerEvents: 'none' }}
              >
                {s}
              </text>
            </g>
          ))}

          {/* EDGES — pre-computed selection-driven highlight set so we don't allocate
              a sorted copy of edges every frame; each <EdgeNode> is React.memo'd so
              edges whose visual props are unchanged skip reconciliation entirely. */}
          {edges.map((ed) => {
            const a = positions.get(ed.source)
            const b = positions.get(ed.target)
            if (!a || !b) return null
            const selectedNodeId = selected?.kind === 'node' ? selected.data.id : null
            const fadeOthers = !!selectedNodeId
            const isConnectedToSelectedNode = selectedNodeId && (ed.source === selectedNodeId || ed.target === selectedNodeId)
            const isSpeakingEdge = speakingId && (ed.source === speakingId || ed.target === speakingId)
            const isEdgeSelected = selected?.kind === 'edge' && selected.data.id === ed.id
            const showLabel = showEdgeLabels || isSpeakingEdge || isEdgeSelected || isConnectedToSelectedNode

            const aNode = nodesById.get(ed.source)
            const bNode = nodesById.get(ed.target)
            let edgeMatchesHighlight = true
            if (highlightCountry) {
              const aMatch = aNode && (aNode.country === highlightCountry || aNode.type === 'Brand')
              const bMatch = bNode && (bNode.country === highlightCountry || bNode.type === 'Brand')
              edgeMatchesHighlight = aMatch && bMatch
            }
            if (highlightPersonaIds) {
              const aMatch = aNode && aNode.type === 'Persona' && (highlightPersonaIds.has(aNode.id) || highlightPersonaIds.has(aNode.parent))
              const bMatch = bNode && bNode.type === 'Persona' && (highlightPersonaIds.has(bNode.id) || highlightPersonaIds.has(bNode.parent))
              edgeMatchesHighlight = aMatch || bMatch
            }
            const externalDim = (highlightCountry || highlightPersonaIds) && !edgeMatchesHighlight

            let stroke, strokeWidth, opacity, labelColor, labelWeight
            if (isConnectedToSelectedNode) {
              stroke = '#ec4899'; strokeWidth = 2.4; opacity = 1
              labelColor = '#ec4899'; labelWeight = 600
            } else if (isEdgeSelected) {
              stroke = 'var(--ink)'; strokeWidth = 3; opacity = 1
              labelColor = 'var(--ink)'; labelWeight = 400
            } else if (isSpeakingEdge) {
              stroke = 'var(--processing)'; strokeWidth = 2; opacity = 0.95
              labelColor = 'var(--muted)'; labelWeight = 400
            } else if (externalDim) {
              stroke = 'var(--subtle)'; strokeWidth = 0.8; opacity = 0.06
              labelColor = 'var(--muted)'; labelWeight = 400
            } else {
              stroke = 'var(--subtle)'; strokeWidth = 1.2; opacity = fadeOthers ? 0.12 : 0.45
              labelColor = 'var(--muted)'; labelWeight = 400
            }

            return (
              <EdgeNode
                key={ed.id}
                ed={ed}
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                mx={(a.x + b.x) / 2} my={(a.y + b.y) / 2}
                stroke={stroke} strokeWidth={strokeWidth} opacity={opacity}
                label={ed.label} showLabel={showLabel}
                labelColor={labelColor} labelWeight={labelWeight}
                onEdgeClick={handleEdgeClick}
              />
            )
          })}

          {/* NODES — plain SVG (no framer-motion per node) for perf at 1500+ nodes.
              Anchors and featured personas slightly larger; procedural dots smaller for density. */}
          {nodes.map((n) => {
            const pos = positions.get(n.id)
            if (!pos) return null
            const isSpeaking = n.id === speakingId
            const isSelected = selected?.kind === 'node' && selected.data.id === n.id
            const isAnchor = n.type === 'Region' || n.type === 'Brand'
            const isFeatured = n.kind === 'featured' || n.kind === 'named'
            const r = isAnchor ? 12 : isSpeaking ? 9 : isFeatured ? 6 : 4
            const color = nodeColor(n)
            // External highlight (country/platform tab in panel)
            let isMatchedHighlight = true
            if (highlightCountry && n.type === 'Persona' && n.country !== highlightCountry) isMatchedHighlight = false
            if (highlightCountry && n.type === 'Region' && n.country !== highlightCountry) isMatchedHighlight = false
            if (highlightPersonaIds && n.type === 'Persona' && !highlightPersonaIds.has(n.id) && !highlightPersonaIds.has(n.parent)) isMatchedHighlight = false
            const dimmed = (highlightCountry || highlightPersonaIds) && !isMatchedHighlight && !isAnchor
            // At TARGET=10 every dot is meant to read as a named character, so show
            // a label on every persona — anchors, featured, AND procedural.
            const showThisLabel = showLabels && !!(n.label) && (isAnchor || n.type === 'Persona' || isSpeaking || isSelected)
            const labelText = (n.label || '').length > 14 ? (n.label || '').slice(0, 12) + '…' : n.label
            return (
              <NodeRender
                key={n.id}
                n={n}
                x={pos.x}
                y={pos.y}
                r={r}
                color={color}
                isSpeaking={!!isSpeaking}
                isSelected={!!isSelected}
                isAnchor={isAnchor}
                isFeatured={isFeatured}
                dimmed={!!dimmed}
                showLabel={!!showThisLabel}
                label={labelText}
                onNodeClick={handleNodeClick}
              />
            )
          })}
        </svg>
      </div>

      {/* Zoom controls — bottom right */}
      <div
        className="absolute bottom-4 right-4 flex flex-col gap-1 mono text-xs"
        style={{ background: 'rgba(255,255,255,0.95)', border: '1px solid var(--border)', borderRadius: 8, padding: 4, backdropFilter: 'blur(6px)' }}
      >
        <button
          onClick={(e) => { e.stopPropagation(); setZoom((z) => Math.min(2.5, z * 1.2)) }}
          className="w-8 h-8 hover:bg-bg rounded flex items-center justify-center text-base"
          title="Zoom in"
        >＋</button>
        <button
          onClick={(e) => { e.stopPropagation(); setZoom((z) => Math.max(0.2, z * 0.85)) }}
          className="w-8 h-8 hover:bg-bg rounded flex items-center justify-center text-base"
          title="Zoom out"
        >−</button>
        <button
          onClick={(e) => { e.stopPropagation(); fit() }}
          className="w-8 h-8 hover:bg-bg rounded flex items-center justify-center text-[11px]"
          title="Fit to view"
        >⛶</button>
        <div className="px-1 text-center text-[10px] text-muted tabular">{Math.round(zoom * 100)}%</div>
      </div>

      {/* Legend overlay — top right. Shows stakeholder roles present in the graph. */}
      {(() => {
        const presentRoles = new Set()
        for (const n of nodes) {
          if (n.type !== 'Persona') continue
          const r = n.subtype || n.meta?.role_type
          if (r && SUBTYPE_COLOR[r]) presentRoles.add(r)
        }
        const roleList = Array.from(presentRoles).sort()
        return (
          <div className="absolute top-4 right-4 mono text-[10px]" style={{ background: 'rgba(255,255,255,0.92)', border: '1px solid var(--border)', borderRadius: 8, padding: 10, pointerEvents: 'none', maxWidth: 200 }}>
            <div className="text-[9px] text-muted tracking-wider mb-1.5">ENTITY TYPES</div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              {roleList.map((r) => (
                <div key={r} className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: SUBTYPE_COLOR[r] }} />
                  <span className="capitalize">{r}</span>
                </div>
              ))}
              {nodes.some((n) => n.type === 'Region') && (
                <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: ANCHOR_COLOR.Region }} />Region</div>
              )}
              {nodes.some((n) => n.type === 'Brand') && (
                <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: ANCHOR_COLOR.Brand }} />Subject</div>
              )}
            </div>
          </div>
        )
      })()}

      {/* Stats overlay — middle bottom */}
      <div className="absolute bottom-4 left-4 mono text-[10px] flex gap-3" style={{ background: 'rgba(255,255,255,0.92)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px' }}>
        <span><span className="text-ink font-semibold tabular">{nodes.length.toLocaleString()}</span> <span className="text-muted">nodes</span></span>
        <span className="text-subtle">·</span>
        <span><span className="text-ink font-semibold tabular">{edges.length.toLocaleString()}</span> <span className="text-muted">edges</span></span>
        <span className="text-subtle">·</span>
        <span className="text-muted">drag to pan · scroll to zoom</span>
      </div>

      {/* Build counter — only shows during active reveal (Phase A2) */}
      {revealFraction !== null && revealFraction > 0 && revealFraction < 1 && (
        <div
          className="absolute top-4 left-4 mono text-[11px]"
          style={{ background: 'rgba(255,255,255,0.95)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="w-1.5 h-1.5 rounded-full bg-processing animate-pulse-soft" />
            <span className="text-muted tracking-wider text-[9px]">GRAPH BUILD</span>
          </div>
          <div className="flex items-baseline gap-3">
            <div>
              <span className="text-ink font-semibold tabular">{nodes.length.toLocaleString()}</span>
              <span className="text-muted text-[10px] ml-1">/ {allNodes.length.toLocaleString()} entities</span>
            </div>
            <span className="text-subtle">·</span>
            <div>
              <span className="text-ink font-semibold tabular">{edges.length.toLocaleString()}</span>
              <span className="text-muted text-[10px] ml-1">edges</span>
            </div>
          </div>
          <div className="mt-1.5 h-1 bg-bg rounded-full overflow-hidden" style={{ width: 220 }}>
            <div
              className="h-full bg-ink"
              style={{ width: `${Math.round(revealFraction * 100)}%`, transition: 'width 100ms linear' }}
            />
          </div>
        </div>
      )}

      {/* Selection panel — right side */}
      {selected && (
        <motion.div
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          className="absolute top-20 right-4 w-80"
          style={{ background: 'rgba(255,255,255,0.98)', border: '1px solid var(--border)', borderRadius: 10, padding: 16, boxShadow: '0 8px 24px rgba(0,0,0,0.06)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between mb-3">
            <div className="mono text-[10px] text-muted tracking-wider">{selected.kind === 'edge' ? 'RELATIONSHIP' : 'NODE'}</div>
            <button onClick={(e) => { e.stopPropagation(); setSelected(null) }} className="mono text-xs text-muted hover:text-ink">×</button>
          </div>
          {selected.kind === 'node' ? (
            <>
              <div className="font-display font-semibold text-lg text-ink leading-tight">{selected.data.label}</div>
              <div className="mono text-[10px] text-muted mt-0.5">{selected.data.type}</div>
              {selected.data.meta && (
                <div className="mt-3 space-y-1 text-xs text-ink">
                  {selected.data.meta.role_type && <div><span className="text-muted">Role:</span> {selected.data.meta.role_type}</div>}
                  {selected.data.meta.age && <div><span className="text-muted">Age:</span> {selected.data.meta.age}</div>}
                  {selected.data.meta.role && <div><span className="text-muted">Title:</span> {selected.data.meta.role}</div>}
                  {selected.data.meta.city && <div><span className="text-muted">Location:</span> {selected.data.meta.city}</div>}
                </div>
              )}
              {selected.data.country && (
                <div className="mt-3 text-xs">
                  <span className="text-muted">Region:</span> {COUNTRIES[selected.data.country]?.flag} {COUNTRIES[selected.data.country]?.name}
                </div>
              )}
              <div className="mt-3 mono text-[10px] text-muted">{edges.filter((e) => e.source === selected.data.id || e.target === selected.data.id).length} connections</div>
            </>
          ) : (
            <>
              <div className="font-display font-semibold text-base leading-tight mb-1">
                {nodesById.get(selected.data.source)?.label}
                <span className="mono text-xs text-muted mx-2">→</span>
                {selected.data.label}
                <span className="mono text-xs text-muted mx-2">→</span>
                {nodesById.get(selected.data.target)?.label}
              </div>
              <div className="mt-3 space-y-1 text-xs">
                <div><span className="text-muted">Label:</span> <span className="mono">{selected.data.label}</span></div>
                <div><span className="text-muted">Source type:</span> {nodesById.get(selected.data.source)?.type}</div>
                <div><span className="text-muted">Target type:</span> {nodesById.get(selected.data.target)?.type}</div>
                <div className="mono text-[10px] text-muted mt-2">{selected.data.id}</div>
              </div>
            </>
          )}
        </motion.div>
      )}
    </div>
  )
}
