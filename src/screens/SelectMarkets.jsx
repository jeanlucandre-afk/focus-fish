import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Header from '../components/Header'
import WorkflowSteps from '../components/WorkflowSteps'
import StatusPill from '../components/StatusPill'
import PriorityBadge from '../components/PriorityBadge'
import AgentTypewriter from '../components/AgentTypewriter'
import {
  COUNTRY_LIST, COUNTRY_ORDER, COUNTRIES, REGION_LIST, STAKEHOLDER_ROLES,
  isStakeholderScenario, getScenario, getAgentReasoning, getRecommendedAudiences, countPersonasInCell,
} from '../utils/data'
import { useRun } from '../context/RunContext'

const STUB_COUNTRIES = [
  { code: 'uk', flag: '🇬🇧', name: 'United Kingdom' },
  { code: 'jp', flag: '🇯🇵', name: 'Japan' },
  { code: 'br', flag: '🇧🇷', name: 'Brazil' },
  { code: 'de', flag: '🇩🇪', name: 'Germany' },
  { code: 'mx', flag: '🇲🇽', name: 'Mexico' },
]

function MarketCard({ country, selected, onToggle }) {
  return (
    <motion.div
      layout
      onClick={onToggle}
      className={`card cursor-pointer transition-all ${selected ? 'border-ink' : 'border-border hover:border-muted'}`}
      style={{ padding: selected ? 24 : 16 }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="text-3xl leading-none">{country.flag}</span>
          <div>
            <div className="font-display font-semibold text-lg text-ink leading-tight">{country.name}</div>
            <div className={`text-xs text-muted ${country.code === 'china' ? 'cn' : ''}`}>
              {country.nameLocal} · {country.language}
            </div>
          </div>
        </div>
        <div
          className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
            selected ? 'border-ink bg-ink text-white' : 'border-border'
          }`}
        >
          {selected && <span className="text-[10px]">✓</span>}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {selected && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="pt-3 border-t border-border">
              <div className="mono text-[10px] text-muted mb-2 tracking-wider">ACTIVE PLATFORMS</div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {country.platforms.map((p) => (
                  <span key={p} className="tag">{p}</span>
                ))}
              </div>

              <div className="mono text-[10px] text-muted mb-2 tracking-wider">DEMOGRAPHIC SPLIT</div>
              <div className="flex h-2 w-full overflow-hidden rounded-sm bg-border mb-1">
                <div className="bg-ink" style={{ width: `${country.demographics.genZ}%` }} />
                <div className="bg-muted" style={{ width: `${country.demographics.millennial}%` }} />
                <div className="bg-subtle" style={{ width: `${country.demographics.genX}%` }} />
                <div className="bg-border" style={{ width: `${country.demographics.boomer}%` }} />
              </div>
              <div className="grid grid-cols-4 gap-2 mono text-[10px] text-muted">
                <span>Z {country.demographics.genZ}%</span>
                <span>M {country.demographics.millennial}%</span>
                <span>X {country.demographics.genX}%</span>
                <span>B {country.demographics.boomer}%</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// =============== NEW AGENTIC FLOW ===============
function AgentThinkingCard({ scenarioObj, onDone }) {
  const lines = [
    `parsing ${scenarioObj?.name || 'document'}...`,
    'extracting subject entities · 14 found',
    'inferring stakeholder relevance...',
    'computing market priority weights',
    'matching against persona pool · 22 candidates',
  ]
  const [shown, setShown] = useState(0)
  useEffect(() => {
    setShown(0)
    const ts = []
    lines.forEach((_, i) => {
      ts.push(setTimeout(() => setShown((v) => Math.max(v, i + 1)), 200 + i * 320))
    })
    ts.push(setTimeout(() => onDone?.(), 200 + lines.length * 320 + 250))
    return () => ts.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="card-strong"
    >
      <div className="flex items-center gap-2 mb-3">
        <span className="w-2 h-2 rounded-full bg-processing animate-pulse-soft" />
        <span className="mono text-xs text-muted tracking-wider">FOCUSFISH AGENT · ANALYZING</span>
      </div>
      <div className="space-y-1.5">
        {lines.slice(0, shown).map((l, i) => (
          <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mono text-xs text-ink flex gap-2">
            <span style={{ color: 'var(--success)' }}>›</span>
            <span>{l}</span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}

function MarketRecommendationCard({ regionCode, reasoning, selected, onToggle }) {
  const region = COUNTRIES[regionCode]
  if (!region) return null
  return (
    <motion.button
      whileHover={{ y: -1 }}
      onClick={onToggle}
      className={`card text-left transition-all ${selected ? 'border-ink shadow-sm' : 'border-border hover:border-muted'}`}
      style={{ padding: 18 }}
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-3">
          <span className="text-3xl leading-none">{region.flag}</span>
          <div>
            <div className="font-display font-semibold text-lg text-ink">{region.name}</div>
            <div className="text-xs text-muted">{region.language}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PriorityBadge priority={reasoning?.priority || 'MEDIUM'} />
          <div
            className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
              selected ? 'border-ink bg-ink text-white' : 'border-border'
            }`}
          >
            {selected && <span className="text-[10px]">✓</span>}
          </div>
        </div>
      </div>
      <div className="text-sm text-ink leading-snug mb-3 italic" style={{ color: 'var(--muted)' }}>
        "{reasoning?.reason || 'Relevant market for this announcement.'}"
      </div>
      <div className="flex flex-wrap gap-1">
        {region.platforms.slice(0, 4).map((p) => (
          <span key={p} className="text-[10px] mono text-muted px-1.5 py-0.5 rounded bg-bg border border-border">{p}</span>
        ))}
      </div>
    </motion.button>
  )
}

