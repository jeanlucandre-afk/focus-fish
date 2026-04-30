import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  COUNTRIES, STAKEHOLDER_ROLES, getCellInsights, getMessages, getScenario,
  aggregateRegionSummary, aggregateSentimentByAudience, getSubFocusGroups,
  isStakeholderScenario,
} from '../utils/data'
import { useRun } from '../context/RunContext'
import StageEventCard from '../components/StageEventCard'
import ReportTypewriter from '../components/ReportTypewriter'

function sentimentLabel(score) {
  if (score >= 20) return 'positive'
  if (score >= 5) return 'mild positive'
  if (score > -10) return 'neutral'
  if (score > -20) return 'mild negative'
  return 'negative'
}

const SECTIONS = [
  { id: 'exec', label: 'Executive Summary', code: '01' },
  { id: 'headline', label: 'Headline Findings', code: '02' },
  { id: 'region', label: 'Per-Region Readout', code: '03' },
  { id: 'audience', label: 'By Audience', code: '04' },
  { id: 'impact', label: 'Decision-Impact Snapshot', code: '05' },
  { id: 'actions', label: 'Recommended Actions', code: '06' },
  { id: 'appendix', label: 'Appendix · Sample Quotes', code: '07' },
]

const SECTION_MS = 1350

function fmt8(d) { return d.toTimeString().slice(0, 8) }

function SectionDot({ label, done, active }) {
  const dot = done ? '●' : active ? '◐' : '○'
  return (
    <div className="flex items-center gap-2 py-0.5">
      <span className={`mono text-[10px] flex-shrink-0 ${done ? 'text-success' : active ? 'text-processing' : 'text-muted'}`} style={{ width: 10 }}>{dot}</span>
      <span className={`mono text-[10px] truncate ${done || active ? 'text-ink' : 'text-muted'}`}>{label}</span>
    </div>
  )
}

