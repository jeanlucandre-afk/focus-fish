import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Header from '../components/Header'
import ChatMessage from '../components/ChatMessage'
import SentimentMeter from '../components/SentimentMeter'
import StatusPill from '../components/StatusPill'
import AnimatedNumber from '../components/AnimatedNumber'
import ReportTypewriter from '../components/ReportTypewriter'
import {
  COUNTRIES, getMessages, getSentiment, getInsights, getTopQuotes, getScenario, avatarUrl,
  isStakeholderScenario, getCellInsights, STAKEHOLDER_ROLES, getSubFocusGroups,
  aggregateSentimentByAudience, aggregateRegionSummary,
} from '../utils/data'
import { useRun } from '../context/RunContext'

function CountryColumn({ countryCode, scenarioId, startAt = 0, selectedIds = null }) {
  const country = COUNTRIES[countryCode]
  const allMessages = useMemo(() => getMessages(countryCode, scenarioId), [countryCode, scenarioId])
  const messages = useMemo(() => {
    if (!selectedIds || selectedIds.length === 0) return allMessages
    return allMessages.filter((m) => selectedIds.includes(m.personaId))
  }, [allMessages, selectedIds])
  const sentiment = getSentiment(countryCode, scenarioId)
  const insights = getInsights(countryCode, scenarioId)
  const topQuotes = getTopQuotes(countryCode, scenarioId)

  const [visibleCount, setVisibleCount] = useState(0)

  useEffect(() => {
    if (!messages.length) return
    let cancelled = false
    setVisibleCount(0)
    const timeouts = []
    const baseGap = 850
    const initial = startAt
    messages.forEach((_, i) => {
      const t = setTimeout(() => {
        if (!cancelled) setVisibleCount((v) => Math.max(v, i + 1))
      }, initial + i * baseGap + Math.random() * 250)
      timeouts.push(t)
    })
    return () => {
      cancelled = true
      timeouts.forEach(clearTimeout)
    }
  }, [messages, startAt])

  const positiveTotal = sentiment.positive

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className={`country-bar ${countryCode} mb-4`} />

      {/* Header row */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl leading-none">{country.flag}</span>
          <div>
            <div className="font-display font-semibold text-lg text-ink leading-tight">{country.name}</div>
            <div className="mono text-[10px] text-muted">{country.language} · {country.platforms.slice(0, 3).join(' / ')}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="stat-num" style={{ fontSize: 28 }}>
            <AnimatedNumber value={positiveTotal} duration={1100} />
            <span className="text-muted text-base">%</span>
          </div>
          <div className="mono text-[10px] text-muted tracking-wider">POSITIVE</div>
        </div>
      </div>

      {/* Persona avatar row */}
      <div className="flex -space-x-1.5 mb-4">
        {country.personas.slice(0, 6).map((p) => {
          const active = !selectedIds || selectedIds.includes(p.id)
          return (
            <img
              key={p.id}
              src={avatarUrl(p.id, countryCode)}
              alt=""
              className="w-7 h-7 rounded-full border-2 bg-bg transition-opacity"
              style={{ borderColor: 'var(--surface)', opacity: active ? 1 : 0.25 }}
              title={p.nameRoman}
            />
          )
        })}
      </div>

      {/* Sentiment bar */}
      <div className="mb-4">
        <SentimentMeter sentiment={sentiment} country={countryCode} animateDelay={0.4 + startAt / 1000} />
      </div>

      {/* Chat scroll area */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin pr-1 mb-4 space-y-2">
        <AnimatePresence>
          {messages.slice(0, visibleCount).map((m, i) => (
            <ChatMessage key={i} message={m} country={countryCode} />
          ))}
        </AnimatePresence>
        {visibleCount < messages.length && (
          <div className="text-[11px] mono text-muted px-1 flex items-center gap-1.5">
            <span className="w-1 h-1 rounded-full bg-muted animate-pulse-soft" />
            <span className="w-1 h-1 rounded-full bg-muted animate-pulse-soft" style={{ animationDelay: '0.2s' }} />
            <span className="w-1 h-1 rounded-full bg-muted animate-pulse-soft" style={{ animationDelay: '0.4s' }} />
            <span className="ml-1">{messages.length - visibleCount} more reactions incoming</span>
          </div>
        )}
      </div>

      {/* Top quote pull-out */}
      {topQuotes[0] && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.5, duration: 0.5 }}
          className="card mb-3"
          style={{ background: 'var(--bg)', borderLeft: `3px solid ${countryCode === 'china' ? 'var(--china)' : countryCode === 'usa' ? 'var(--usa)' : 'var(--india)'}` }}
        >
          <div className="mono text-[10px] text-muted mb-1 tracking-wider">TOP QUOTE</div>
          <div className={`text-sm text-ink leading-snug ${countryCode === 'china' ? 'cn' : ''}`}>
            "{topQuotes[0]}"
          </div>
        </motion.div>
      )}

      {/* Insights */}
      <div className="border-t border-border pt-3">
        <div className="mono text-[10px] text-muted mb-2 tracking-wider">CULTURAL INSIGHTS</div>
        <ul className="space-y-1.5">
          {insights.map((it, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 2.2 + i * 0.25, duration: 0.4 }}
              className="text-xs text-ink leading-snug flex gap-2"
            >
              <span className="text-muted flex-shrink-0">→</span>
              <span>{it}</span>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// ----- STAKEHOLDER MATRIX VIEW -----
function sentimentColor(score) {
  if (score >= 20) return { bg: '#dcfce7', text: '#15803d', label: 'positive' }
  if (score >= 5) return { bg: '#ecfdf5', text: '#047857', label: 'mild positive' }
  if (score > -10) return { bg: '#fef3c7', text: '#92400e', label: 'neutral' }
  if (score > -20) return { bg: '#fef2f2', text: '#b91c1c', label: 'mild negative' }
  return { bg: '#fee2e2', text: '#991b1b', label: 'negative' }
}

function MatrixCell({ regionCode, stakeholderId, scenarioId, active, onClick }) {
  const cell = getCellInsights(regionCode, stakeholderId, scenarioId)
  if (!cell) {
    return (
      <div className="border border-border bg-bg p-3 opacity-30 text-center mono text-[10px] text-muted">
        no data
      </div>
    )
  }
  const colors = sentimentColor(cell.sentiment)
  const dShift = cell.decisionImpact?.delta
  const isPos = typeof dShift === 'number' ? dShift > 0 : String(dShift).startsWith('+')
  return (
    <motion.button
      whileHover={{ y: -1, scale: 1.01 }}
      onClick={onClick}
      className={`text-left border w-full p-3 transition-all ${active ? 'border-ink shadow-sm' : 'border-border hover:border-muted'}`}
      style={{ background: colors.bg }}
    >
      <div className="flex items-center justify-between mb-1.5">
        <span className="mono text-[10px]" style={{ color: colors.text }}>{cell.sentiment > 0 ? `+${cell.sentiment}` : cell.sentiment}</span>
        <span className="text-[10px]" style={{ color: colors.text }}>{colors.label}</span>
      </div>
      <div className="text-[11px] text-ink leading-snug font-medium">{cell.themes?.[0]}</div>
      {cell.decisionImpact && (
        <div className="mt-2 mono text-[10px] flex items-center gap-1" style={{ color: isPos ? 'var(--success)' : 'var(--danger)' }}>
          <span>{isPos ? '↑' : '↓'}</span>
          <span>{cell.decisionImpact.label}</span>
          <span className="ml-auto font-semibold">
            {typeof dShift === 'number' && dShift > 0 ? '+' : ''}
            {dShift}
            {cell.decisionImpact.unit}
          </span>
        </div>
      )}
    </motion.button>
  )
}

function CellDetailPanel({ regionCode, stakeholderId, scenarioId, onClose }) {
  const cell = getCellInsights(regionCode, stakeholderId, scenarioId)
  const region = COUNTRIES[regionCode]
  const stakeholder = STAKEHOLDER_ROLES.find((r) => r.id === stakeholderId)
  const messages = useMemo(() => {
    return getMessages(regionCode, scenarioId).filter((m) => m.stakeholderRole === stakeholderId)
  }, [regionCode, scenarioId, stakeholderId])
  if (!cell) return null
  const colors = sentimentColor(cell.sentiment)

  return (
    <motion.div
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 280 }}
      className="fixed top-0 right-0 h-full w-[640px] bg-surface border-l border-border z-40 overflow-y-auto scrollbar-thin"
      style={{ boxShadow: '-8px 0 24px rgba(0,0,0,0.04)' }}
    >
      <div className="px-6 py-5 border-b border-border sticky top-0 bg-surface z-10">
        <div className="flex items-start justify-between">
          <div>
            <button onClick={onClose} className="mono text-xs text-muted hover:text-ink mb-2">← Back to matrix</button>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">{region?.flag}</span>
              <span className="font-display font-semibold text-xl">{region?.name}</span>
              <span className="text-muted">×</span>
              <span className="text-xl">{stakeholder?.icon}</span>
              <span className="font-display font-semibold text-xl">{stakeholder?.label}</span>
            </div>
            <div className="text-xs text-muted">{stakeholder?.desc}</div>
          </div>
          <div className="text-right">
            <div className="stat-num" style={{ fontSize: 38, color: colors.text }}>
              {cell.sentiment > 0 ? '+' : ''}{cell.sentiment}
            </div>
            <div className="mono text-[10px] text-muted">{colors.label.toUpperCase()}</div>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-5">
        {cell.decisionImpact && (
          <div className="card-strong">
            <div className="mono text-[10px] text-muted mb-1 tracking-wider">DECISION IMPACT</div>
            <div className="flex items-baseline gap-3">
              <div className="font-display font-semibold text-lg">{cell.decisionImpact.label}</div>
              <div className="ml-auto stat-num" style={{ fontSize: 32, color: (typeof cell.decisionImpact.delta === 'number' ? cell.decisionImpact.delta : parseFloat(cell.decisionImpact.delta)) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                {typeof cell.decisionImpact.delta === 'number' && cell.decisionImpact.delta > 0 ? '+' : ''}
                {cell.decisionImpact.delta}{cell.decisionImpact.unit}
              </div>
            </div>
          </div>
        )}

        <div>
          <div className="mono text-[10px] text-muted mb-2 tracking-wider">TOP THEMES</div>
          <ul className="space-y-1.5">
            {cell.themes.map((t, i) => (
              <li key={i} className="text-sm text-ink leading-snug flex gap-2">
                <span className="text-muted flex-shrink-0">→</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="mono text-[10px] text-muted mb-2 tracking-wider">SAMPLE QUOTES</div>
          <div className="space-y-2">
            {cell.topQuotes.map((q, i) => (
              <div key={i} className={`card text-sm leading-snug italic ${regionCode === 'germany' ? '' : ''}`} style={{ background: 'var(--bg)' }}>
                "{q}"
              </div>
            ))}
          </div>
        </div>

        {cell.risks && (
          <div>
            <div className="mono text-[10px] mb-2 tracking-wider" style={{ color: 'var(--danger)' }}>⚠ RISK FLAGS</div>
            <ul className="space-y-1.5">
              {cell.risks.map((r, i) => (
                <li key={i} className="text-sm text-ink leading-snug flex gap-2">
                  <span className="flex-shrink-0" style={{ color: 'var(--danger)' }}>×</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {cell.opportunities && (
          <div>
            <div className="mono text-[10px] mb-2 tracking-wider" style={{ color: 'var(--success)' }}>✓ OPPORTUNITY ANGLE</div>
            <ul className="space-y-1.5">
              {cell.opportunities.map((o, i) => (
                <li key={i} className="text-sm text-ink leading-snug flex gap-2">
                  <span className="flex-shrink-0" style={{ color: 'var(--success)' }}>+</span>
                  <span>{o}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.length > 0 && (
          <div>
            <div className="mono text-[10px] text-muted mb-2 tracking-wider">FULL CONVERSATION</div>
            <div className="space-y-2">
              {messages.map((m, i) => (
                <ChatMessage key={i} message={m} country={regionCode} />
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  )
}

// =============== NEW REGION-FIRST INSIGHTS VIEW ===============

function RegionColumn({ regionCode, scenarioId, selectedAudiences, onDrill }) {
  const region = COUNTRIES[regionCode]
  const summary = aggregateRegionSummary(regionCode, scenarioId, { [regionCode]: selectedAudiences })
  if (!region) return null
  const colors = sentimentColor(summary.avg)
  const dominant = summary.audienceData.find((a) => a.audience === summary.bestAudience) || summary.audienceData[0]

  return (
    <div className="card flex flex-col h-full" style={{ padding: 0 }}>
      {/* Header */}
      <div className={`country-bar ${regionCode}`} />
      <div className="px-5 py-4 border-b border-border">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{region.flag}</span>
            <div>
              <div className="font-display font-semibold text-lg leading-tight">{region.name}</div>
              <div className="mono text-[10px] text-muted">{region.language}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="stat-num" style={{ fontSize: 30, color: colors.text }}>
              {summary.avg > 0 ? '+' : ''}{summary.avg}
            </div>
            <div className="mono text-[9px] text-muted tracking-wider">{colors.label.toUpperCase()}</div>
          </div>
        </div>
        <div className="text-[11px] text-muted">{summary.count} audiences analyzed</div>
      </div>

      {/* Per-audience bars */}
      <div className="px-5 py-3 flex-1 overflow-y-auto scrollbar-thin">
        <div className="mono text-[9px] text-muted tracking-wider mb-2">AUDIENCES</div>
        <div className="space-y-2">
          {summary.audienceData.map((c) => {
            const meta = STAKEHOLDER_ROLES.find((x) => x.id === c.audience)
            const cc = sentimentColor(c.sentiment)
            const dShift = c.decisionImpact?.delta
            const isPos = typeof dShift === 'number' ? dShift > 0 : String(dShift).startsWith('+')
            return (
              <div key={c.audience} className="text-xs">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-sm">{meta?.icon}</span>
                  <span className="font-medium text-ink">{meta?.label}</span>
                  <span className="mono ml-auto" style={{ color: cc.text }}>{c.sentiment > 0 ? '+' : ''}{c.sentiment}</span>
                </div>
                {c.decisionImpact && (
                  <div className="mono text-[10px] text-muted flex items-center gap-1 pl-6">
                    <span style={{ color: isPos ? 'var(--success)' : 'var(--danger)' }}>{isPos ? '↑' : '↓'}</span>
                    <span className="truncate">{c.decisionImpact.label}</span>
                    <span className="ml-auto font-semibold flex-shrink-0">
                      {typeof dShift === 'number' && dShift > 0 ? '+' : ''}{dShift}{c.decisionImpact.unit}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Top quote */}
        {dominant?.topQuotes?.[0] && (
          <div className="mt-4 pt-3 border-t border-border">
            <div className="mono text-[9px] text-muted tracking-wider mb-1">SIGNATURE QUOTE</div>
            <div className={`text-xs italic leading-snug text-ink ${regionCode === 'germany' || regionCode === 'eu' ? '' : ''}`}>
              "{dominant.topQuotes[0]}"
            </div>
          </div>
        )}

        {/* Top concern + opportunity */}
        {dominant?.risks?.[0] && (
          <div className="mt-3">
            <div className="mono text-[9px] tracking-wider mb-0.5" style={{ color: 'var(--danger)' }}>⚠ TOP CONCERN</div>
            <div className="text-xs text-ink leading-snug">{dominant.risks[0]}</div>
          </div>
        )}
        {dominant?.opportunities?.[0] && (
          <div className="mt-3">
            <div className="mono text-[9px] tracking-wider mb-0.5" style={{ color: 'var(--success)' }}>✓ TOP OPPORTUNITY</div>
            <div className="text-xs text-ink leading-snug">{dominant.opportunities[0]}</div>
          </div>
        )}
      </div>

      {/* Drill button */}
      <div className="px-4 py-3 border-t border-border">
        <button onClick={onDrill} className="w-full btn">
          Drill into {region.name} →
        </button>
      </div>
    </div>
  )
}

function DashboardPanel({ scenarioId, selectedCells, audienceFilter }) {
  const allAud = useMemo(() => aggregateSentimentByAudience(scenarioId, selectedCells), [scenarioId, selectedCells])
  const filtered = audienceFilter === 'all'
    ? allAud
    : Object.fromEntries(Object.entries(allAud).filter(([k]) => k === audienceFilter))

  const sortedAudiences = Object.entries(filtered).sort((a, b) => b[1].avg - a[1].avg)

  // Top decision-impact metrics
  const allMetrics = []
  for (const region of Object.keys(selectedCells || {})) {
    for (const audience of selectedCells[region] || []) {
      const cell = getCellInsights(region, audience, scenarioId)
      if (cell?.decisionImpact) {
        allMetrics.push({
          region, audience,
          label: cell.decisionImpact.label,
          delta: cell.decisionImpact.delta,
          unit: cell.decisionImpact.unit,
        })
      }
    }
  }
  // Sort by absolute magnitude
  allMetrics.sort((a, b) => Math.abs(parseFloat(b.delta)) - Math.abs(parseFloat(a.delta)))

  return (
    <div className="card-strong">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span>📊</span>
          <span className="font-display font-semibold text-base">At-a-glance Dashboard</span>
        </div>
        {audienceFilter !== 'all' && (
          <span className="mono text-[11px] text-muted">filtered: {STAKEHOLDER_ROLES.find((r) => r.id === audienceFilter)?.label}</span>
        )}
      </div>

      <div className="grid grid-cols-12 gap-5">
        {/* Sentiment by audience bar chart */}
        <div className="col-span-7">
          <div className="mono text-[10px] text-muted mb-2 tracking-wider">SENTIMENT BY AUDIENCE — averaged across selected regions</div>
          <div className="space-y-2">
            {sortedAudiences.map(([aud, data]) => {
              const meta = STAKEHOLDER_ROLES.find((r) => r.id === aud)
              const cc = sentimentColor(data.avg)
              const widthPct = Math.min(Math.abs(data.avg), 60) * 1.6
              return (
                <div key={aud} className="flex items-center gap-3">
                  <div className="w-32 flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-sm">{meta?.icon}</span>
                    <span className="text-xs text-ink">{meta?.label}</span>
                  </div>
                  <div className="flex-1 h-5 bg-bg rounded relative overflow-hidden border border-border">
                    <motion.div
                      className="absolute top-0 bottom-0"
                      initial={{ width: 0, left: '50%' }}
                      animate={{
                        width: `${widthPct}%`,
                        left: data.avg < 0 ? `${50 - widthPct}%` : '50%',
                      }}
                      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                      style={{ background: cc.text, opacity: 0.7 }}
                    />
                    <div className="absolute top-0 bottom-0 left-1/2 w-px bg-border" />
                  </div>
                  <div className="w-12 mono text-xs tabular text-right" style={{ color: cc.text }}>
                    <AnimatedNumber value={data.avg} duration={900} signed />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Top decision-impact metrics */}
        <div className="col-span-5">
          <div className="mono text-[10px] text-muted mb-2 tracking-wider">DECISION-IMPACT SIGNALS</div>
          <div className="space-y-2">
            {allMetrics.slice(0, 6).map((m, i) => {
              const isPos = typeof m.delta === 'number' ? m.delta > 0 : String(m.delta).startsWith('+')
              const region = COUNTRIES[m.region]
              const audMeta = STAKEHOLDER_ROLES.find((r) => r.id === m.audience)
              return (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="flex-shrink-0">{region?.flag}</span>
                  <span className="text-muted truncate flex-1">{audMeta?.label}: {m.label}</span>
                  <span className="mono font-semibold flex-shrink-0" style={{ color: isPos ? 'var(--success)' : 'var(--danger)' }}>
                    {typeof m.delta === 'number' && m.delta > 0 ? '+' : ''}{m.delta}{m.unit}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function DrillDeeperSection({ scenarioId }) {
  const navigate = useNavigate()
  const subGroups = getSubFocusGroups(scenarioId)
  if (!subGroups.length) return null

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span>🔬</span>
        <span className="font-display font-semibold text-base">Drill Deeper — recommended sub-focus-groups</span>
      </div>
      <p className="text-sm text-muted mb-4">The system noticed these specific cohorts where your decisions will be made. Run a focused sub-simulation on any of them.</p>
      <div className="grid grid-cols-3 gap-3">
        {subGroups.map((g) => {
          const region = COUNTRIES[g.region]
          const audMeta = STAKEHOLDER_ROLES.find((r) => r.id === g.audience)
          return (
            <motion.button
              key={g.id}
              whileHover={{ y: -2 }}
              onClick={() => navigate(`/interact?targeted=${g.id}`)}
              className="card text-left transition-all hover:border-ink"
              style={{ padding: 16 }}
            >
              <div className="flex items-start gap-2 mb-2">
                <span className="text-2xl">{g.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-display font-semibold text-sm leading-tight">{g.name}</div>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[10px] mono px-1.5 py-0.5 rounded bg-bg border border-border">{region?.flag} {region?.name}</span>
                    <span className="text-[10px] mono px-1.5 py-0.5 rounded bg-bg border border-border">{audMeta?.icon} {audMeta?.label}</span>
                  </div>
                </div>
              </div>
              <div className="text-xs text-muted leading-snug mt-2 italic">"{g.reason}"</div>
              <div className="mt-3 mono text-[11px] text-ink flex items-center justify-between">
                <span>Run sub-simulation</span>
                <span>→</span>
              </div>
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

function RegionColumnView() {
  const navigate = useNavigate()
  const { scenario, selectedCells } = useRun()
  const scenarioObj = getScenario(scenario)
  const [audienceFilter, setAudienceFilter] = useState('all')

  const regions = scenarioObj?.regions || []
  const audiencesAll = scenarioObj?.stakeholders || []

  // Synthesis-progress engine. Reveals region columns ONE AT A TIME, then the
  // Dashboard, then Drill-Deeper. Each step is auto-scrolled into view so the
  // page reads like content is being generated live.
  // revealedCount = number of region columns currently visible.
  // showDashboard / showDrill = boolean gates for the later sections.
  const [revealedCount, setRevealedCount] = useState(0)
  const [showDashboard, setShowDashboard] = useState(false)
  const [showDrill, setShowDrill] = useState(false)
  const [synthLines, setSynthLines] = useState([])

  // Refs for auto-scroll targets — populated by the rendered nodes below.
  const scrollContainerRef = useRef(null)
  const regionRefs = useRef([])
  const dashboardRef = useRef(null)
  const drillRef = useRef(null)

  // Determine the regions list eagerly so the staging effect can iterate it.
  const filteredCellsForStaging = useMemo(() => {
    if (audienceFilter === 'all') return selectedCells
    const out = {}
    for (const r of Object.keys(selectedCells || {})) {
      out[r] = (selectedCells[r] || []).filter((a) => a === audienceFilter)
    }
    return out
  }, [audienceFilter, selectedCells])
  const stagingRegions = useMemo(
    () => regions.filter((r) => (filteredCellsForStaging[r] || []).length > 0),
    [regions, filteredCellsForStaging]
  )

  useEffect(() => {
    // Only animate the synthesis once per scenario per browser session.
    // Re-entering the page (e.g. after viewing the Full Report and clicking
    // Back) should land on the fully-revealed state, not replay the staging.
    // The flag lives in sessionStorage so it resets on a hard refresh / new
    // tab — but persists across in-app route changes.
    const synthKey = `focusfish.insights.synthesized.${scenario}`
    const alreadyPlayed = (() => {
      try { return sessionStorage.getItem(synthKey) === '1' } catch { return false }
    })()

    if (alreadyPlayed) {
      // Skip the animation entirely — show everything fully revealed.
      setRevealedCount(stagingRegions.length)
      setShowDashboard(true)
      setShowDrill(true)
      setSynthLines([])
      return
    }

    setRevealedCount(0)
    setShowDashboard(false)
    setShowDrill(false)
    setSynthLines([])
    const ts = []
    const PER_REGION_GAP = 1100 // each region pops in 1.1s after the prior

    stagingRegions.forEach((r, i) => {
      const delay = 350 + i * PER_REGION_GAP
      const regionName = COUNTRIES[r]?.name || r
      ts.push(setTimeout(() => {
        setSynthLines((s) => [...s, `Reading ${regionName} cells…`])
      }, delay - 80))
      ts.push(setTimeout(() => {
        setRevealedCount(i + 1)
        // Scroll to the freshly-revealed region. block:'nearest' prevents jitter
        // if the column is already in view.
        requestAnimationFrame(() => {
          regionRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        })
      }, delay))
    })

    const dashboardDelay = 350 + stagingRegions.length * PER_REGION_GAP + 200
    ts.push(setTimeout(() => {
      setSynthLines((s) => [...s, 'Aggregating sentiment by audience…'])
    }, dashboardDelay - 100))
    ts.push(setTimeout(() => {
      setShowDashboard(true)
      requestAnimationFrame(() => {
        dashboardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }, dashboardDelay))

    const drillDelay = dashboardDelay + 1100
    ts.push(setTimeout(() => {
      setSynthLines((s) => [...s, 'Synthesizing recommendations…'])
    }, drillDelay - 100))
    ts.push(setTimeout(() => {
      setShowDrill(true)
      requestAnimationFrame(() => {
        drillRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      // Mark the scenario as fully synthesized so a re-mount (e.g. coming back
      // from /report) doesn't replay the whole sequence.
      try { sessionStorage.setItem(synthKey, '1') } catch {}
    }, drillDelay))

    return () => ts.forEach(clearTimeout)
  }, [scenario, stagingRegions.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const totalSteps = stagingRegions.length + 2 // regions + dashboard + drill
  const currentStep = revealedCount + (showDashboard ? 1 : 0) + (showDrill ? 1 : 0)
  const synthDone = showDrill

  // Reuse the staging-derived versions to avoid recomputing the same data.
  const filteredCells = filteredCellsForStaging
  const activeRegions = stagingRegions

  return (
    <main className="flex-1 flex flex-col">
      {/* Top bar */}
      <div className="px-6 pt-5 pb-4 border-b border-border bg-surface">
        <div className="flex items-start justify-between gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="section-num">05</span>
              <span className="font-display font-semibold text-xl">
                <ReportTypewriter text="Compare Insights" speed={28} />
              </span>
              <StatusPill status="success" />
            </div>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-2xl">{scenarioObj?.icon}</span>
              <div>
                <div className="text-sm font-medium text-ink">{scenarioObj?.name}</div>
                <div className="text-xs text-muted leading-snug max-w-2xl mt-0.5">
                  Operator: <span className="text-ink">{scenarioObj?.personaName}, {scenarioObj?.personaRole}</span> · Detected tone: <span className="text-ink font-medium capitalize">{scenarioObj?.detectedTone}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={() => navigate('/')} className="btn">↻ New Scenario</button>
            <button onClick={() => navigate('/interact')} className="btn">Deep Interaction</button>
            <button onClick={() => navigate('/report')} className="btn btn-primary">📄 View Full Report →</button>
          </div>
        </div>
      </div>

      {/* Audience filter chips */}
      <div className="px-6 pt-4 pb-3 bg-surface border-b border-border">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="mono text-[10px] text-muted tracking-wider mr-1">AUDIENCE FILTER</span>
          <button
            onClick={() => setAudienceFilter('all')}
            className={`tag ${audienceFilter === 'all' ? 'border-ink bg-ink text-white' : 'hover:border-ink'}`}
          >All</button>
          {audiencesAll.map((a) => {
            const meta = STAKEHOLDER_ROLES.find((r) => r.id === a)
            const isActive = audienceFilter === a
            return (
              <button
                key={a}
                onClick={() => setAudienceFilter(a)}
                className={`tag ${isActive ? 'border-ink bg-ink text-white' : 'hover:border-ink'}`}
              >
                {meta?.icon} {meta?.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Columns + dashboard + drill deeper */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="px-6 py-6 space-y-6">
          {/* Synthesis progress strip — visible while the page assembles itself. */}
          <AnimatePresence>
            {!synthDone && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.32 }}
                className="card flex items-center gap-3 sticky top-0 z-10 bg-bg"
                style={{ padding: '10px 14px' }}
              >
                <span className="w-2 h-2 rounded-full bg-processing animate-pulse-soft flex-shrink-0" />
                <div className="mono text-[11px] text-muted tracking-wider flex-shrink-0">SYNTHESIZING</div>
                <div className="flex-1 mono text-[11px] text-ink truncate">
                  {synthLines[synthLines.length - 1] || 'Loading scenario context…'}
                </div>
                <div className="mono text-[10px] text-muted tabular flex-shrink-0">{currentStep} / {totalSteps}</div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Region columns — pop in ONE AT A TIME. Each newly-revealed column
              auto-scrolls into view so the user sees Germany appear, then EU,
              then United States, etc. Each column itself runs its own internal
              chat reveal so the stage feels alive. */}
          <div className={`grid gap-4 ${activeRegions.length === 4 ? 'grid-cols-4' : activeRegions.length === 3 ? 'grid-cols-3' : activeRegions.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {activeRegions.map((r, i) => (
              <motion.div
                key={r}
                ref={(el) => { regionRefs.current[i] = el }}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: i < revealedCount ? 1 : 0, y: i < revealedCount ? 0 : 18 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                style={{ pointerEvents: i < revealedCount ? 'auto' : 'none' }}
              >
                {i < revealedCount && (
                  <RegionColumn
                    regionCode={r}
                    scenarioId={scenario}
                    selectedAudiences={filteredCells[r] || []}
                    onDrill={() => navigate(`/insights/region/${r}`)}
                  />
                )}
              </motion.div>
            ))}
          </div>

          {/* Dashboard — appears after every region has been revealed. */}
          {showDashboard && (
            <motion.div
              ref={dashboardRef}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="scroll-mt-4"
            >
              <DashboardPanel scenarioId={scenario} selectedCells={filteredCells} audienceFilter={audienceFilter} />
            </motion.div>
          )}

          {/* Drill deeper — recommendations land last. */}
          {showDrill && (
            <motion.div
              ref={drillRef}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="scroll-mt-4"
            >
              <DrillDeeperSection scenarioId={scenario} />
            </motion.div>
          )}
        </div>
      </div>
    </main>
  )
}

function StakeholderMatrixView_LEGACY() {
  const navigate = useNavigate()
  const { scenario, selectedCells } = useRun()
  const scenarioObj = getScenario(scenario)
  const [activeCell, setActiveCell] = useState(null)

  const regions = scenarioObj?.regions || []
  const stakeholders = scenarioObj?.stakeholders || []

  // Compute summary signals
  const summary = useMemo(() => {
    let bestCell = null
    let worstCell = null
    let bestScore = -999
    let worstScore = 999
    let activeCellsCount = 0
    for (const r of regions) {
      const active = selectedCells[r] || []
      for (const s of active) {
        const c = getCellInsights(r, s, scenario)
        if (!c) continue
        activeCellsCount++
        if (c.sentiment > bestScore) { bestScore = c.sentiment; bestCell = { r, s, score: c.sentiment } }
        if (c.sentiment < worstScore) { worstScore = c.sentiment; worstCell = { r, s, score: c.sentiment } }
      }
    }
    return { bestCell, worstCell, activeCellsCount }
  }, [regions, selectedCells, scenario])

  return (
    <main className="flex-1 flex flex-col">
      <div className="px-6 pt-5 pb-4 border-b border-border bg-surface">
        <div className="flex items-start justify-between gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="section-num">05</span>
              <span className="font-display font-semibold text-xl">
                <ReportTypewriter text="Stakeholder × Region Matrix" speed={28} />
              </span>
              <StatusPill status="success" />
            </div>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-2xl">{scenarioObj?.icon}</span>
              <div>
                <div className="text-sm font-medium text-ink">{scenarioObj?.name}</div>
                <div className="text-xs text-muted leading-snug max-w-2xl mt-0.5">Operator: <span className="text-ink">{scenarioObj?.personaName}, {scenarioObj?.personaRole}</span> · Detected tone: <span className="text-ink font-medium capitalize">{scenarioObj?.detectedTone}</span></div>
              </div>
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={() => navigate('/')} className="btn">↻ New Scenario</button>
            <button onClick={() => alert('Export coming soon')} className="btn">↓ Export Briefing</button>
            <button onClick={() => navigate('/interact')} className="btn btn-primary">Deep Interaction →</button>
          </div>
        </div>
      </div>

      <div className="px-6 py-6 flex-1 overflow-y-auto scrollbar-thin">
        {/* Top-line summary — three cards stagger in, numbers count up. */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {summary.bestCell && (
            <motion.div className="card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0 }}>
              <div className="mono text-[10px] text-muted tracking-wider">STRONGEST POSITIVE</div>
              <div className="font-display font-semibold text-base mt-1">
                {COUNTRIES[summary.bestCell.r]?.flag} {COUNTRIES[summary.bestCell.r]?.name} × {STAKEHOLDER_ROLES.find(x => x.id === summary.bestCell.s)?.label}
              </div>
              <div className="mono text-xs mt-0.5" style={{ color: 'var(--success)' }}>
                <AnimatedNumber value={summary.bestCell.score} duration={1100} signed /> sentiment
              </div>
            </motion.div>
          )}
          {summary.worstCell && (
            <motion.div className="card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.12 }}>
              <div className="mono text-[10px] text-muted tracking-wider">BIGGEST RISK</div>
              <div className="font-display font-semibold text-base mt-1">
                {COUNTRIES[summary.worstCell.r]?.flag} {COUNTRIES[summary.worstCell.r]?.name} × {STAKEHOLDER_ROLES.find(x => x.id === summary.worstCell.s)?.label}
              </div>
              <div className="mono text-xs mt-0.5" style={{ color: 'var(--danger)' }}>
                <AnimatedNumber value={summary.worstCell.score} duration={1100} signed /> sentiment
              </div>
            </motion.div>
          )}
          <motion.div className="card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.24 }}>
            <div className="mono text-[10px] text-muted tracking-wider">CELLS ANALYZED</div>
            <div className="font-display font-semibold text-base mt-1">
              <AnimatedNumber value={summary.activeCellsCount} duration={900} /> of {regions.length * stakeholders.length}
            </div>
            <div className="mono text-xs text-muted mt-0.5">click any cell to drill in</div>
          </motion.div>
        </div>

        {/* Matrix */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="grid" style={{ gridTemplateColumns: `200px repeat(${stakeholders.length}, 1fr)` }}>
            {/* Header row */}
            <div className="px-4 py-3 mono text-[10px] text-muted tracking-wider border-b border-border">REGION × ROLE</div>
            {stakeholders.map((s) => {
              const meta = STAKEHOLDER_ROLES.find((x) => x.id === s)
              return (
                <div key={s} className="px-4 py-3 text-center border-b border-l border-border">
                  <div className="text-base">{meta?.icon}</div>
                  <div className="mono text-[10px] tracking-wider mt-0.5">{meta?.label.toUpperCase()}</div>
                </div>
              )
            })}

            {/* Body */}
            {regions.map((r) => {
              const region = COUNTRIES[r]
              const active = selectedCells[r] || []
              return (
                <div key={r} className="contents">
                  <div className="px-4 py-3 border-b border-border bg-bg flex items-center gap-2">
                    <span className="text-lg">{region?.flag}</span>
                    <div>
                      <div className="font-display font-semibold text-sm">{region?.name}</div>
                      <div className="mono text-[10px] text-muted">{region?.language}</div>
                    </div>
                  </div>
                  {stakeholders.map((s) => {
                    const isActive = active.includes(s)
                    return (
                      <div key={s} className="border-b border-l border-border p-2">
                        {isActive ? (
                          <MatrixCell
                            regionCode={r}
                            stakeholderId={s}
                            scenarioId={scenario}
                            active={activeCell?.r === r && activeCell?.s === s}
                            onClick={() => setActiveCell({ r, s })}
                          />
                        ) : (
                          <div className="text-center p-3 mono text-[10px] text-muted opacity-40">not selected</div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {activeCell && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveCell(null)}
              className="fixed inset-0 bg-black/20 z-30"
            />
            <CellDetailPanel
              regionCode={activeCell.r}
              stakeholderId={activeCell.s}
              scenarioId={scenario}
              onClose={() => setActiveCell(null)}
            />
          </>
        )}
      </AnimatePresence>
    </main>
  )
}

export default function CompareInsights() {
  const navigate = useNavigate()
  const { scenario, countries, selectedPersonas } = useRun()
  const scenarioObj = getScenario(scenario)
  const isStake = isStakeholderScenario(scenarioObj)

  if (isStake) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header status="Insights Ready" statusKind="success" />
        <RegionColumnView />
      </div>
    )
  }


  // Determine sentiment delta + key concerns
  const summary = useMemo(() => {
    const sents = countries.map((c) => ({
      country: c,
      sentiment: getSentiment(c, scenario),
      name: COUNTRIES[c].name,
    }))
    sents.sort((a, b) => b.sentiment.positive - a.sentiment.positive)
    const max = sents[0]
    const min = sents[sents.length - 1]
    return {
      delta: max.sentiment.positive - min.sentiment.positive,
      maxName: max.name,
      minName: min.name,
      best: sents.slice(0, 2).map((s) => s.name).join(' + '),
    }
  }, [countries, scenario])

  return (
    <div className="min-h-screen flex flex-col">
      <Header status="Insights Ready" statusKind="success" />

      <main className="flex-1 flex flex-col">
        {/* Scenario brief reminder */}
        <div className="px-6 pt-5 pb-4 border-b border-border bg-surface">
          <div className="flex items-start justify-between gap-6">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="section-num">05</span>
                <span className="font-display font-semibold text-xl">Compare Insights</span>
                <StatusPill status="success" />
              </div>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="text-2xl">{scenarioObj?.icon}</span>
                <div>
                  <div className="text-sm font-medium text-ink">{scenarioObj?.name}</div>
                  <div className="text-xs text-muted leading-snug max-w-2xl mt-0.5">{scenarioObj?.stimulus}</div>
                </div>
              </div>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <button onClick={() => navigate('/')} className="btn">↻ Run New Scenario</button>
              <button onClick={() => alert('Export coming soon')} className="btn">↓ Export Report</button>
              <button onClick={() => navigate('/interact')} className="btn btn-primary">Deep Interaction →</button>
            </div>
          </div>
        </div>

        {/* THE MONEY SHOT — three columns */}
        <div className="flex-1 flex min-h-0">
          {countries.map((c, i) => (
            <div
              key={c}
              className="flex-1 min-w-0 px-5 py-5 flex flex-col"
              style={{ borderRight: i < countries.length - 1 ? '1px solid var(--border)' : 'none' }}
            >
              <CountryColumn
                countryCode={c}
                scenarioId={scenario}
                startAt={i * 250}
                selectedIds={selectedPersonas?.[c] ?? null}
              />
            </div>
          ))}
        </div>

        {/* Bottom comparison strip */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 3.5, duration: 0.5 }}
          className="border-t border-border bg-surface px-6 py-4"
        >
          <div className="grid grid-cols-4 gap-6">
            <div>
              <div className="mono text-[10px] text-muted tracking-wider">SENTIMENT DELTA</div>
              <div className="mt-1 stat-num" style={{ fontSize: 24 }}>+{summary.delta}<span className="text-muted text-base ml-1">pts</span></div>
              <div className="text-xs text-muted mt-0.5">{summary.maxName} vs {summary.minName}</div>
            </div>
            <div>
              <div className="mono text-[10px] text-muted tracking-wider">RECOMMENDED MARKETS</div>
              <div className="mt-1 font-display font-semibold text-lg">{summary.best}</div>
              <div className="text-xs text-muted mt-0.5">Strongest positive signal</div>
            </div>
            <div>
              <div className="mono text-[10px] text-muted tracking-wider">CROSS-MARKET TONE</div>
              <div className="mt-1 font-display font-semibold text-lg">Mixed-Positive</div>
              <div className="text-xs text-muted mt-0.5">Cultural framing varies</div>
            </div>
            <div>
              <div className="mono text-[10px] text-muted tracking-wider">SAMPLE SIZE</div>
              <div className="mt-1 stat-num tabular" style={{ fontSize: 24 }}>{countries.length * 12}</div>
              <div className="text-xs text-muted mt-0.5">Synthesized reactions</div>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