function AudienceRecommendationCard({ stakeholderId, reasoning, selected, onToggle, personaCount }) {
  const meta = STAKEHOLDER_ROLES.find((x) => x.id === stakeholderId)
  if (!meta) return null
  return (
    <motion.button
      whileHover={{ y: -1 }}
      onClick={onToggle}
      className={`card text-left transition-all ${selected ? 'border-ink shadow-sm' : 'border-border hover:border-muted'}`}
      style={{ padding: 16 }}
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl leading-none">{meta.icon}</span>
          <div>
            <div className="font-display font-semibold text-base text-ink leading-tight">{meta.label}</div>
            <div className="text-[11px] text-muted">{meta.desc}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PriorityBadge priority={reasoning?.priority || 'MEDIUM'} />
          <div
            className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
              selected ? 'border-ink bg-ink text-white' : 'border-border'
            }`}
          >
            {selected && <span className="text-[10px]">✓</span>}
          </div>
        </div>
      </div>
      <div className="text-xs text-muted leading-snug mb-2 italic">
        "{reasoning?.reason || 'Relevant audience.'}"
      </div>
      <div className="mono text-[10px] text-muted">{personaCount} personas synth-ready</div>
    </motion.button>
  )
}

function AgenticAudienceFlow() {
  const navigate = useNavigate()
  const { scenario, countries, setCountries, selectedCells, setSelectedCells } = useRun()
  const scenarioObj = getScenario(scenario)
  const reasoning = getAgentReasoning(scenario)
  const regionsAll = scenarioObj?.regions || []
  const audiencesAll = scenarioObj?.stakeholders || []

  // Phase: 'thinking' -> 'markets' -> 'audiences'
  const [phase, setPhase] = useState('thinking')
  const [selectedMarkets, setSelectedMarkets] = useState(() => {
    // Default: HIGH and MEDIUM priority markets pre-checked
    const defaults = []
    for (const r of regionsAll) {
      const p = reasoning?.markets?.[r]?.priority
      if (p === 'HIGH' || p === 'MEDIUM') defaults.push(r)
    }
    return defaults.length ? defaults : regionsAll.slice(0, 3)
  })
  const [selectedAudiences, setSelectedAudiences] = useState(() => {
    const recommended = getRecommendedAudiences(scenario)
    return recommended.length ? recommended : audiencesAll.slice(0, 4)
  })

  // Helper: persona count across selected markets for a given audience
  const personaCount = (audience) => {
    return selectedMarkets.reduce((acc, r) => acc + countPersonasInCell(r, audience), 0)
  }

  function toggleMarket(r) {
    setSelectedMarkets((prev) => prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r])
  }
  function toggleAudience(a) {
    setSelectedAudiences((prev) => prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a])
  }

  // Final commit: when user hits Synthesize, sync state to RunContext
  function commit() {
    setCountries(selectedMarkets)
    const cells = {}
    for (const r of selectedMarkets) {
      cells[r] = selectedAudiences.filter((a) => countPersonasInCell(r, a) > 0)
    }
    setSelectedCells(cells)
    navigate('/groups')
  }

  const totalPersonas = selectedMarkets.reduce((acc, r) => {
    return acc + selectedAudiences.reduce((a2, aud) => a2 + countPersonasInCell(r, aud), 0)
  }, 0)

  const totalCells = selectedMarkets.reduce((acc, r) => {
    return acc + selectedAudiences.filter((a) => countPersonasInCell(r, a) > 0).length
  }, 0)

  return (
    <>
      <div className="flex items-end justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="section-num">02</span>
          <h2 className="font-display text-2xl font-semibold text-ink">Agentic Audience Discovery</h2>
        </div>
        <div className="mono text-xs text-muted">POST /api/audiences/discover</div>
      </div>

      <div className="space-y-5">
        {/* Card 0: Agent thinking */}
        <AnimatePresence>
          {phase === 'thinking' && (
            <AgentThinkingCard
              scenarioObj={scenarioObj}
              onDone={() => setPhase('markets')}
            />
          )}
        </AnimatePresence>

        {/* Card 1: Recommended Markets */}
        <AnimatePresence>
          {phase !== 'thinking' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="card-strong"
            >
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-success" />
                <span className="mono text-xs text-muted tracking-wider">FOCUSFISH AGENT · MARKETS</span>
              </div>
              <p className="text-sm text-ink leading-relaxed mb-1 italic" style={{ color: 'var(--muted)' }}>
                <AgentTypewriter
                  text={reasoning?.intro || 'I read the document. Here are the markets where this announcement will land hardest.'}
                  speedMs={18}
                  start={phase !== 'thinking'}
                />
              </p>
              <div className="text-[11px] mono text-muted mb-4 mt-3">PRE-SELECTED HIGH + MEDIUM PRIORITY MARKETS · click to toggle</div>
              <div className="grid grid-cols-2 gap-3">
                {regionsAll.map((r) => (
                  <MarketRecommendationCard
                    key={r}
                    regionCode={r}
                    reasoning={reasoning?.markets?.[r]}
                    selected={selectedMarkets.includes(r)}
                    onToggle={() => toggleMarket(r)}
                  />
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between">
                <span className="mono text-xs text-muted">
                  <span className="text-ink font-semibold">{selectedMarkets.length}</span> markets selected
                </span>
                {phase === 'markets' && (
                  <button
                    onClick={() => setPhase('audiences')}
                    disabled={selectedMarkets.length === 0}
                    className="btn btn-primary disabled:opacity-40"
                  >
                    Continue to Audiences →
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Card 2: Recommended Audiences */}
        <AnimatePresence>
          {phase === 'audiences' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15 }}
              className="card-strong"
            >
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-success" />
                <span className="mono text-xs text-muted tracking-wider">FOCUSFISH AGENT · AUDIENCES</span>
              </div>
              <p className="text-sm leading-relaxed mb-4 italic" style={{ color: 'var(--muted)' }}>
                <AgentTypewriter
                  text={`Based on ${selectedMarkets.length} markets and the press release content, here are the audiences whose reactions matter most. I've pre-selected the ones most likely to shape the narrative.`}
                  speedMs={14}
                />
              </p>
              <div className="grid grid-cols-2 gap-3">
                {audiencesAll.map((a) => (
                  <AudienceRecommendationCard
                    key={a}
                    stakeholderId={a}
                    reasoning={reasoning?.audiences?.[a]}
                    selected={selectedAudiences.includes(a)}
                    onToggle={() => toggleAudience(a)}
                    personaCount={personaCount(a)}
                  />
                ))}
              </div>

              <div className="mt-5 card grid grid-cols-3 text-center" style={{ padding: 0 }}>
                <div className="py-4 px-3" style={{ borderRight: '1px solid var(--border)' }}>
                  <div className="stat-num tabular" style={{ fontSize: 26 }}>{selectedMarkets.length}</div>
                  <div className="mt-1 mono text-[10px] text-muted tracking-wider">MARKETS</div>
                </div>
                <div className="py-4 px-3" style={{ borderRight: '1px solid var(--border)' }}>
                  <div className="stat-num tabular" style={{ fontSize: 26 }}>{selectedAudiences.length}</div>
                  <div className="mt-1 mono text-[10px] text-muted tracking-wider">AUDIENCES</div>
                </div>
                <div className="py-4 px-3">
                  <div className="stat-num tabular" style={{ fontSize: 26 }}>{totalPersonas}</div>
                  <div className="mt-1 mono text-[10px] text-muted tracking-wider">PERSONAS</div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <button onClick={() => setPhase('markets')} className="btn">← Back</button>
                <button
                  onClick={commit}
                  disabled={totalPersonas === 0}
                  className="btn btn-large btn-primary disabled:opacity-40"
                >
                  Synthesize {totalCells} Focus Groups →
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}