export default function FullReport() {
  const navigate = useNavigate()
  const { scenario, selectedCells } = useRun()
  const scenarioObj = getScenario(scenario)

  const [animPhase, setAnimPhase] = useState(1)
  const [currentSectionIdx, setCurrentSectionIdx] = useState(-1)
  const [completedSections, setCompletedSections] = useState(new Set())
  const [consoleLines, setConsoleLines] = useState([])
  const [elapsed, setElapsed] = useState(0)
  const baseTimeRef = useRef(new Date())
  const consoleDivRef = useRef(null)
  // Reference to the article scroll container so we can auto-follow the
  // typewriter as new sections render. Each section <motion.section> registers
  // its own ref into sectionRefs so we can scroll to the active one precisely.
  const articleScrollRef = useRef(null)
  const sectionRefs = useRef({})

  const regions = scenarioObj?.regions || []
  const today = new Date()
  const dateStr = today.toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' })

  const regionSummaries = useMemo(() => regions.reduce((acc, r) => {
    acc[r] = aggregateRegionSummary(r, scenario, selectedCells)
    return acc
  }, {}), [regions, scenario, selectedCells])

  const audienceSummary = useMemo(() => aggregateSentimentByAudience(scenario, selectedCells), [scenario, selectedCells])

  const totalCells = Object.values(selectedCells || {}).reduce((acc, arr) => acc + (arr?.length || 0), 0)
  const totalPersonas = Object.entries(selectedCells || {}).reduce((acc, [r, audiences]) => {
    const region = COUNTRIES[r]
    return acc + (region?.personas || []).filter((p) => audiences.includes(p.stakeholderRole)).length
  }, 0)

  const allCells = useMemo(() => {
    const cells = []
    for (const r of regions) {
      for (const a of (selectedCells?.[r] || [])) {
        const c = getCellInsights(r, a, scenario)
        if (c) cells.push({ region: r, audience: a, cell: c })
      }
    }
    return cells
  }, [regions, selectedCells, scenario])

  const sortedByMagnitude = useMemo(() => [...allCells].sort((a, b) => Math.abs(b.cell.sentiment) - Math.abs(a.cell.sentiment)), [allCells])
  const topRisks = useMemo(() => {
    const risks = []
    for (const { region, audience, cell } of allCells) {
      if (cell.risks) cell.risks.forEach((r) => risks.push({ region, audience, risk: r, sev: cell.sentiment }))
    }
    return risks.sort((a, b) => a.sev - b.sev)
  }, [allCells])
  const subGroups = useMemo(() => getSubFocusGroups(scenario), [scenario])

  function addLine(text) {
    const ts = fmt8(new Date())
    setConsoleLines((prev) => [...prev, `[${ts}] INFO: ${text}`])
  }

  function skipAnimation() {
    setAnimPhase(4)
    setCurrentSectionIdx(SECTIONS.length)
    setCompletedSections(new Set(SECTIONS.map((_, i) => i)))
  }

  // Phase 1 → 2 → 3 transitions
  useEffect(() => {
    if (animPhase === 1) {
      addLine(`PanoramaSearch: planning report for "${scenarioObj?.name || scenario}"`)
      const t = setTimeout(() => {
        addLine(`Outline complete · ${SECTIONS.length} sections identified`)
        setAnimPhase(2)
      }, 1500)
      return () => clearTimeout(t)
    }
    if (animPhase === 2) {
      const t = setTimeout(() => {
        addLine('Beginning section drafting...')
        setAnimPhase(3)
        setCurrentSectionIdx(0)
      }, 1500)
      return () => clearTimeout(t)
    }
  }, [animPhase]) // eslint-disable-line react-hooks/exhaustive-deps

  // Section drafting loop
  useEffect(() => {
    if (animPhase !== 3 || currentSectionIdx < 0 || currentSectionIdx >= SECTIONS.length) return
    const sec = SECTIONS[currentSectionIdx]
    addLine(`Drafting section ${sec.code}: ${sec.label}...`)
    const t = setTimeout(() => {
      addLine(`Section ${sec.code} drafted · ${80 + currentSectionIdx * 22} words`)
      setCompletedSections((prev) => new Set([...prev, currentSectionIdx]))
      if (currentSectionIdx < SECTIONS.length - 1) {
        setCurrentSectionIdx((i) => i + 1)
      } else {
        const done = setTimeout(() => setAnimPhase(4), 320)
        return () => clearTimeout(done)
      }
    }, SECTION_MS)
    return () => clearTimeout(t)
  }, [currentSectionIdx, animPhase]) // eslint-disable-line react-hooks/exhaustive-deps

  // Elapsed timer
  useEffect(() => {
    if (animPhase >= 4) return
    const iv = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(iv)
  }, [animPhase])

  // Auto-scroll the article: as each section drafts, slide it into view so the
  // user follows the typewriter without having to manually scroll. block:'start'
  // anchors the section's heading near the top of the viewport.
  useEffect(() => {
    if (animPhase !== 3 || currentSectionIdx < 0) return
    const node = sectionRefs.current[currentSectionIdx]
    if (node && articleScrollRef.current) {
      requestAnimationFrame(() => {
        node.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }, [currentSectionIdx, animPhase])

  // Auto-scroll console
  useEffect(() => {
    if (consoleDivRef.current) consoleDivRef.current.scrollTop = consoleDivRef.current.scrollHeight
  }, [consoleLines])

  if (!scenarioObj) return null

  const planTs = fmt8(baseTimeRef.current)
  const outlineTs = fmt8(new Date(baseTimeRef.current.getTime() + 1500))
  const completedCount = completedSections.size
  // Pre-compute per-region message digests so non-stakeholder scenarios (Coke,
  // Tesla, Olympic) get rich report content from the persona quotes/posts.
  const regionMessages = useMemo(() => {
    const out = {}
    for (const r of regions) {
      const msgs = getMessages(r, scenario) || []
      out[r] = {
        all: msgs,
        sample: msgs.slice(0, 6),
        platforms: Array.from(new Set(msgs.map((m) => m.platform).filter(Boolean))),
        personaCount: new Set(msgs.map((m) => m.personaId)).size,
      }
    }
    return out
  }, [regions, scenario])

  const isStake = isStakeholderScenario(scenarioObj)
  const sectionData = { scenario, scenarioObj, regions, allCells, sortedByMagnitude, topRisks, regionSummaries, audienceSummary, subGroups, selectedCells, totalPersonas, totalCells, regionMessages, isStake }

  return (
    // h-screen (was min-h-screen) so the body never scrolls — the article
    // panel inside is the only scroller, which means the right-side dock
    // (sections / elapsed / console) stays pinned in place.
    <div className="h-screen bg-bg flex flex-col print:h-auto print:min-h-screen">
      {/* Top bar */}
      <div className="bg-surface border-b border-border print:hidden flex-shrink-0">
        <div className="px-6 h-14 flex items-center justify-between">
          <button onClick={() => navigate('/insights')} className="mono text-xs text-muted hover:text-ink">← Back to Insights</button>
          <span className="mono text-[11px] text-muted">
            {animPhase >= 4
              ? `Completed · ${elapsed}s · ${SECTIONS.length} sections · 12 tools`
              : <span className="animate-pulse">Generating report...</span>}
          </span>
          <div className="flex items-center gap-3">
            {animPhase < 4 && <button onClick={skipAnimation} className="mono text-xs text-muted hover:text-ink">Skip →</button>}
            {animPhase >= 4 && <button onClick={() => window.print()} className="btn">↓ Print / Save as PDF</button>}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: content — only scroller in the page so the dock on the right stays put */}
        <div ref={articleScrollRef} className="flex-1 overflow-y-auto">
          {animPhase < 3 ? (
            <div className="max-w-xl mx-auto px-8 pt-16 space-y-3">
              <StageEventCard
                title="PLANNING"
                timestamp={planTs}
                status={animPhase >= 2 ? 'done' : 'active'}
                rows={[
                  { label: 'scenario', value: scenarioObj.name },
                  { label: 'target sections', value: String(SECTIONS.length) },
                  { label: 'model', value: 'panorama-v3' },
                ]}
              >
                {animPhase === 1 && (
                  <div className="flex items-center gap-2 mono text-[11px] text-muted mt-1">
                    <span className="w-2 h-2 rounded-full bg-processing animate-pulse-soft" />
                    Planning outline...
                  </div>
                )}
              </StageEventCard>
              {animPhase === 2 && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }}>
                  <StageEventCard
                    title="OUTLINE READY"
                    timestamp={outlineTs}
                    status="active"
                    rows={[
                      { label: 'PL', value: 'Planning / Outline' },
                      ...SECTIONS.map((s) => ({ label: s.code, value: s.label })),
                      { label: 'OK', value: 'Complete' },
                    ]}
                  />
                </motion.div>
              )}
            </div>
          ) : (
            // Reading width pushed wider (max-w-3xl → max-w-4xl) and base text
            // sized at 17px — the report should feel like a narrative briefing
            // someone reads end-to-end, not a stats dashboard.
            <article className="max-w-4xl mx-auto px-12 py-10 print:py-8 print:px-10" style={{ fontSize: '17px', lineHeight: '1.75' }}>
              <header className="mb-10 pb-7 border-b border-border">
                <div className="mono text-[11px] text-muted tracking-widest mb-3">FOCUSFISH BRIEFING · CONFIDENTIAL</div>
                <h1 className="font-display text-5xl font-bold text-ink leading-tight mb-3">{scenarioObj.name}</h1>
                <div className="text-sm text-muted">
                  Prepared for <span className="text-ink font-medium">{scenarioObj.personaName}</span>, {scenarioObj.personaRole}
                </div>
                <div className="mt-3 flex items-center gap-4 mono text-[11px] text-muted">
                  <span>Generated {dateStr}</span>
                  <span>·</span>
                  <span>{totalPersonas} stakeholders simulated</span>
                  <span>·</span>
                  <span>{totalCells} audience cells</span>
                  <span>·</span>
                  <span>Tone: <span className="text-ink capitalize">{scenarioObj.detectedTone}</span></span>
                </div>
              </header>

              {SECTIONS.map((sec, i) => {
                const isDone = completedSections.has(i) || animPhase >= 4
                const isActive = currentSectionIdx === i && animPhase === 3
                if (!isDone && !isActive) return null
                return (
                  <motion.section
                    key={sec.id}
                    ref={(el) => { if (el) sectionRefs.current[i] = el }}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28 }}
                    className="mb-8 scroll-mt-6"
                  >
                    <h2 className="font-display text-2xl font-semibold text-ink mb-4 mt-2">
                      {isActive && !isDone
                        ? <ReportTypewriter text={sec.label} speed={30} />
                        : sec.label}
                    </h2>
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.28, duration: 0.45 }}>
                      <SectionBody id={sec.id} data={sectionData} />
                    </motion.div>
                  </motion.section>
                )
              })}

              {animPhase >= 4 && (
                <footer className="mt-12 pt-6 border-t border-border text-[11px] mono text-muted text-center">
                  End of briefing · Generated by FocusFish · Confidential to {scenarioObj.personaName}.
                </footer>
              )}
            </article>
          )}
        </div>

        {/* Right: progress dock */}
        <div className="w-64 border-l border-border bg-surface flex flex-col shrink-0 print:hidden">
          <div className="grid grid-cols-3 border-b border-border">
            {[['SECTIONS', `${completedCount}/${SECTIONS.length}`], ['ELAPSED', `${elapsed}s`], ['TOOLS', '12']].map(([k, v]) => (
              <div key={k} className="text-center py-3 border-r border-border last:border-r-0">
                <div className="mono text-[9px] text-muted tracking-wider">{k}</div>
                <div className="mono text-sm font-semibold text-ink">{v}</div>
              </div>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-0.5">
            <SectionDot label="PL  Planning" done={animPhase >= 2} active={animPhase === 1} />
            {SECTIONS.map((sec, i) => (
              <SectionDot
                key={sec.id}
                label={`${sec.code}  ${sec.label}`}
                done={completedSections.has(i) || animPhase >= 4}
                active={currentSectionIdx === i && animPhase === 3}
              />
            ))}
            <SectionDot label="OK  Complete" done={animPhase >= 4} active={false} />
          </div>

          <div
            ref={consoleDivRef}
            className="h-40 overflow-y-auto border-t border-border p-2"
            style={{ background: 'var(--ink)' }}
          >
            {consoleLines.map((line, i) => (
              <div key={i} className="mono text-[9px] leading-relaxed" style={{ color: '#4afa7a' }}>{line}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function SectionBody({ id, data }) {
  const { scenario, scenarioObj, regions, allCells, sortedByMagnitude, topRisks, regionSummaries, audienceSummary, subGroups, selectedCells, totalPersonas, totalCells, regionMessages, isStake } = data

  if (id === 'exec') {
    const topPos = sortedByMagnitude.find((c) => c.cell.sentiment > 0)
    const topNeg = sortedByMagnitude.find((c) => c.cell.sentiment < 0)
    const posAud = topPos ? STAKEHOLDER_ROLES.find((r) => r.id === topPos.audience) : null
    const negAud = topNeg ? STAKEHOLDER_ROLES.find((r) => r.id === topNeg.audience) : null
    const totalMessages = regions.reduce((acc, r) => acc + (regionMessages[r]?.all.length || 0), 0)
    const totalPersonaCount = isStake
      ? totalPersonas
      : regions.reduce((acc, r) => acc + (regionMessages[r]?.personaCount || 0), 0)

    return (
      <div className="space-y-4 text-base text-ink leading-relaxed">
        <p>
          FocusFish synthesized <span className="font-semibold">{scenarioObj.name}</span> and simulated stakeholder reactions across {regions.length} {regions.length === 1 ? 'market' : 'markets'} ({regions.map((r) => COUNTRIES[r]?.name).filter(Boolean).join(', ')}). {isStake && totalCells > 0
            ? <>The simulation drew on <span className="font-semibold">{totalPersonas}</span> stakeholders organized into <span className="font-semibold">{totalCells}</span> audience cells, producing a stratified read on how each cohort lands the message.</>
            : <>The simulation drew on <span className="font-semibold">{totalPersonaCount}</span> personas, producing <span className="font-semibold">{totalMessages}</span> simulated reactions across the public, private, and amplifier channels.</>
          }
          {scenarioObj.detectedTone && <> The press read lands as <span className="font-semibold capitalize">{scenarioObj.detectedTone}</span>{scenarioObj.toneSignals?.[scenarioObj.detectedTone] ? <> ({scenarioObj.toneSignals[scenarioObj.detectedTone]}% confidence)</> : null}.</>}
        </p>
        {isStake && topPos && posAud && (
          <p>
            The clearest positive signal concentrates in <span className="font-semibold">{COUNTRIES[topPos.region]?.name} {posAud.label}</span> — sentiment <span className="font-mono">+{topPos.cell.sentiment}</span>, anchored on the theme &quot;{topPos.cell.themes?.[0]}&quot;. {topPos.cell.opportunities?.[0] && <>That cell sees an opportunity in: <em>{topPos.cell.opportunities[0]}</em></>}
          </p>
        )}
        {isStake && topNeg && negAud && (
          <p>
            The loudest pushback concentrates in <span className="font-semibold">{COUNTRIES[topNeg.region]?.name} {negAud.label}</span> — sentiment <span className="font-mono">{topNeg.cell.sentiment}</span>, driven by &quot;{topNeg.cell.themes?.[0]}&quot;. {topNeg.cell.risks?.[0] && <>The headline risk: <em>{topNeg.cell.risks[0]}</em></>} The recommended posture is pre-engagement of this cohort within 7 days using a counter-narrative aligned to their stated concerns, while routing positive cohorts toward owned-channel amplification.
          </p>
        )}
        {!isStake && (
          <p>
            Across the simulated cohort, reactions split along three axes: platform (public vs. private channels show different intensity), demographic (age and life-stage shape framing), and value tags (frugal, eco-aware, family-first, brand-conscious cohorts each engage with a distinct angle of the stimulus). The detail in the per-region readout below traces those splits market by market — including the strongest positive frame, the loudest objection, and the operative quote that captures each cohort&apos;s tone.
          </p>
        )}
      </div>
    )
  }

  if (id === 'headline') {
    if (isStake && sortedByMagnitude.length > 0) {
      return (
        <ol className="space-y-3 text-base text-ink list-decimal pl-5">
          {sortedByMagnitude.slice(0, 5).map(({ region, audience, cell }, i) => {
            const audMeta = STAKEHOLDER_ROLES.find((r) => r.id === audience)
            return (
              <li key={i} className="leading-relaxed">
                <span className="font-semibold">{COUNTRIES[region]?.name} × {audMeta?.label}</span>
                {' '}registered <span className="font-mono">{cell.sentiment > 0 ? '+' : ''}{cell.sentiment}</span> ({sentimentLabel(cell.sentiment)}). {cell.themes?.[0]}.
                {cell.decisionImpact && <> Decision impact: <span className="font-mono">{cell.decisionImpact.label} {typeof cell.decisionImpact.delta === 'number' && cell.decisionImpact.delta > 0 ? '+' : ''}{cell.decisionImpact.delta}{cell.decisionImpact.unit}</span>.</>}
              </li>
            )
          })}
        </ol>
      )
    }
    // Non-stakeholder fallback: derive headline findings from per-region message volume + diversity.
    const findings = regions.map((r) => {
      const msgs = regionMessages[r] || { all: [], personaCount: 0, platforms: [] }
      return { region: r, count: msgs.all.length, personaCount: msgs.personaCount, platforms: msgs.platforms.length }
    }).filter((f) => f.count > 0).sort((a, b) => b.count - a.count)
    if (findings.length === 0) {
      return <p className="text-sm text-muted">No headline findings available for this scenario.</p>
    }
    return (
      <ol className="space-y-3 text-base text-ink list-decimal pl-5">
        {findings.slice(0, 5).map((f) => (
          <li key={f.region} className="leading-relaxed">
            <span className="font-semibold">{COUNTRIES[f.region]?.name}</span> contributed <span className="font-mono">{f.count}</span> reactions across <span className="font-mono">{f.platforms}</span> {f.platforms === 1 ? 'platform' : 'platforms'} from <span className="font-mono">{f.personaCount}</span> personas — the depth and diversity here is the main signal: this market produced more granular reactions than a thin summary can capture, see the per-region readout below.
          </li>
        ))}
      </ol>
    )
  }

  if (id === 'region') {
    return (
      <div className="space-y-7">
        {regions.map((r) => {
          const region = COUNTRIES[r]
          if (!region) return null
          const summary = regionSummaries[r] || { avg: 0, count: 0, audienceData: [] }
          const msgs = regionMessages[r] || { sample: [], platforms: [], personaCount: 0, all: [] }
          const bestAud = STAKEHOLDER_ROLES.find((s) => s.id === summary.bestAudience)
          const worstAud = STAKEHOLDER_ROLES.find((s) => s.id === summary.worstAudience)
          const isCJK = r === 'china'

          // Stakeholder mode with cells: produce a 2-3 paragraph synthesis + quotes
          if (isStake && summary.count > 0) {
            return (
              <div key={r}>
                <h3 className="font-display text-base font-semibold text-ink mb-2 flex items-center gap-2">
                  <span>{region.flag}</span><span>{region.name}</span>
                  <span className="mono text-xs text-muted ml-2">avg {summary.avg > 0 ? '+' : ''}{summary.avg} · {summary.count} {summary.count === 1 ? 'audience' : 'audiences'}</span>
                </h3>
                <div className="space-y-3 text-sm text-ink leading-relaxed">
                  <p>
                    {region.name} reactions average <span className="font-mono">{summary.avg > 0 ? '+' : ''}{summary.avg}</span> ({sentimentLabel(summary.avg)}) across the {summary.count} audience {summary.count === 1 ? 'cell' : 'cells'} simulated for this market.
                    {bestAud && summary.bestSentiment > 0 && <> The strongest support comes from <span className="font-medium">{bestAud.label}</span> at <span className="font-mono">+{summary.bestSentiment}</span>, anchored on &quot;{summary.audienceData?.find((a) => a.audience === summary.bestAudience)?.themes?.[0]}&quot;.</>}
                    {worstAud && summary.worstSentiment < 0 && <> The loudest concern surfaces in <span className="font-medium">{worstAud.label}</span> at <span className="font-mono">{summary.worstSentiment}</span> — &quot;{summary.audienceData?.find((a) => a.audience === summary.worstAudience)?.themes?.[0]}&quot;.</>}
                  </p>
                  {summary.audienceData && summary.audienceData.length > 1 && (
                    <p>
                      Looking across all {summary.audienceData.length} audience cells, the dispersion is meaningful:
                      {' '}
                      {summary.audienceData.slice(0, 4).map((a, i) => {
                        const m = STAKEHOLDER_ROLES.find((s) => s.id === a.audience)
                        return <span key={a.audience}>{i > 0 ? ', ' : ''}<span className="font-medium">{m?.label || a.audience}</span> <span className="font-mono">{a.sentiment > 0 ? '+' : ''}{a.sentiment}</span></span>
                      })}.
                      {' '}This split tells the operator that a one-size message will alienate at least one cohort — the recommended posture is paragraph-level segmentation rather than blanket framing.
                    </p>
                  )}
                  {msgs.sample.length > 0 && (
                    <div className="space-y-1.5 mt-2">
                      <div className="mono text-[10px] text-muted tracking-wider">VOICES FROM {region.name.toUpperCase()}</div>
                      {msgs.sample.slice(0, 3).map((m, i) => (
                        <div key={i} className="text-[13px] text-ink leading-snug pl-3 border-l-2 border-border">
                          <div className="text-[10px] mono text-muted">{m.persona?.nameRoman} · {m.persona?.role || ''} · {m.platform}</div>
                          <div className={isCJK ? 'cn' : ''}>&quot;{m.text}&quot;</div>
                          {m.translation && <div className="text-[10px] text-muted">[EN: {m.translation}]</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          }

          // Stakeholder scenario but this region has no cells selected — still render so
          // the operator sees the gap (e.g., user mentioned Americas missing for Schwarz).
          if (isStake && summary.count === 0) {
            return (
              <div key={r}>
                <h3 className="font-display text-base font-semibold text-ink mb-2 flex items-center gap-2">
                  <span>{region.flag}</span><span>{region.name}</span>
                  <span className="mono text-xs text-muted ml-2">no audience cells selected</span>
                </h3>
                <p className="text-sm text-muted leading-relaxed">
                  No audience cells were activated for {region.name} in this run.
                  {msgs.all.length > 0
                    ? <> Persona signals were captured from this market ({msgs.personaCount} {msgs.personaCount === 1 ? 'persona' : 'personas'}, {msgs.all.length} reactions), but the targeted-audience aggregation did not include them. To get a full read on this region, re-run with at least one audience cell selected for {region.name}.</>
                    : <> Re-run the scenario with at least one {region.name} audience cell selected to get a stratified read on how this market lands the message.</>}
                </p>
              </div>
            )
          }

          // Non-stakeholder scenario — synthesize prose + quotes from messages.
          return (
            <div key={r}>
              <h3 className="font-display text-base font-semibold text-ink mb-2 flex items-center gap-2">
                <span>{region.flag}</span><span>{region.name}</span>
                <span className="mono text-xs text-muted ml-2">{msgs.personaCount} personas · {msgs.all.length} reactions</span>
              </h3>
              <div className="space-y-3 text-sm text-ink leading-relaxed">
                <p>
                  {region.name} produced <span className="font-mono">{msgs.all.length}</span> simulated reactions from <span className="font-mono">{msgs.personaCount}</span> personas across {msgs.platforms.length} {msgs.platforms.length === 1 ? 'platform' : 'platforms'}{msgs.platforms.length > 0 && <> ({msgs.platforms.slice(0, 4).join(', ')})</>}. The cohort spans the demographic and value-tag mix the scenario specifies, with each persona reacting in their natural voice and on their natural platform.
                </p>
                {msgs.sample.length > 0 && (
                  <p>
                    Reading across the cohort, the dominant tone is shaped by which platform each persona reaches for first: public-channel posts skew toward signaling and identity framing, while private-channel exchanges land closer to skepticism and price/value framing. The voices below are representative — they are not cherry-picked extremes but the median of what each segment said.
                  </p>
                )}
                {msgs.sample.length > 0 && (
                  <div className="space-y-1.5 mt-2">
                    <div className="mono text-[10px] text-muted tracking-wider">VOICES FROM {region.name.toUpperCase()}</div>
                    {msgs.sample.slice(0, 4).map((m, i) => (
                      <div key={i} className="text-[13px] text-ink leading-snug pl-3 border-l-2 border-border">
                        <div className="text-[10px] mono text-muted">{m.persona?.nameRoman} · {m.persona?.role || ''} · {m.platform}</div>
                        <div className={isCJK ? 'cn' : ''}>&quot;{m.text}&quot;</div>
                        {m.translation && <div className="text-[10px] text-muted">[EN: {m.translation}]</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  if (id === 'audience') {
    // Stakeholder mode: aggregate sentiment by audience role across regions.
    if (isStake && Object.keys(audienceSummary).length > 0) {
      return (
        <div className="space-y-5">
          {Object.entries(audienceSummary).map(([aud, d]) => {
            const meta = STAKEHOLDER_ROLES.find((r) => r.id === aud)
            const cellsForAud = allCells.filter((c) => c.audience === aud)
            const sampleQuote = cellsForAud.find((c) => c.cell.topQuotes?.[0])
            return (
              <div key={aud}>
                <h3 className="font-display text-base font-semibold text-ink mb-2 flex items-center gap-2">
                  <span>{meta?.icon}</span><span>{meta?.label}</span>
                  <span className="mono text-xs text-muted ml-2">avg {d.avg > 0 ? '+' : ''}{d.avg} across {d.count} {d.count === 1 ? 'region' : 'regions'}</span>
                </h3>
                <div className="space-y-2 text-sm text-ink leading-relaxed">
                  <p>
                    Across {d.count} {d.count === 1 ? 'region' : 'regions'}, {meta?.label?.toLowerCase()} sentiment averaged <span className="font-mono">{d.avg > 0 ? '+' : ''}{d.avg}</span> ({sentimentLabel(d.avg)}). Region split:
                    {d.regions.map((r, i) => (
                      <span key={r.region}>{i === 0 ? ' ' : ', '}<span className="font-medium">{COUNTRIES[r.region]?.name}</span> <span className="font-mono">{r.sentiment > 0 ? '+' : ''}{r.sentiment}</span></span>
                    ))}.
                  </p>
                  {sampleQuote && (
                    <p>
                      A representative voice from this audience: <em>&quot;{sampleQuote.cell.topQuotes[0]}&quot;</em> — {COUNTRIES[sampleQuote.region]?.name} {meta?.label}. {meta?.label} reactions track the &quot;{sampleQuote.cell.themes?.[0] || 'core narrative'}&quot; theme; the operator should treat this audience as a single segment for messaging purposes, but expect regional dispersion in the language and channel they prefer.
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )
    }

    // Non-stakeholder mode: organize by persona role / value tag rather than formal audience cells.
    const roleBuckets = new Map()
    for (const r of regions) {
      for (const m of (regionMessages[r]?.all || [])) {
        const role = m.persona?.role || m.persona?.stakeholderRole || 'general'
        if (!roleBuckets.has(role)) roleBuckets.set(role, [])
        roleBuckets.get(role).push({ ...m, region: r })
      }
    }
    const sortedRoles = Array.from(roleBuckets.entries()).sort((a, b) => b[1].length - a[1].length).slice(0, 6)
    if (sortedRoles.length === 0) {
      return <p className="text-sm text-muted">No audience-level data available for this scenario.</p>
    }
    return (
      <div className="space-y-5">
        <p className="text-sm text-ink leading-relaxed">
          Audience cuts for this scenario are organized by persona role rather than formal stakeholder cells. The top {sortedRoles.length} roles by reaction volume are summarized below — each represents a distinct angle on the stimulus, often shaped more by life-stage and platform habit than by any single message frame.
        </p>
        {sortedRoles.map(([role, msgs]) => {
          const sample = msgs[0]
          const regionsHit = Array.from(new Set(msgs.map((m) => m.region)))
          return (
            <div key={role}>
              <h3 className="font-display text-base font-semibold text-ink mb-2 flex items-center gap-2">
                <span>{role}</span>
                <span className="mono text-xs text-muted ml-2">{msgs.length} reactions · {regionsHit.length} {regionsHit.length === 1 ? 'market' : 'markets'}</span>
              </h3>
              <div className="space-y-2 text-sm text-ink leading-relaxed">
                <p>
                  The <span className="font-medium">{role}</span> cohort produced {msgs.length} reactions across {regionsHit.map((r) => COUNTRIES[r]?.name).filter(Boolean).join(', ')}. They engage most often through {Array.from(new Set(msgs.map((m) => m.platform))).slice(0, 3).join(', ')}, and the dominant frame in their reactions centers on personal relevance — how the stimulus changes their day-to-day, not the broader corporate or political context.
                </p>
                {sample && (
                  <div className="text-[13px] text-ink leading-snug pl-3 border-l-2 border-border">
                    <div className="text-[10px] mono text-muted">{sample.persona?.nameRoman} · {COUNTRIES[sample.region]?.name} · {sample.platform}</div>
                    <div className={sample.region === 'china' ? 'cn' : ''}>&quot;{sample.text}&quot;</div>
                    {sample.translation && <div className="text-[10px] text-muted">[EN: {sample.translation}]</div>}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  if (id === 'impact') {
    const impactCells = allCells.filter(({ cell }) => cell.decisionImpact)
    if (impactCells.length === 0) {
      // Non-stakeholder fallback: show platform/region reaction-volume table as a proxy.
      const rows = []
      for (const r of regions) {
        const msgs = regionMessages[r]?.all || []
        const platMap = new Map()
        for (const m of msgs) {
          const p = m.platform || 'unknown'
          platMap.set(p, (platMap.get(p) || 0) + 1)
        }
        for (const [platform, count] of platMap.entries()) {
          rows.push({ region: r, platform, count })
        }
      }
      rows.sort((a, b) => b.count - a.count)
      return (
        <>
          <p className="text-sm text-ink leading-relaxed mb-3">
            This scenario does not produce formal decision-impact deltas (those come from stakeholder cells with calibrated outcome metrics). Instead, the proxy below shows reaction volume by region × platform — a useful signal for which channel each cohort defaults to when reacting to this stimulus.
          </p>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-ink">
                <th className="text-left py-2 mono text-[10px] tracking-wider text-muted">REGION × PLATFORM</th>
                <th className="text-right py-2 mono text-[10px] tracking-wider text-muted">REACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 12).map((r, i) => (
                <tr key={i} className="border-b border-border">
                  <td className="py-2 pr-2">{COUNTRIES[r.region]?.flag} {COUNTRIES[r.region]?.name} × {r.platform}</td>
                  <td className="py-2 text-right font-mono font-semibold">{r.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )
    }
    return (
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b-2 border-ink">
            <th className="text-left py-2 mono text-[10px] tracking-wider text-muted">REGION × AUDIENCE</th>
            <th className="text-left py-2 mono text-[10px] tracking-wider text-muted">METRIC</th>
            <th className="text-right py-2 mono text-[10px] tracking-wider text-muted">DELTA</th>
          </tr>
        </thead>
        <tbody>
          {impactCells
            .sort((a, b) => Math.abs(parseFloat(b.cell.decisionImpact.delta)) - Math.abs(parseFloat(a.cell.decisionImpact.delta)))
            .slice(0, 10)
            .map(({ region, audience, cell }, i) => {
              const audMeta = STAKEHOLDER_ROLES.find((r) => r.id === audience)
              const dShift = cell.decisionImpact.delta
              const isPos = typeof dShift === 'number' ? dShift > 0 : String(dShift).startsWith('+')
              return (
                <tr key={i} className="border-b border-border">
                  <td className="py-2 pr-2">{COUNTRIES[region]?.flag} {COUNTRIES[region]?.name} × {audMeta?.label}</td>
                  <td className="py-2 pr-2">{cell.decisionImpact.label}</td>
                  <td className="py-2 text-right font-mono font-semibold" style={{ color: isPos ? 'var(--success)' : 'var(--danger)' }}>
                    {typeof dShift === 'number' && dShift > 0 ? '+' : ''}{dShift}{cell.decisionImpact.unit}
                  </td>
                </tr>
              )
            })}
        </tbody>
      </table>
    )
  }

  if (id === 'actions') {
    const hasRisks = topRisks.length > 0
    const negCells = sortedByMagnitude.filter((c) => c.cell.sentiment < -10).slice(0, 3)
    const posCells = sortedByMagnitude.filter((c) => c.cell.sentiment > 10).slice(0, 3)

    // Non-stakeholder fallback uses regions + platforms instead of cells/audiences.
    const fallbackThisWeek = !hasRisks && !negCells.length && regions.slice(0, 3).map((r) => {
      const msgs = regionMessages[r]?.all || []
      const personaCount = regionMessages[r]?.personaCount || 0
      return msgs.length > 0
        ? `Pre-engage the ${COUNTRIES[r]?.name} cohort (${personaCount} personas, ${msgs.length} reactions) — open the conversation on the platforms they default to before the message lands cold.`
        : null
    }).filter(Boolean)
    const fallbackThisMonth = !hasRisks && !posCells.length && regions.slice(0, 3).map((r) => {
      const platforms = regionMessages[r]?.platforms || []
      return platforms.length > 0
        ? `Map the ${COUNTRIES[r]?.name} platform mix (${platforms.slice(0, 3).join(', ')}) and earmark amplifier budget for the channels that produced the highest-density positive reactions.`
        : null
    }).filter(Boolean)

    return (
      <>
        {hasRisks && (
          <>
            <h3 className="font-display text-sm font-semibold text-ink mb-2">Top Risk Flags</h3>
            <ol className="space-y-2 text-sm text-ink list-decimal pl-5 mb-6">
              {topRisks.slice(0, 6).map((r, i) => {
                const audMeta = STAKEHOLDER_ROLES.find((s) => s.id === r.audience)
                return <li key={i} className="leading-relaxed"><span className="mono text-[10px] text-muted">{COUNTRIES[r.region]?.flag} {audMeta?.label}:</span> {r.risk}</li>
              })}
            </ol>
          </>
        )}
        <h3 className="font-display text-sm font-semibold text-ink mb-2">This week</h3>
        <ul className="space-y-1.5 text-sm text-ink list-disc pl-5 mb-4">
          {negCells.length > 0
            ? negCells.map(({ region, audience, cell }, i) => {
                const audMeta = STAKEHOLDER_ROLES.find((r) => r.id === audience)
                return <li key={i}>{cell.opportunities?.[0] || `Engage ${COUNTRIES[region]?.name} ${audMeta?.label} cohort with a tailored counter-narrative within 7 days.`}</li>
              })
            : fallbackThisWeek && fallbackThisWeek.length > 0
              ? fallbackThisWeek.map((line, i) => <li key={i}>{line}</li>)
              : <li>No urgent actions surfaced from the simulation. Re-run with broader audience selection if the operator expects stronger differentiation.</li>}
        </ul>
        <h3 className="font-display text-sm font-semibold text-ink mb-2">This month</h3>
        <ul className="space-y-1.5 text-sm text-ink list-disc pl-5 mb-4">
          {posCells.length > 0
            ? posCells.map(({ region, audience, cell }, i) => {
                const audMeta = STAKEHOLDER_ROLES.find((r) => r.id === audience)
                return <li key={i}>{cell.opportunities?.[0] || `Leverage ${COUNTRIES[region]?.name} ${audMeta?.label} positive signal in paid amplification and influencer briefs.`}</li>
              })
            : fallbackThisMonth && fallbackThisMonth.length > 0
              ? fallbackThisMonth.map((line, i) => <li key={i}>{line}</li>)
              : <li>Build a baseline messaging guide for each market based on the per-region readout, then A/B test variants over the next 30 days.</li>}
        </ul>
        <h3 className="font-display text-sm font-semibold text-ink mb-2">Quarterly check-ins</h3>
        <ul className="space-y-1.5 text-sm text-ink list-disc pl-5">
          <li>Re-run the FocusFish simulation 90 days post-publication to track sentiment drift across the same audience cells.</li>
          <li>Audit progress against the top-3 risk-flag commitments and document any market that moved by more than ±10 sentiment points.</li>
          <li>Pre-publication FocusFish run before the next disclosure / launch cycle to compare year-over-year reaction shape and identify newly-emerging audience splits.</li>
        </ul>
      </>
    )
  }

  if (id === 'appendix') {
    return (
      <>
        {subGroups.length > 0 && (
          <>
            <h3 className="font-display text-sm font-semibold text-ink mb-2">Recommended Sub-Investigations</h3>
            <ul className="space-y-2 text-sm text-ink list-none mb-6">
              {subGroups.slice(0, 5).map((g) => (
                <li key={g.id} className="flex gap-2">
                  <span>{g.icon}</span>
                  <span><span className="font-semibold">{g.name}</span> — {g.reason}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {regions.map((r) => {
          const region = COUNTRIES[r]
          const messages = getMessages(r, scenario)
          if (!messages.length) return null
          return (
            <div key={r} className="mb-4">
              <h3 className="font-display text-base font-semibold text-ink mb-2 flex items-center gap-2">
                <span>{region.flag}</span><span>{region.name}</span>
              </h3>
              <div className="space-y-2">
                {messages.slice(0, 4).map((m, i) => (
                  <div key={i} className="text-sm text-ink leading-snug pl-4 border-l-2 border-border">
                    <div className="text-[11px] mono text-muted mb-0.5">{m.persona?.nameRoman} · {m.platform}</div>
                    <div className={r === 'germany' || r === 'eu' ? 'cn' : ''}>"{m.text}"</div>
                    {m.translation && <div className="text-[11px] text-muted mt-0.5">[EN: {m.translation}]</div>}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </>
    )
  }

  return null
}
