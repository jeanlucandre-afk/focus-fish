import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Header from '../components/Header'
import WorkflowSteps from '../components/WorkflowSteps'
import StatusPill from '../components/StatusPill'
import { COUNTRIES, avatarUrl } from '../utils/data'
import { useRun, personaMatchesFilter } from '../context/RunContext'

const FILTERS = [
  { id: 'all', label: 'All Personas' },
  { id: 'genz', label: 'Gen-Z (≤25)' },
  { id: 'millennial', label: 'Millennial (26-40)' },
  { id: 'older', label: 'Gen-X / Boomer (41+)' },
  { id: 'trend', label: 'Trend-forward' },
  { id: 'frugal', label: 'Frugal' },
  { id: 'family', label: 'Family-first' },
  { id: 'brand', label: 'Brand-conscious' },
]

function PersonaToggleCard({ persona, country, selected, faded, onToggle }) {
  return (
    <motion.div
      layout
      onClick={onToggle}
      animate={{ opacity: faded ? 0.4 : 1 }}
      whileHover={{ y: -2 }}
      className={`card cursor-pointer transition-all ${selected ? 'border-ink' : 'border-border hover:border-muted'}`}
      style={{ padding: 16 }}
    >
      <div className="flex items-start gap-3">
        <img src={avatarUrl(persona.id, country)} alt="" className="w-10 h-10 rounded-full bg-bg border border-border flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className={`font-medium text-ink text-sm leading-tight ${country === 'china' ? 'cn' : ''}`}>{persona.name}</div>
          {persona.name !== persona.nameRoman && (
            <div className="text-xs text-muted leading-tight">{persona.nameRoman}</div>
          )}
          <div className="text-[11px] text-muted mt-0.5">
            {persona.age} · {persona.role.split(' ').slice(0, 2).join(' ')}
          </div>
        </div>
        <div
          className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
            selected ? 'border-ink bg-ink text-white' : 'border-border'
          }`}
        >
          {selected && <span className="text-[10px]">✓</span>}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {persona.values.slice(0, 2).map((v) => (
          <span key={v} className="text-[10px] text-muted px-1.5 py-0.5 rounded bg-bg border border-border">
            {v}
          </span>
        ))}
      </div>
    </motion.div>
  )
}

export default function BuildFocusGroups() {
  const navigate = useNavigate()
  const { countries, isPersonaSelected, togglePersona, selectedCount, totalCount, activeFilter, applyFilter } = useRun()
  const [generating, setGenerating] = useState(true)
  const [revealCount, setRevealCount] = useState(0)

  const total = totalCount()

  useEffect(() => {
    setGenerating(true)
    setRevealCount(0)
    const t1 = setTimeout(() => setGenerating(false), 1400)
    const ts = []
    for (let i = 0; i < total; i++) {
      ts.push(setTimeout(() => setRevealCount((c) => Math.max(c, i + 1)), 1400 + i * 80))
    }
    return () => {
      clearTimeout(t1)
      ts.forEach(clearTimeout)
    }
  }, [countries.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  const sel = selectedCount()

  return (
    <div className="min-h-screen flex flex-col">
      <Header status={generating ? 'Generating Personas...' : 'Personas Ready'} statusKind={generating ? 'processing' : 'success'} />
      <main className="flex-1 px-6 py-10">
        <div className="max-w-7xl mx-auto grid grid-cols-12 gap-10">
          <div className="col-span-3">
            <WorkflowSteps activeStep={3} />
          </div>

          <div className="col-span-9">
            <div className="flex items-end justify-between mb-2">
              <div className="flex items-center gap-3">
                <span className="section-num">03</span>
                <h2 className="font-display text-2xl font-semibold text-ink">Focus Group Composition</h2>
                <StatusPill status={generating ? 'processing' : 'success'} />
              </div>
              <div className="mono text-xs text-muted">POST /api/personas/generate</div>
            </div>
            <p className="text-sm text-muted mb-6">
              LLM analyzes scenario context and synthesizes culturally-distinct personas. Toggle individuals or use a filter to refine to a specific subgroup before running the simulation.
            </p>

            {/* Stat row */}
            <div className="card grid grid-cols-3 mb-6" style={{ padding: 0 }}>
              {[
                { v: revealCount, l: 'PERSONAS GENERATED' },
                { v: sel, l: 'SELECTED FOR SIMULATION' },
                { v: countries.reduce((a, c) => a + (COUNTRIES[c]?.platforms.length || 0), 0), l: 'PLATFORMS MAPPED' },
              ].map((s, i) => (
                <div key={s.l} className="text-center py-6 px-4" style={{ borderRight: i < 2 ? '1px solid var(--border)' : 'none' }}>
                  <div className="stat-num tabular">{s.v}</div>
                  <div className="mt-1 mono text-[11px] text-muted tracking-wider">{s.l}</div>
                </div>
              ))}
            </div>

            {/* Filter chips */}
            <div className="mb-5">
              <div className="mono text-[10px] text-muted mb-2 tracking-wider">REFINE TO SUBGROUP — applies across all countries</div>
              <div className="flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => applyFilter(f.id)}
                    className={`tag transition-colors ${activeFilter === f.id ? 'border-ink bg-ink text-white' : 'hover:border-ink'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Country columns */}
            <div className="space-y-8">
              {countries.map((cc) => {
                const country = COUNTRIES[cc]
                if (!country) return null
                return (
                  <div key={cc}>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{country.flag}</span>
                        <span className="font-display font-semibold text-lg">{country.name}</span>
                        <span className="mono text-xs text-muted">
                          · {country.personas.filter((p) => isPersonaSelected(cc, p.id)).length} of {country.personas.length} selected
                        </span>
                      </div>
                      <button onClick={() => alert('Regenerate group — coming soon')} className="mono text-xs text-muted hover:text-ink">↻ Regenerate Group</button>
                    </div>
                    <div className={`country-bar ${cc} mb-4`} />
                    <div className="grid grid-cols-3 gap-3">
                      <AnimatePresence>
                        {country.personas.map((p, i) => {
                          const before = countries
                            .slice(0, countries.indexOf(cc))
                            .reduce((acc, x) => acc + (COUNTRIES[x]?.personas.length || 0), 0)
                          const globalIdx = before + i
                          if (globalIdx >= revealCount) return null
                          const selected = isPersonaSelected(cc, p.id)
                          const faded = activeFilter !== 'all' && !personaMatchesFilter(p, activeFilter)
                          return (
                            <motion.div
                              key={p.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.3 }}
                            >
                              <PersonaToggleCard
                                persona={p}
                                country={cc}
                                selected={selected}
                                faded={faded}
                                onToggle={() => togglePersona(cc, p.id)}
                              />
                            </motion.div>
                          )
                        })}
                      </AnimatePresence>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-10 flex items-center justify-between">
              <button onClick={() => navigate('/markets')} className="btn">← Back</button>
              <div className="flex items-center gap-3">
                <span className="mono text-xs text-muted">
                  <span className="text-ink font-semibold">{sel}</span> of {total} personas active
                </span>
                <button
                  onClick={() => navigate('/run')}
                  disabled={generating || sel === 0}
                  className="btn btn-large btn-primary disabled:opacity-40"
                >
                  Run Simulation →
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