function StakeholderMatrix_LEGACY() {
  // Kept temporarily — not used. Will remove in cleanup pass.
  const navigate = useNavigate()
  const { scenario, selectedCells, toggleCell, isCellSelected, bulkSelectCells } = useRun()
  const scenarioObj = getScenario(scenario)
  const regions = scenarioObj?.regions || []
  const stakeholders = scenarioObj?.stakeholders || []

  const totalCells = regions.length * stakeholders.length
  const activeCells = Object.values(selectedCells).reduce((acc, arr) => acc + (arr?.length || 0), 0)

  const totalPersonas = regions.reduce((acc, r) => {
    const region = COUNTRIES[r]
    const active = selectedCells[r] || []
    return acc + (region?.personas || []).filter((p) => active.includes(p.stakeholderRole)).length
  }, 0)

  const bulkChips = [
    { id: 'all', label: 'All Cells', pred: () => true },
    { id: 'public', label: 'Public View (Consumers + Talent)', pred: ({ stakeholder }) => stakeholder === 'consumer' || stakeholder === 'talent' },
    { id: 'boardroom', label: 'Boardroom View (Employees + Partners)', pred: ({ stakeholder }) => stakeholder === 'employee' || stakeholder === 'partner' },
    { id: 'germany', label: 'All Germany', pred: ({ region }) => region === 'germany' },
    { id: 'consumers', label: 'All Consumers', pred: ({ stakeholder }) => stakeholder === 'consumer' },
    { id: 'partners', label: 'All Partners', pred: ({ stakeholder }) => stakeholder === 'partner' },
  ]

  return (
    <>
      <div className="flex items-end justify-between mb-2">
        <div className="flex items-center gap-3">
          <span className="section-num">02</span>
          <h2 className="font-display text-2xl font-semibold text-ink">Select Audiences</h2>
          <StatusPill status="success" label={`${activeCells} CELLS`} />
        </div>
        <div className="mono text-xs text-muted">POST /api/audiences/configure</div>
      </div>
      <p className="text-sm text-muted mb-6">
        Audiences combine <span className="text-ink font-medium">region</span> with <span className="text-ink font-medium">stakeholder role</span>. Each cell is its own micro-focus-group with its own decision-impact metric.
      </p>

      {/* Bulk-select chips */}
      <div className="flex flex-wrap gap-2 mb-5">
        <span className="mono text-[10px] text-muted self-center mr-1">QUICK SELECT</span>
        {bulkChips.map((c) => (
          <button key={c.id} onClick={() => bulkSelectCells(c.pred)} className="tag hover:border-ink">{c.label}</button>
        ))}
      </div>

      {/* Matrix */}
      <div className="card mb-6" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="w-full">
          <thead>
            <tr>
              <th className="px-4 py-3 text-left mono text-[10px] text-muted tracking-wider border-b border-border">REGION</th>
              {stakeholders.map((s) => {
                const meta = STAKEHOLDER_ROLES.find((x) => x.id === s)
                return (
                  <th key={s} className="px-4 py-3 text-center border-b border-border" style={{ minWidth: 130 }}>
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-base">{meta?.icon}</span>
                      <span className="mono text-[10px] tracking-wider text-ink">{meta?.label.toUpperCase()}</span>
                      <span className="text-[9px] text-muted leading-tight">{meta?.desc}</span>
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {regions.map((r) => {
              const region = COUNTRIES[r]
              return (
                <tr key={r} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-4 align-top" style={{ width: 220 }}>
                    <div className={`country-bar ${r === 'germany' ? 'china' : r === 'us-corporate' ? 'usa' : r === 'eu' ? 'india' : ''} mb-2`} style={{ background: r === 'germany' ? '#000' : r === 'eu' ? '#003399' : r === 'us-corporate' ? 'var(--usa)' : 'var(--india)' }} />
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{region?.flag}</span>
                      <span className="font-display font-semibold text-base">{region?.name}</span>
                    </div>
                    <div className="text-[11px] text-muted mt-0.5">{region?.language}</div>
                    <div className="text-[10px] text-muted mt-1">{region?.platforms.slice(0, 3).join(' · ')}</div>
                  </td>
                  {stakeholders.map((s) => {
                    const sel = isCellSelected(r, s)
                    const personasInCell = (region?.personas || []).filter((p) => p.stakeholderRole === s).length
                    const hasData = personasInCell > 0
                    return (
                      <td key={s} className="px-2 py-2 text-center align-middle" style={{ minWidth: 130 }}>
                        <motion.button
                          whileHover={hasData ? { y: -1 } : {}}
                          onClick={() => hasData && toggleCell(r, s)}
                          disabled={!hasData}
                          className={`w-full h-full p-3 rounded transition-all border-2 ${
                            sel ? 'border-ink bg-ink text-white' : hasData ? 'border-border hover:border-muted bg-surface' : 'border-border bg-bg opacity-40 cursor-not-allowed'
                          }`}
                        >
                          {sel ? (
                            <div>
                              <div className="text-sm font-semibold mb-0.5">✓ Active</div>
                              <div className="mono text-[10px] opacity-80">{personasInCell} personas</div>
                            </div>
                          ) : hasData ? (
                            <div>
                              <div className="text-sm font-medium text-ink mb-0.5">+ Add</div>
                              <div className="mono text-[10px] text-muted">{personasInCell} personas avail</div>
                            </div>
                          ) : (
                            <div>
                              <div className="mono text-[10px] text-muted">no data</div>
                            </div>
                          )}
                        </motion.button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Stat row */}
      <div className="card grid grid-cols-3 mb-6" style={{ padding: 0 }}>
        {[
          { v: activeCells, l: 'CELLS ACTIVE' },
          { v: totalPersonas, l: 'STAKEHOLDERS' },
          { v: regions.length, l: 'REGIONS' },
        ].map((s, i) => (
          <div key={s.l} className="text-center py-6 px-4" style={{ borderRight: i < 2 ? '1px solid var(--border)' : 'none' }}>
            <div className="stat-num tabular">{s.v}</div>
            <div className="mt-1 mono text-[11px] text-muted tracking-wider">{s.l}</div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/')} className="btn">← Back</button>
        <button
          onClick={() => navigate('/groups')}
          disabled={activeCells === 0}
          className="btn btn-large btn-primary disabled:opacity-40"
        >
          Synthesize Focus Groups →
        </button>
      </div>
    </>
  )
}

export default function SelectMarkets() {
  const navigate = useNavigate()
  const { scenario, countries, setCountries } = useRun()
  const scenarioObj = getScenario(scenario)
  const isStake = isStakeholderScenario(scenarioObj)

  const toggle = (code) => {
    setCountries((c) => (c.includes(code) ? c.filter((x) => x !== code) : [...c, code]))
  }

  const selectedCount = countries.length
  const platformCount = countries.reduce((acc, c) => acc + (COUNTRY_LIST.find((x) => x.code === c)?.platforms.length || 0), 0)
  const langs = new Set(countries.map((c) => COUNTRY_LIST.find((x) => x.code === c)?.language).filter(Boolean))

  return (
    <div className="min-h-screen flex flex-col">
      <Header status="Markets Loaded" statusKind="success" />
      <main className="flex-1 px-6 py-10">
        <div className="max-w-7xl mx-auto grid grid-cols-12 gap-10">
          <div className="col-span-3">
            <WorkflowSteps activeStep={2} />
          </div>

          <div className="col-span-9">
            {isStake ? (
              <AgenticAudienceFlow />
            ) : (
            <>
            <div className="flex items-end justify-between mb-2">
              <div className="flex items-center gap-3">
                <span className="section-num">02</span>
                <h2 className="font-display text-2xl font-semibold text-ink">Select Markets</h2>
                <StatusPill status="success" label="3 ACTIVE" />
              </div>
              <div className="mono text-xs text-muted">POST /api/markets/configure</div>
            </div>
            <p className="text-sm text-muted mb-6">Pick the countries to include in this focus group run. Each market activates locale-specific platforms, languages, and demographic targeting.</p>

            <div className="grid grid-cols-3 gap-4 mb-6">
              {COUNTRY_LIST.map((c) => (
                <MarketCard key={c.code} country={c} selected={countries.includes(c.code)} onToggle={() => toggle(c.code)} />
              ))}
            </div>

            {/* Stat row */}
            <div className="card grid grid-cols-3 mb-6" style={{ padding: 0 }}>
              {[
                { v: selectedCount, l: 'MARKETS' },
                { v: platformCount, l: 'PLATFORMS' },
                { v: langs.size, l: 'LANGUAGES' },
              ].map((s, i) => (
                <div key={s.l} className="text-center py-6 px-4" style={{ borderRight: i < 2 ? '1px solid var(--border)' : 'none' }}>
                  <div className="stat-num">{s.v}</div>
                  <div className="mt-1 mono text-[11px] text-muted tracking-wider">{s.l}</div>
                </div>
              ))}
            </div>

            <div className="mb-6">
              <div className="mono text-xs text-muted mb-3 tracking-wider">MORE MARKETS — COMING SOON</div>
              <div className="flex flex-wrap gap-2">
                {STUB_COUNTRIES.map((s) => (
                  <button
                    key={s.code}
                    onClick={() => alert(`${s.name} — coming soon`)}
                    className="tag opacity-60 hover:opacity-100"
                  >
                    {s.flag} {s.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button onClick={() => navigate('/')} className="btn">← Back</button>
              <button
                onClick={() => navigate('/groups')}
                disabled={!selectedCount}
                className="btn btn-large btn-primary disabled:opacity-40"
              >
                Configure Focus Groups →
              </button>
            </div>
            </>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
