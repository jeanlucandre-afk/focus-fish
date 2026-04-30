import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Header from '../components/Header'
import WorkflowSteps from '../components/WorkflowSteps'
import StagedCounter from '../components/StagedCounter'
import { SCENARIOS, getScenario, isStakeholderScenario } from '../utils/data'
import { useRun } from '../context/RunContext'

const GOALS = ['Brand Reputation', 'Product Launch', 'Policy Reaction', 'Pricing Test']

const TONE_LABELS = {
  transparent: { label: 'Transparent', color: 'var(--success)' },
  defensive: { label: 'Defensive', color: 'var(--danger)' },
  optimistic: { label: 'Optimistic', color: 'var(--processing)' },
  bold: { label: 'Bold', color: 'var(--usa)' },
}

function ToneDetectionBlock({ scenarioObj }) {
  const [analyzing, setAnalyzing] = useState(true)
  const [logIdx, setLogIdx] = useState(0)
  const lines = [
    'classifying register...',
    'measuring hedge density...',
    'scoring forward-looking confidence...',
    'computing tone signal vectors',
  ]
  useEffect(() => {
    setAnalyzing(true)
    setLogIdx(0)
    const ts = []
    lines.forEach((_, i) => ts.push(setTimeout(() => setLogIdx((v) => Math.max(v, i + 1)), 350 + i * 380)))
    ts.push(setTimeout(() => setAnalyzing(false), 350 + lines.length * 380 + 200))
    return () => ts.forEach(clearTimeout)
  }, [scenarioObj?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const detected = scenarioObj?.detectedTone
  const signals = scenarioObj?.toneSignals || {}
  const max = Math.max(...Object.values(signals), 1)

  return (
    <div className="card mt-4" style={{ borderColor: analyzing ? 'var(--processing)' : 'var(--success)' }}>
      <div className="flex items-center justify-between mb-2">
        <span className="mono text-sm">↻ AUTO TONE DETECTION</span>
        <span className={`pill ${analyzing ? 'pill-processing' : 'pill-success'}`}>
          {analyzing ? 'ANALYZING' : 'COMPLETE'}
        </span>
      </div>

      {analyzing ? (
        <div className="space-y-1.5">
          {lines.slice(0, logIdx).map((l, i) => (
            <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mono text-[11px] text-muted flex items-center gap-2">
              <span className="text-success">›</span>
              {l}
            </motion.div>
          ))}
        </div>
      ) : (
        <div>
          <div className="flex items-baseline gap-3 mb-3">
            <span className="text-xs text-muted">DETECTED TONE</span>
            <span className="font-display font-semibold text-xl" style={{ color: TONE_LABELS[detected]?.color }}>
              {TONE_LABELS[detected]?.label}
            </span>
            <span className="ml-auto mono text-xs text-muted">
              <StagedCounter value={signals[detected] || 0} duration={600} suffix="%" /> confidence
            </span>
          </div>
          <div className="space-y-1.5">
            {Object.entries(signals).map(([key, val]) => (
              <div key={key} className="flex items-center gap-3">
                <div className="w-24 mono text-[11px] text-muted">{TONE_LABELS[key]?.label}</div>
                <div className="flex-1 h-2 bg-bg rounded overflow-hidden border border-border">
                  <motion.div
                    className="h-full"
                    style={{ background: key === detected ? TONE_LABELS[key]?.color : 'var(--subtle)' }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(val / max) * 100}%` }}
                    transition={{ duration: 0.8, delay: 0.1 }}
                  />
                </div>
                <div className="w-10 mono text-[11px] text-right tabular">{val}%</div>
              </div>
            ))}
          </div>
          <div className="mt-3 text-[11px] text-muted">
            System inferred tone from press-release semantics. <button className="underline hover:text-ink">↻ override</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function DefineScenario() {
  const navigate = useNavigate()
  const { scenario, setScenario, stimulus, setStimulus, goal, setGoal } = useRun()
  const current = getScenario(scenario)
  const isStake = isStakeholderScenario(current)

  useEffect(() => {
    if (current) setStimulus(current.stimulus)
  }, [scenario]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen flex flex-col">
      <Header status="System Ready" statusKind="success" />

      <main className="flex-1 px-6 py-12">
        <div className="max-w-7xl mx-auto grid grid-cols-12 gap-12">
          {/* Left: Workflow + headline */}
          <div className="col-span-5">
            <div className="section-label flex items-center gap-2 mb-3">
              <span>■</span>
              <span>System Status</span>
            </div>
            <h1 className="font-display text-5xl font-semibold text-ink leading-tight tracking-tight">
              System Ready
            </h1>
            <p className="text-muted mt-3">FocusFish is calibrated and ready for scenario input.</p>

            {isStake && (
              <div className="card mt-6">
                <div className="mono text-[10px] text-muted mb-1.5 tracking-wider">ACTIVE OPERATOR</div>
                <div className="font-display font-semibold text-base text-ink">{current.personaName}</div>
                <div className="text-xs text-muted">{current.personaRole}</div>
              </div>
            )}

            <div className="mt-8">
              <WorkflowSteps activeStep={1} />
            </div>
          </div>

          {/* Right: Scenario input */}
          <div className="col-span-7">
            <div className="card-strong">
              {/* Preset row */}
              <div className="flex items-center justify-between mb-4">
                <span className="mono text-sm">01 / Reality Brief</span>
                <span className="mono text-xs text-muted">PRESET</span>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-5">
                {SCENARIOS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setScenario(s.id)
                      setStimulus(s.stimulus)
                    }}
                    className={`text-left card transition-all ${
                      scenario === s.id ? 'border-ink' : 'border-border hover:border-muted'
                    }`}
                    style={{ padding: 14 }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-xl mb-1">{s.icon}</div>
                        <div className="text-xs font-semibold text-ink leading-tight">{s.name}</div>
                        <div className="text-[10px] mono text-muted mt-1">{s.category}</div>
                      </div>
                      {s.dimensions?.includes('stakeholder') && (
                        <span className="pill pill-success" style={{ padding: '2px 6px', fontSize: 9 }}>
                          ENT
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>

              <hr className="border-border" />

              {/* Stimulus */}
              <div className="mt-5 mb-1 mono text-sm flex items-center gap-2">
                <span className="text-muted">{'>_'}</span>
                <span>02 / {isStake ? 'Press Release Brief' : 'Stimulus Brief'}</span>
              </div>
              {isStake && (
                <div className="text-[11px] text-muted mb-2">
                  📎 Schwarz_Group_2025_CO2_Press_Release.pdf · 8 pages · uploaded
                </div>
              )}
              <textarea
                value={stimulus}
                onChange={(e) => setStimulus(e.target.value)}
                rows={5}
                className="w-full mt-2 p-4 mono text-sm rounded bg-bg border border-border focus:outline-none focus:border-ink resize-none scrollbar-thin"
                placeholder="Describe the ad, launch announcement, or policy you want to test..."
              />
              <div className="text-right mono text-[11px] text-muted mt-1">Engine: FocusFish-V0.1</div>

              {/* Tone detection (stakeholder only) */}
              <AnimatePresence mode="wait">
                {isStake && (
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    <ToneDetectionBlock scenarioObj={current} />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Goal */}
              {!isStake && (
                <>
                  <div className="mt-5 mb-2 mono text-xs text-muted tracking-wider">GOAL</div>
                  <div className="flex flex-wrap gap-2">
                    {GOALS.map((g) => (
                      <button
                        key={g}
                        onClick={() => setGoal(g)}
                        className={`tag transition-colors ${goal === g ? 'border-ink bg-ink text-white' : 'hover:border-ink'}`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {/* CTA */}
              <button
                onClick={() => navigate('/markets')}
                className="mt-6 w-full flex items-center justify-between btn btn-large btn-primary"
              >
                <span>{isStake ? 'Configure Audiences' : 'Try Now'}</span>
                <span>→</span>
              </button>
            </div>

            <div className="mt-3 flex items-start gap-2 text-xs text-warn-text px-3 py-2 rounded" style={{ background: 'var(--warn-bg)' }}>
              <span>⚠</span>
              <span>This is a static demo. AI persona chats are pre-scripted, not generated by an LLM. (Tip: press <span className="mono">⌘ + 5</span> any time to skip to Step 5.)</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
