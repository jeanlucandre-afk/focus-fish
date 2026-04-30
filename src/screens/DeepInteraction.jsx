import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Header from '../components/Header'
import StatusPill from '../components/StatusPill'
import { useSearchParams } from 'react-router-dom'
import { COUNTRIES, avatarUrl, getScenario, isStakeholderScenario, STAKEHOLDER_ROLES, getSubFocusGroups } from '../utils/data'
import { useRun } from '../context/RunContext'
import { generatePersonaReply, reportAgentReply, surveyResponseFor, surveyFollowupReply, suggestedFollowups } from '../utils/chatEngine'

const TABS = [
  { id: 'chat', label: 'Chat with Persona', icon: '💬', desc: 'Have a 1-on-1 conversation with any persona' },
  { id: 'survey', label: 'Send Survey', icon: '📋', desc: 'Push a question to the entire focus group, get structured responses' },
  { id: 'report', label: 'Ask ReportAgent', icon: '◇', desc: 'Query a synthesis agent that knows the full simulation' },
]

const AGE_FILTERS = [
  { id: 'all', label: 'All ages' },
  { id: 'genz', label: 'Gen-Z (≤25)', test: (p) => p.age <= 25 },
  { id: 'millennial', label: 'Millennial (26-40)', test: (p) => p.age >= 26 && p.age <= 40 },
  { id: 'genx', label: 'Gen-X (41-55)', test: (p) => p.age >= 41 && p.age <= 55 },
  { id: 'boomer', label: 'Boomer (55+)', test: (p) => p.age > 55 },
]

const SUGGESTED_REPORT_QUESTIONS = [
  "What's the biggest risk in launching across these three markets?",
  'Who are the strongest brand advocates and why?',
  'Compare sentiment across markets — what drives the delta?',
  'What\'s the recommended go-to-market sequence?',
  'What concerns are the loudest right now?',
]

const SUGGESTED_PERSONA_QUESTIONS = [
  'What did you think of the price?',
  'Would you recommend this to a friend?',
  'What concerns you most about this?',
  'Who else in your circle would care?',
  'How does this compare to alternatives?',
]

const SURVEY_TEMPLATES_CONSUMER = [
  {
    id: 'nps',
    type: 'scale',
    question: 'How likely are you to recommend this to a friend or colleague? (1 = very unlikely, 5 = very likely)',
  },
  {
    id: 'price',
    type: 'choice',
    question: 'How does the pricing feel to you?',
    options: ['Way too expensive', 'A bit pricey', 'Fair', 'Great value', 'Steal'],
  },
  {
    id: 'concern',
    type: 'choice',
    question: "What's your top concern?",
    options: ['Health/ingredients', 'Pricing', 'Quality', 'Brand trust', 'Nothing — looks good'],
  },
]

const SURVEY_TEMPLATES_STAKEHOLDER = [
  {
    id: 'buy',
    type: 'scale',
    question: 'Likelihood to buy from Schwarz Group / Lidl in the next 12 months (1 = much less likely, 5 = much more likely)',
    audience: 'consumer',
  },
  {
    id: 'morale',
    type: 'scale',
    question: 'Internal morale impact — how does this announcement affect how you feel about your employer? (1-5)',
    audience: 'employee',
  },
  {
    id: 'apply',
    type: 'scale',
    question: 'Likelihood to apply to a Schwarz Group role given this announcement (1-5)',
    audience: 'talent',
  },
  {
    id: 'partner',
    type: 'scale',
    question: 'Likelihood to continue or expand the partnership with Schwarz Group (1 = much less likely, 5 = much more likely)',
    audience: 'partner',
  },
  {
    id: 'concern-stake',
    type: 'choice',
    question: "What's your biggest concern about this announcement?",
    options: ['Greenwashing risk', 'Lack of third-party audit', 'Implementation cost', 'No concerns', 'Need more detail'],
    audience: 'all',
  },
]

// ----- CHAT WITH PERSONA -----
function ChatWithPersona({ scenario, allPersonas }) {
  const [activeId, setActiveId] = useState(allPersonas[0]?.id ?? null)
  const [history, setHistory] = useState({}) // { personaId: [{role, text, ts}] }
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const scrollRef = useRef(null)
  const active = allPersonas.find((p) => p.id === activeId)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [history, activeId, typing])

  const send = (text) => {
    if (!text.trim() || !active) return
    const userMsg = { role: 'user', text, ts: Date.now() }
    setHistory((h) => ({ ...h, [active.id]: [...(h[active.id] || []), userMsg] }))
    setDraft('')
    setTyping(true)
    setTimeout(() => {
      const reply = generatePersonaReply(active, active.country, text, scenario)
      setHistory((h) => ({
        ...h,
        [active.id]: [...(h[active.id] || []), { role: 'persona', text: reply.text, sentiment: reply.sentiment, ts: Date.now() }],
      }))
      setTyping(false)
    }, 700 + Math.random() * 800)
  }

  const messages = (active && history[active.id]) || []

  return (
    <div className="grid grid-cols-12 gap-6 h-[calc(100vh-220px)]">
      {/* Persona list */}
      <div className="col-span-3 card overflow-hidden flex flex-col" style={{ padding: 0 }}>
        <div className="px-4 py-3 border-b border-border">
          <div className="mono text-[10px] text-muted tracking-wider">SIMULATED POPULATION</div>
          <div className="text-sm font-semibold mt-0.5">{allPersonas.length} personas online</div>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          {allPersonas.map((p) => {
            const isActive = p.id === activeId
            return (
              <button
                key={p.id}
                onClick={() => setActiveId(p.id)}
                className={`w-full px-4 py-3 flex items-center gap-2.5 border-l-2 transition-colors text-left hover:bg-bg ${
                  isActive ? 'bg-bg' : ''
                }`}
                style={{ borderLeftColor: isActive ? `var(--${p.country})` : 'transparent' }}
              >
                <img src={avatarUrl(p.id, p.country)} alt="" className="w-8 h-8 rounded-full bg-bg border border-border flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium text-ink truncate ${p.country === 'china' ? 'cn' : ''}`}>{p.name}</div>
                  <div className="text-[11px] text-muted truncate">{COUNTRIES[p.country].flag} {p.role}</div>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse-soft flex-shrink-0" />
              </button>
            )
          })}
        </div>
      </div>

      {/* Conversation area */}
      <div className="col-span-9 card flex flex-col" style={{ padding: 0 }}>
        {active && (
          <>
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src={avatarUrl(active.id, active.country)} alt="" className="w-10 h-10 rounded-full bg-bg border border-border" />
                <div>
                  <div className={`font-semibold text-ink ${active.country === 'china' ? 'cn' : ''}`}>
                    {active.name}
                    {active.name !== active.nameRoman && (
                      <span className="text-muted ml-2 text-sm font-normal">{active.nameRoman}</span>
                    )}
                  </div>
                  <div className="text-xs text-muted">
                    {active.age} · {active.role} · {active.city} · {COUNTRIES[active.country].flag} {COUNTRIES[active.country].name}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 max-w-md justify-end">
                {active.values.map((v) => (
                  <span key={v} className="text-[10px] mono text-muted px-1.5 py-0.5 rounded bg-bg border border-border">{v}</span>
                ))}
              </div>
            </div>

            {/* Suggested prompts (when no messages) */}
            {messages.length === 0 && (
              <div className="px-5 py-4 border-b border-border bg-bg">
                <div className="mono text-[10px] text-muted mb-2 tracking-wider">SUGGESTED QUESTIONS</div>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_PERSONA_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      onClick={() => send(q)}
                      className="tag hover:border-ink hover:bg-surface text-left"
                      style={{ whiteSpace: 'normal' }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Conversation */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin px-5 py-4 space-y-3">
              <AnimatePresence>
                {messages.map((m, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {m.role === 'persona' && (
                      <img src={avatarUrl(active.id, active.country)} alt="" className="w-6 h-6 rounded-full bg-bg border border-border mr-2 flex-shrink-0 mt-1" />
                    )}
                    <div
                      className={`max-w-[70%] rounded-md px-3.5 py-2.5 ${
                        m.role === 'user'
                          ? 'bg-ink text-white'
                          : 'bg-bg border border-border text-ink'
                      } ${m.role === 'persona' && active.country === 'china' ? 'cn' : ''}`}
                    >
                      <div className="text-sm leading-snug whitespace-pre-wrap">{m.text}</div>
                    </div>
                  </motion.div>
                ))}
                {typing && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex items-center gap-2 px-1"
                  >
                    <img src={avatarUrl(active.id, active.country)} alt="" className="w-6 h-6 rounded-full bg-bg border border-border" />
                    <div className="bg-bg border border-border rounded-md px-3 py-2 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" />
                      <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" style={{ animationDelay: '0.2s' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" style={{ animationDelay: '0.4s' }} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => { e.preventDefault(); send(draft) }}
              className="px-5 py-4 border-t border-border flex gap-2"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message ${active.nameRoman}...`}
                className="flex-1 px-3 py-2.5 rounded border border-border bg-surface text-sm focus:outline-none focus:border-ink"
              />
              <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>Send →</button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

// ----- SEND SURVEY -----
function SendSurvey({ scenario, allPersonas, isStakeholder }) {
  const INITIAL_TEMPLATES = isStakeholder ? SURVEY_TEMPLATES_STAKEHOLDER : SURVEY_TEMPLATES_CONSUMER
  // Templates live in component state so the user can edit existing questions
  // and add custom ones inline. The seed data still comes from the constants above.
  const [templates, setTemplates] = useState(() => INITIAL_TEMPLATES.map((t) => ({ ...t })))
  const [template, setTemplate] = useState(templates[0]?.id)
  const [editingId, setEditingId] = useState(null) // id of template being edited inline
  const [running, setRunning] = useState(false)
  // Multi-select: which questions actually get sent on "Send Survey". Defaults
  // to all preset questions selected. The user can toggle individual ones.
  const [selectedIds, setSelectedIds] = useState(() => new Set(INITIAL_TEMPLATES.map((t) => t.id)))
  function toggleSelected(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }
  function selectAll() { setSelectedIds(new Set(templates.map((t) => t.id))) }
  function selectNone() { setSelectedIds(new Set()) }
  // Per-question responses — keyed by template id so each question retains its
  // own response set + statistics, not just the most recently sent one.
  const [responsesByTemplate, setResponsesByTemplate] = useState({}) // { [tplId]: [{persona, response}] }
  const responses = responsesByTemplate[template] || []
  const setResponses = (updater) => {
    setResponsesByTemplate((prev) => {
      const cur = prev[template] || []
      const next = typeof updater === 'function' ? updater(cur) : updater
      return { ...prev, [template]: next }
    })
  }
  const tpl = templates.find((t) => t.id === template)

  function updateTemplate(id, patch) {
    setTemplates((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  }
  function addCustomQuestion() {
    const id = `custom-${Date.now()}`
    const next = {
      id,
      type: 'scale',
      question: 'Custom question — click to edit',
      audience: 'all',
    }
    setTemplates((prev) => [...prev, next])
    setSelectedIds((prev) => new Set([...prev, id]))
    setTemplate(id)
    setEditingId(id)
  }
  function removeTemplate(id) {
    setTemplates((prev) => {
      const filtered = prev.filter((t) => t.id !== id)
      if (template === id && filtered.length > 0) setTemplate(filtered[0].id)
      return filtered
    })
    setSelectedIds((prev) => { const n = new Set(prev); n.delete(id); return n })
    setResponsesByTemplate((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  // ----- Follow-up state -----
  const [activeFollowupId, setActiveFollowupId] = useState(null)
  const [followupHistory, setFollowupHistory] = useState({}) // { personaId: [{role, text, ts}] }
  const [followupDraft, setFollowupDraft] = useState('')
  const [followupTyping, setFollowupTyping] = useState(false)
  const followupScrollRef = useRef(null)

  const activeRespondent = responses.find((r) => r.persona.id === activeFollowupId)

  useEffect(() => {
    if (followupScrollRef.current) followupScrollRef.current.scrollTop = followupScrollRef.current.scrollHeight
  }, [activeFollowupId, followupHistory, followupTyping])

  function openFollowup(personaId) {
    setActiveFollowupId(personaId)
    setFollowupDraft('')
  }
  function closeFollowup() {
    setActiveFollowupId(null)
    setFollowupDraft('')
  }
  function sendFollowup(text) {
    if (!text.trim() || !activeRespondent) return
    const userMsg = { role: 'user', text, ts: Date.now() }
    setFollowupHistory((h) => ({
      ...h,
      [activeFollowupId]: [...(h[activeFollowupId] || []), userMsg],
    }))
    setFollowupDraft('')
    setFollowupTyping(true)
    setTimeout(() => {
      const reply = surveyFollowupReply(
        activeRespondent.persona,
        activeRespondent.persona.country,
        tpl.question,
        activeRespondent.response.value,
        text,
        scenario
      )
      setFollowupHistory((h) => ({
        ...h,
        [activeFollowupId]: [...(h[activeFollowupId] || []), { role: 'persona', text: reply.text, sentiment: reply.sentiment, ts: Date.now() }],
      }))
      setFollowupTyping(false)
    }, 700 + Math.random() * 600)
  }

  // Send the survey to every active persona for EVERY currently-selected question.
  // Responses for each question are stored independently in `responsesByTemplate`,
  // so the Results panel below can show stats for all questions in parallel.
  const send = () => {
    const selected = templates.filter((t) => selectedIds.has(t.id))
    if (selected.length === 0) return
    setActiveFollowupId(null)
    setFollowupHistory({})
    setResponsesByTemplate((prev) => {
      const next = { ...prev }
      selected.forEach((t) => { next[t.id] = [] })
      return next
    })
    setRunning(true)

    let outstanding = selected.length * allPersonas.length
    selected.forEach((selectedTpl, qi) => {
      // Stagger questions by ~600ms so they start in sequence and each
      // question's histogram fills in observably (rather than all at once).
      const questionStartDelay = qi * 600
      allPersonas.forEach((p, i) => {
        setTimeout(() => {
          const r = surveyResponseFor(p, p.country, selectedTpl.question, selectedTpl.options, scenario)
          setResponsesByTemplate((prev) => ({
            ...prev,
            [selectedTpl.id]: [...(prev[selectedTpl.id] || []), { persona: p, response: r }],
          }))
          outstanding--
          if (outstanding <= 0) setRunning(false)
        }, questionStartDelay + 220 + i * 110 + Math.random() * 200)
      })
    })
  }

  // Aggregate responses
  const distribution = useMemo(() => {
    if (!tpl) return null
    if (tpl.type === 'choice') {
      const counts = Object.fromEntries(tpl.options.map((o) => [o, 0]))
      responses.forEach((r) => { if (counts[r.response.value] !== undefined) counts[r.response.value]++ })
      return counts
    }
    // scale 1-5
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    responses.forEach((r) => { counts[r.response.value] = (counts[r.response.value] || 0) + 1 })
    return counts
  }, [responses, tpl])

  const max = distribution ? Math.max(...Object.values(distribution), 1) : 1

  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Composer */}
      <div className="col-span-5">
        <div className="card-strong">
          <div className="mono text-sm mb-4">01 / Survey Composer</div>

          <div className="flex items-center justify-between mb-2">
            <div className="mono text-[10px] text-muted tracking-wider">QUESTIONS · check to include</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="mono text-[10px] text-muted hover:text-ink"
              >all</button>
              <span className="mono text-[10px] text-muted">·</span>
              <button
                type="button"
                onClick={selectNone}
                className="mono text-[10px] text-muted hover:text-ink"
              >none</button>
              <button
                type="button"
                onClick={addCustomQuestion}
                className="mono text-[10px] text-ink hover:text-processing border border-border rounded px-2 py-1 hover:border-ink transition-colors ml-2"
              >
                + Add custom
              </button>
            </div>
          </div>
          <div className="space-y-2 mb-5">
            {templates.map((t) => {
              const respCount = (responsesByTemplate[t.id] || []).length
              const isActive = template === t.id
              const isEditing = editingId === t.id
              const isSelected = selectedIds.has(t.id)
              return (
                <div
                  key={t.id}
                  className={`card transition-all ${isSelected ? (isActive ? 'border-ink' : 'border-muted') : 'border-border opacity-60 hover:opacity-100'}`}
                  style={{ padding: 12 }}
                >
                  <div className="flex items-start gap-2">
                    {/* Per-question selector — checkbox decides whether this
                        question gets sent. Decoupled from the "active for editing"
                        state so the user can edit one question while toggling
                        which ones to actually run. */}
                    <button
                      type="button"
                      onClick={() => toggleSelected(t.id)}
                      className={`flex-shrink-0 mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-colors ${isSelected ? 'border-ink bg-ink text-white' : 'border-muted bg-surface'}`}
                      title={isSelected ? 'Click to skip this question' : 'Click to include this question'}
                    >
                      {isSelected && <span className="text-[9px] leading-none">✓</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTemplate(t.id)}
                      className="mono text-[11px] text-muted flex-shrink-0 mt-0.5 hover:text-ink"
                      title={t.type === 'scale' ? 'Switch to multiple choice' : 'Switch to 1-5 scale'}
                    >
                      {t.type === 'scale' ? '1—5' : 'CHOICE'}
                    </button>
                    {isEditing ? (
                      <textarea
                        value={t.question}
                        onChange={(e) => updateTemplate(t.id, { question: e.target.value })}
                        onBlur={() => setEditingId(null)}
                        autoFocus
                        rows={2}
                        className="flex-1 text-sm text-ink leading-snug bg-bg border border-border rounded px-2 py-1 focus:outline-none focus:border-ink"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setTemplate(t.id); setEditingId(t.id) }}
                        className="flex-1 text-left text-sm text-ink leading-snug hover:text-processing"
                      >
                        {t.question}
                      </button>
                    )}
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      {respCount > 0 && (
                        <span className="mono text-[10px] text-muted tabular">{respCount} resp</span>
                      )}
                      {(t.id.startsWith('custom-') || templates.length > 1) && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); removeTemplate(t.id) }}
                          className="mono text-[10px] text-muted hover:text-danger"
                          title="Remove this question"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                  {/* Choice-type editor — adjust options inline */}
                  {isEditing && t.type === 'choice' && (
                    <div className="mt-2 space-y-1">
                      <div className="mono text-[9px] text-muted tracking-wider">OPTIONS · enter to add</div>
                      {(t.options || []).map((opt, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <input
                            value={opt}
                            onChange={(e) => {
                              const next = [...t.options]
                              next[i] = e.target.value
                              updateTemplate(t.id, { options: next })
                            }}
                            className="flex-1 text-xs text-ink bg-bg border border-border rounded px-2 py-1 focus:outline-none focus:border-ink"
                          />
                          <button
                            type="button"
                            onClick={() => updateTemplate(t.id, { options: t.options.filter((_, j) => j !== i) })}
                            className="mono text-[10px] text-muted hover:text-danger"
                          >✕</button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => updateTemplate(t.id, { options: [...(t.options || []), 'New option'] })}
                        className="mono text-[10px] text-ink hover:text-processing"
                      >+ option</button>
                    </div>
                  )}
                  {/* Type toggle when editing */}
                  {isEditing && (
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateTemplate(t.id, { type: 'scale', options: undefined })}
                        className={`mono text-[10px] px-2 py-1 rounded border ${t.type === 'scale' ? 'border-ink bg-ink text-white' : 'border-border text-muted hover:border-muted'}`}
                      >1—5 scale</button>
                      <button
                        type="button"
                        onClick={() => updateTemplate(t.id, { type: 'choice', options: t.options || ['Option A', 'Option B', 'Option C'] })}
                        className={`mono text-[10px] px-2 py-1 rounded border ${t.type === 'choice' ? 'border-ink bg-ink text-white' : 'border-border text-muted hover:border-muted'}`}
                      >Multiple choice</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="mono text-[10px] text-muted mb-2 tracking-wider">SELECTED · {selectedIds.size} of {templates.length} questions</div>
          <div className="text-sm text-ink mb-5">
            {selectedIds.size === 0 ? <span className="text-muted">No questions selected — check at least one above.</span> : `Each persona will answer ${selectedIds.size} ${selectedIds.size === 1 ? 'question' : 'questions'}; results land in the panel on the right.`}
          </div>

          <div className="mono text-[10px] text-muted mb-2 tracking-wider">RECIPIENTS</div>
          <div className="text-sm text-ink mb-5">{allPersonas.length} active personas across {new Set(allPersonas.map((p) => p.country)).size} markets</div>

          <button
            onClick={send}
            disabled={running || selectedIds.size === 0}
            className="w-full btn btn-large btn-primary disabled:opacity-50"
          >
            {running
              ? 'Sending…'
              : selectedIds.size === 0
                ? 'Select at least one question'
                : `Send ${selectedIds.size} ${selectedIds.size === 1 ? 'question' : 'questions'} to ${allPersonas.length} personas →`}
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="col-span-7">
        <div className="card-strong h-full flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="mono text-sm">02 / Results</div>
            <StatusPill status={running ? 'running' : responses.length ? 'success' : 'ready'} label={running ? 'COLLECTING' : responses.length ? `${responses.length} RESPONSES` : 'AWAITING SEND'} />
          </div>

          {responses.length === 0 && !running && (
            <div className="flex-1 flex items-center justify-center text-sm text-muted text-center px-8">
              Pick a survey template and hit send. Responses will arrive over a few seconds with live updating histogram.
            </div>
          )}

          {(running || responses.length > 0) && distribution && (
            <>
              {/* All-questions overview — every template that has responses gets
                  its own histogram. Fixes the bug where only the active question
                  showed stats. The active template is highlighted at the top. */}
              <div className="mb-6">
                <div className="mono text-[10px] text-muted mb-3 tracking-wider">RESULTS · ALL QUESTIONS</div>
                <div className="space-y-5">
                  {templates.filter((t) => (responsesByTemplate[t.id] || []).length > 0 || t.id === template).map((t) => {
                    const tplResponses = responsesByTemplate[t.id] || []
                    let dist
                    if (t.type === 'choice') {
                      dist = Object.fromEntries((t.options || []).map((o) => [o, 0]))
                      tplResponses.forEach((r) => { if (dist[r.response.value] !== undefined) dist[r.response.value]++ })
                    } else {
                      dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
                      tplResponses.forEach((r) => { dist[r.response.value] = (dist[r.response.value] || 0) + 1 })
                    }
                    const tMax = Math.max(...Object.values(dist), 1)
                    const isActive = t.id === template
                    const total = tplResponses.length
                    return (
                      <motion.div
                        key={t.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.32 }}
                        className={`rounded border ${isActive ? 'border-ink bg-bg' : 'border-border'}`}
                        style={{ padding: 12 }}
                      >
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div className="text-xs text-ink leading-snug flex-1">
                            <span className="mono text-[10px] text-muted mr-1.5">{t.type === 'scale' ? '1—5' : 'CHOICE'}</span>
                            {t.question}
                          </div>
                          <div className="mono text-[10px] text-muted tabular flex-shrink-0">
                            {total} {total === 1 ? 'resp' : 'resps'}
                          </div>
                        </div>
                        {total === 0 ? (
                          <div className="mono text-[10px] text-muted italic">No responses yet — send the survey to populate.</div>
                        ) : (
                          <div className="space-y-1.5">
                            {Object.entries(dist).map(([key, count]) => (
                              <div key={key} className="flex items-center gap-3">
                                <div className="w-32 text-[11px] text-ink truncate flex-shrink-0 text-right">
                                  {t.type === 'scale' ? (
                                    <span className="text-amber-500">{'★'.repeat(Number(key))}<span className="text-muted">{'★'.repeat(5 - Number(key))}</span></span>
                                  ) : key}
                                </div>
                                <div className="flex-1 h-5 bg-surface rounded overflow-hidden">
                                  <motion.div
                                    className="h-full bg-ink"
                                    initial={{ width: 0 }}
                                    animate={{ width: `${(count / tMax) * 100}%` }}
                                    transition={{ duration: 0.55, ease: 'easeOut' }}
                                  />
                                </div>
                                <div className="w-7 mono text-[11px] tabular text-right">{count}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )
                  })}
                </div>
              </div>

              {/* Per-persona response feed OR follow-up panel */}
              {!activeFollowupId ? (
                <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin border-t border-border pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="mono text-[10px] text-muted tracking-wider">INDIVIDUAL RESPONSES</div>
                    <div className="mono text-[10px] text-muted">click any row to follow up</div>
                  </div>
                  <div className="space-y-1.5">
                    <AnimatePresence>
                      {responses.map((r, i) => {
                        const hasFollowup = (followupHistory[r.persona.id] || []).length > 0
                        return (
                          <motion.button
                            key={r.persona.id}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            onClick={() => openFollowup(r.persona.id)}
                            className="w-full flex items-center gap-2 text-sm text-left px-2 py-1.5 rounded hover:bg-bg border border-transparent hover:border-border transition-all"
                          >
                            <img src={avatarUrl(r.persona.id, r.persona.country)} alt="" className="w-6 h-6 rounded-full bg-bg border border-border" />
                            <div className="flex-1 truncate">
                              <span className={`font-medium ${r.persona.country === 'china' ? 'cn' : ''}`}>{r.persona.nameRoman}</span>
                              <span className="text-muted text-xs ml-2">{COUNTRIES[r.persona.country].flag}</span>
                              {hasFollowup && (
                                <span className="ml-2 mono text-[10px] text-success">✎ followed up</span>
                              )}
                            </div>
                            <span className="mono text-xs flex-shrink-0">
                              {r.response.type === 'scale' ? '★'.repeat(r.response.value) : r.response.value}
                            </span>
                            <span className="mono text-[10px] text-muted flex-shrink-0">→</span>
                          </motion.button>
                        )
                      })}
                    </AnimatePresence>
                  </div>
                </div>
              ) : (
                <FollowupPanel
                  respondent={activeRespondent}
                  surveyQuestion={tpl.question}
                  history={followupHistory[activeFollowupId] || []}
                  draft={followupDraft}
                  onDraftChange={setFollowupDraft}
                  typing={followupTyping}
                  onSend={sendFollowup}
                  onBack={closeFollowup}
                  scrollRef={followupScrollRef}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ----- FOLLOW-UP PANEL (slide-in inside Survey results) -----
function FollowupPanel({ respondent, surveyQuestion, history, draft, onDraftChange, typing, onSend, onBack, scrollRef }) {
  if (!respondent) return null
  const { persona, response } = respondent
  const answerLabel = response.type === 'scale' ? `${response.value} ★` : `"${response.value}"`
  const suggested = suggestedFollowups(response.value, surveyQuestion)

  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex-1 min-h-0 flex flex-col border-t border-border pt-3"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <button onClick={onBack} className="mono text-xs text-muted hover:text-ink">← Back to responses</button>
        <span className="mono text-[10px] text-muted tracking-wider">1-on-1 FOLLOW-UP</span>
      </div>
      <div className="flex items-start gap-3 mb-3 pb-3 border-b border-border">
        <img src={avatarUrl(persona.id, persona.country)} alt="" className="w-10 h-10 rounded-full bg-bg border border-border flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`font-semibold text-ink text-sm ${persona.country === 'china' ? 'cn' : ''}`}>{persona.name}</span>
            {persona.name !== persona.nameRoman && (
              <span className="text-xs text-muted">· {persona.nameRoman}</span>
            )}
            <span className="ml-1 text-xs text-muted">{COUNTRIES[persona.country].flag} {persona.role}</span>
          </div>
          <div className="mt-1 text-[11px] text-muted leading-snug">
            <span className="mono mr-1">SURVEY ANSWER:</span> <span className="text-ink">{answerLabel}</span>
          </div>
        </div>
      </div>

      {/* Suggested prompts when empty */}
      {history.length === 0 && (
        <div className="mb-3">
          <div className="mono text-[10px] text-muted mb-1.5 tracking-wider">SUGGESTED FOLLOW-UPS</div>
          <div className="flex flex-wrap gap-1.5">
            {suggested.map((q) => (
              <button
                key={q}
                onClick={() => onSend(q)}
                className="tag hover:border-ink hover:bg-bg text-left"
                style={{ whiteSpace: 'normal' }}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversation */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto scrollbar-thin space-y-2 pr-1">
        <AnimatePresence>
          {history.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'persona' && (
                <img src={avatarUrl(persona.id, persona.country)} alt="" className="w-6 h-6 rounded-full bg-bg border border-border mr-2 flex-shrink-0 mt-1" />
              )}
              <div className={`max-w-[80%] rounded-md px-3 py-2 text-sm ${
                m.role === 'user' ? 'bg-ink text-white' : 'bg-bg border border-border text-ink'
              } ${m.role === 'persona' && persona.country === 'china' ? 'cn' : ''}`}>
                {m.text}
              </div>
            </motion.div>
          ))}
          {typing && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
              <img src={avatarUrl(persona.id, persona.country)} alt="" className="w-6 h-6 rounded-full bg-bg border border-border" />
              <div className="bg-bg border border-border rounded-md px-3 py-2 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" style={{ animationDelay: '0.2s' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" style={{ animationDelay: '0.4s' }} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => { e.preventDefault(); onSend(draft) }}
        className="mt-3 pt-3 border-t border-border flex gap-2"
      >
        <input
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          placeholder={`Ask ${persona.nameRoman} about their answer...`}
          className="flex-1 px-3 py-2 rounded border border-border bg-surface text-sm focus:outline-none focus:border-ink"
        />
        <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>Send →</button>
      </form>
    </motion.div>
  )
}

// ----- ASK REPORT AGENT -----
function ReportAgent({ scenario }) {
  const [history, setHistory] = useState([])
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [history, typing])

  const ask = (text) => {
    if (!text.trim()) return
    setHistory((h) => [...h, { role: 'user', text }])
    setDraft('')
    setTyping(true)
    setTimeout(() => {
      const reply = reportAgentReply(text)
      setHistory((h) => [...h, { role: 'agent', text: reply }])
      setTyping(false)
    }, 800 + Math.random() * 700)
  }

  return (
    <div className="grid grid-cols-12 gap-6 h-[calc(100vh-220px)]">
      {/* Suggested questions */}
      <div className="col-span-3">
        <div className="card h-full" style={{ padding: 0 }}>
          <div className="px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-7 h-7 rounded bg-ink text-white flex items-center justify-center mono text-xs font-bold">RA</span>
              <div>
                <div className="text-sm font-semibold">ReportAgent</div>
                <div className="text-[11px] text-muted">v0.1 · Synthesis online</div>
              </div>
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="mono text-[10px] text-muted mb-2 tracking-wider">SUGGESTED QUESTIONS</div>
            <div className="space-y-1.5">
              {SUGGESTED_REPORT_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => ask(q)}
                  className="w-full text-left text-xs text-ink hover:bg-bg px-2 py-1.5 rounded leading-snug border border-transparent hover:border-border transition-all"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
          <div className="px-4 py-3 border-t border-border mt-auto">
            <div className="mono text-[10px] text-muted mb-2 tracking-wider">CONNECTED DATA</div>
            <div className="space-y-1 text-xs text-muted">
              <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-success" /> Simulation graph (3 markets)</div>
              <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-success" /> Persona social context</div>
              <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-success" /> Sentiment time-series</div>
            </div>
          </div>
        </div>
      </div>

      {/* Conversation */}
      <div className="col-span-9 card flex flex-col" style={{ padding: 0 }}>
        <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin px-5 py-5 space-y-4">
          {history.length === 0 && !typing && (
            <div className="flex flex-col items-center justify-center h-full text-center px-12">
              <div className="w-16 h-16 rounded-lg bg-ink text-white flex items-center justify-center mono text-xl font-bold mb-4">RA</div>
              <div className="font-display text-2xl font-semibold mb-2">ReportAgent is online</div>
              <div className="text-muted text-sm max-w-md">
                I have full context of the simulation — all personas, all messages, all sentiment data.
                Ask me anything about the focus group results, or pick a suggested question on the left to get started.
              </div>
            </div>
          )}
          <AnimatePresence>
            {history.map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}
              >
                {m.role === 'agent' && (
                  <div className="w-8 h-8 rounded bg-ink text-white flex items-center justify-center mono text-xs font-bold flex-shrink-0">RA</div>
                )}
                <div className={`max-w-[78%] ${m.role === 'user' ? 'bg-ink text-white' : 'bg-bg border border-border'} rounded-md px-4 py-3 text-sm leading-relaxed`}>
                  {m.text}
                </div>
              </motion.div>
            ))}
            {typing && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3 items-center">
                <div className="w-8 h-8 rounded bg-ink text-white flex items-center justify-center mono text-xs font-bold flex-shrink-0">RA</div>
                <div className="bg-bg border border-border rounded-md px-4 py-3 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" />
                  <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" style={{ animationDelay: '0.2s' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse-soft" style={{ animationDelay: '0.4s' }} />
                  <span className="text-xs text-muted ml-1">Synthesizing...</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); ask(draft) }}
          className="px-5 py-4 border-t border-border flex gap-2"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask the ReportAgent about the simulation..."
            className="flex-1 px-3 py-2.5 rounded border border-border bg-surface text-sm focus:outline-none focus:border-ink"
          />
          <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>Ask →</button>
        </form>
      </div>
    </div>
  )
}

// ===================================================================
// TARGETED GROUPS — sub-focus-group simulator
// ===================================================================

function TargetedGroupCard({ group, onSelect, active }) {
  const region = COUNTRIES[group.region]
  const audMeta = STAKEHOLDER_ROLES.find((r) => r.id === group.audience)
  return (
    <motion.button
      whileHover={{ y: -1 }}
      onClick={onSelect}
      className={`text-left card transition-all w-full ${active ? 'border-ink shadow-sm' : 'border-border hover:border-muted'}`}
      style={{ padding: 14 }}
    >
      <div className="flex items-start gap-2 mb-2">
        <span className="text-xl">{group.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="font-display font-semibold text-sm leading-tight">{group.name}</div>
          <div className="flex items-center gap-1 mt-1 flex-wrap">
            <span className="text-[10px] mono px-1.5 py-0.5 rounded bg-bg border border-border">{region?.flag} {region?.name}</span>
            <span className="text-[10px] mono px-1.5 py-0.5 rounded bg-bg border border-border">{audMeta?.icon} {audMeta?.label}</span>
          </div>
        </div>
      </div>
      <div className="text-[11px] text-muted leading-snug italic">"{group.reason}"</div>
    </motion.button>
  )
}

function TargetedGroupSimulation({ group, allPersonas }) {
  const region = COUNTRIES[group.region]
  const audMeta = STAKEHOLDER_ROLES.find((r) => r.id === group.audience)

  // If the group has its own dedicated personaPool, use it. Otherwise fall back
  // to filtering the existing region personas by region+audience+age.
  const groupPersonas = useMemo(() => {
    if (Array.isArray(group.personaPool) && group.personaPool.length > 0) {
      return group.personaPool
    }
    const all = []
    for (const c of Object.keys(COUNTRIES)) {
      const country = COUNTRIES[c]
      if (!country) continue
      for (const p of (country.personas || [])) {
        if (group.region && c !== group.region) continue
        if (group.audience && p.stakeholderRole !== group.audience) continue
        const filter = group.demoFilter
        if (filter?.ageMin && p.age < filter.ageMin) continue
        if (filter?.ageMax && p.age > filter.ageMax) continue
        all.push({ ...p, country: c })
      }
    }
    return all
  }, [group])

  const [running, setRunning] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [transcript, setTranscript] = useState([])

  const probingQuestions = [
    "What's the single biggest concern this announcement raises for you?",
    "If Schwarz could change one thing, what would matter most?",
  ]

  function runSubSimulation() {
    if (groupPersonas.length === 0) return
    setRunning(true)
    setCompleted(false)
    setTranscript([])
    const events = []
    let acc = 350
    events.push({ delay: acc, item: { role: 'agent', text: `I've gathered ${groupPersonas.length} ${audMeta?.label.toLowerCase() || 'people'} matching "${group.name}". Let's hear from them on the press release.` } })
    acc += 1100
    probingQuestions.forEach((q) => {
      events.push({ delay: acc, item: { role: 'agent-q', text: q } })
      acc += 700
      groupPersonas.forEach((p) => {
        const reply = generatePersonaReply(p, p.country, q, 'schwarz-co2')
        events.push({ delay: acc, item: { role: 'persona', persona: p, text: reply.text, sentiment: reply.sentiment } })
        acc += 850 + Math.random() * 350
      })
    })
    events.push({ delay: acc + 500, item: { role: 'agent', text: 'Synthesizing findings...' } })
    acc += 1200
    events.push({ delay: acc, item: { role: 'report' } })
    events.forEach((e) => setTimeout(() => setTranscript((t) => [...t, e.item]), e.delay))
    setTimeout(() => { setRunning(false); setCompleted(true) }, acc + 300)
  }

  useEffect(() => {
    setTranscript([])
    setCompleted(false)
    setRunning(false)
  }, [group.id])

  const report = useMemo(() => {
    if (!completed) return null
    const personaMessages = transcript.filter((t) => t.role === 'persona')
    const positiveCount = personaMessages.filter((t) => t.sentiment === 'positive').length
    const negativeCount = personaMessages.filter((t) => t.sentiment === 'negative').length
    const neutralCount = personaMessages.filter((t) => t.sentiment === 'neutral').length
    const lean = positiveCount > negativeCount ? 'positive' : negativeCount > positiveCount ? 'negative' : 'mixed'
    const notable = personaMessages.find((m) => m.sentiment === 'negative') || personaMessages[0]
    return {
      lean, positiveCount, negativeCount, neutralCount,
      sampleQuotes: personaMessages.slice(0, 2).map((m) => ({ name: m.persona?.nameRoman, text: m.text, sentiment: m.sentiment })),
      keyInsight: notable ? `Most distinctive voice: ${notable.persona?.nameRoman} — "${notable.text.slice(0, 90)}${notable.text.length > 90 ? '…' : ''}"` : null,
    }
  }, [completed, transcript])

  return (
    <div className="space-y-3">
      <div className="card-strong">
        <div className="flex items-start justify-between mb-2 gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="text-3xl">{group.icon}</span>
            <div className="flex-1 min-w-0">
              <div className="font-display font-semibold text-lg text-ink leading-tight">{group.name}</div>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <span className="text-[11px] mono px-1.5 py-0.5 rounded bg-bg border border-border">{region?.flag} {region?.name}</span>
                <span className="text-[11px] mono px-1.5 py-0.5 rounded bg-bg border border-border">{audMeta?.icon} {audMeta?.label}</span>
                {group.demoFilter?.ageMin && (
                  <span className="text-[11px] mono px-1.5 py-0.5 rounded bg-bg border border-border">Age {group.demoFilter.ageMin}-{group.demoFilter.ageMax || '∞'}</span>
                )}
                {group.demoFilter?.ageMax && !group.demoFilter.ageMin && (
                  <span className="text-[11px] mono px-1.5 py-0.5 rounded bg-bg border border-border">≤{group.demoFilter.ageMax}</span>
                )}
                <span className="text-[11px] mono text-muted">{groupPersonas.length} matched</span>
              </div>
            </div>
          </div>
          <button onClick={runSubSimulation} disabled={running || groupPersonas.length === 0} className="btn btn-primary disabled:opacity-40 flex-shrink-0">
            {running ? 'Running...' : completed ? '↻ Re-run' : '▶ Run Sub-Simulation'}
          </button>
        </div>
        <div className="text-xs text-muted leading-snug italic">"{group.reason}"</div>
      </div>

      {transcript.length > 0 && (
        <div className="card flex flex-col" style={{ padding: 0 }}>
          <div className="px-4 py-2 border-b border-border flex items-center justify-between">
            <span className="mono text-xs text-muted">Live Sub-Simulation</span>
            <span className="mono text-[11px] tabular text-muted">{transcript.filter((t) => t.role === 'persona').length} replies</span>
          </div>
          <div className="overflow-y-auto scrollbar-thin px-4 py-3 space-y-2" style={{ maxHeight: 480 }}>
            <AnimatePresence>
              {transcript.map((t, i) => {
                if (t.role === 'agent' || t.role === 'agent-q') {
                  return (
                    <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2">
                      <div className="w-7 h-7 rounded bg-ink text-white flex items-center justify-center mono text-[10px] font-bold flex-shrink-0">RA</div>
                      <div className={`flex-1 ${t.role === 'agent-q' ? 'card' : ''}`} style={t.role === 'agent-q' ? { padding: 10, background: 'var(--bg)' } : {}}>
                        {t.role === 'agent-q' && <div className="mono text-[10px] text-muted mb-1 tracking-wider">PROBING QUESTION</div>}
                        <div className="text-sm text-ink leading-snug">{t.text}</div>
                      </div>
                    </motion.div>
                  )
                }
                if (t.role === 'persona') {
                  const isCJK = t.persona.country === 'china'
                  return (
                    <motion.div key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2 pl-9">
                      <img src={avatarUrl(t.persona.id, t.persona.country)} alt="" className="w-6 h-6 rounded-full bg-bg border border-border flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-1.5">
                          <span className={`text-xs font-semibold text-ink ${isCJK ? 'cn' : ''}`}>{t.persona.name}</span>
                          <span className="text-[10px] mono text-muted">· {t.persona.role}</span>
                        </div>
                        <div className={`text-xs text-ink leading-snug mt-0.5 ${isCJK ? 'cn' : ''}`}>{t.text}</div>
                      </div>
                    </motion.div>
                  )
                }
                if (t.role === 'report' && report) {
                  return (
                    <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card-strong mt-3">
                      <div className="flex items-center gap-2 mb-3">
                        <span>📝</span>
                        <span className="font-display font-semibold text-base">Sub-Simulation Mini-Report</span>
                      </div>
                      <div className="grid grid-cols-3 gap-4 mb-3">
                        <div>
                          <div className="mono text-[10px] text-muted tracking-wider">LEAN</div>
                          <div className="font-display font-semibold text-base mt-0.5 capitalize" style={{ color: report.lean === 'positive' ? 'var(--success)' : report.lean === 'negative' ? 'var(--danger)' : 'var(--muted)' }}>{report.lean}</div>
                        </div>
                        <div>
                          <div className="mono text-[10px] text-muted tracking-wider">POSITIVE</div>
                          <div className="font-display font-semibold text-base mt-0.5">{report.positiveCount}</div>
                        </div>
                        <div>
                          <div className="mono text-[10px] text-muted tracking-wider">NEGATIVE</div>
                          <div className="font-display font-semibold text-base mt-0.5">{report.negativeCount}</div>
                        </div>
                      </div>
                      {report.keyInsight && (
                        <div className="mt-2 mb-3 p-2 rounded bg-bg border border-border text-xs text-ink leading-snug italic">
                          {report.keyInsight}
                        </div>
                      )}
                      <div>
                        <div className="mono text-[10px] text-muted mb-1.5 tracking-wider">SAMPLE QUOTES</div>
                        {report.sampleQuotes.map((q, qi) => (
                          <div key={qi} className="text-xs text-ink leading-snug mb-1.5 pl-3 border-l-2 border-border italic">
                            <span className="font-medium not-italic">{q.name}:</span> "{q.text}"
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )
                }
                return null
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {transcript.length === 0 && groupPersonas.length === 0 && (
        <div className="card text-sm text-muted text-center py-6">
          No personas in the simulation match this group's filters. Pick a different group or widen your simulation scope.
        </div>
      )}
    </div>
  )
}

function TargetedGroups({ scenario, presetGroupId }) {
  const subGroups = getSubFocusGroups(scenario)
  const [activeGroupId, setActiveGroupId] = useState(presetGroupId || subGroups[0]?.id || null)
  useEffect(() => {
    if (presetGroupId) setActiveGroupId(presetGroupId)
  }, [presetGroupId])
  const activeGroup = subGroups.find((g) => g.id === activeGroupId)

  if (!subGroups.length) {
    return (
      <div className="card-strong text-center py-10">
        <div className="font-display font-semibold text-lg mb-1">No targeted groups for this scenario</div>
        <div className="text-sm text-muted">Targeted groups are auto-generated for stakeholder scenarios after the simulation completes.</div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-4">
        <div className="mono text-[10px] text-muted mb-2 tracking-wider">RECOMMENDED BY AGENT</div>
        <div className="space-y-2">
          {subGroups.map((g) => (
            <TargetedGroupCard key={g.id} group={g} active={activeGroupId === g.id} onSelect={() => setActiveGroupId(g.id)} />
          ))}
        </div>
        <div className="mt-3 text-[11px] text-muted leading-snug px-1">
          Sub-focus-groups are auto-recommended based on the dominant signals from the general simulation. Select one to launch a focused sub-simulation.
        </div>
      </div>
      <div className="col-span-8">
        {activeGroup ? <TargetedGroupSimulation group={activeGroup} allPersonas={[]} /> : null}
      </div>
    </div>
  )
}

// ===================================================================
// MAIN SCREEN
// ===================================================================

export default function DeepInteraction() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const presetGroup = searchParams.get('targeted')
  const { scenario, countries, selectedPersonas } = useRun()
  const [tab, setTab] = useState(presetGroup ? 'targeted' : 'chat')
  const [audienceFilter, setAudienceFilter] = useState('all')
  const [ageFilter, setAgeFilter] = useState('all')
  const [regionFilter, setRegionFilter] = useState('all')
  const scenarioObj = getScenario(scenario)
  const isStakeholder = isStakeholderScenario(scenarioObj)

  useEffect(() => {
    if (presetGroup) setTab('targeted')
  }, [presetGroup])

  const allPersonas = useMemo(() => {
    return countries.flatMap((c) => {
      const country = COUNTRIES[c]
      if (!country) return []
      const sel = selectedPersonas?.[c] ?? country.personas.map((p) => p.id)
      return country.personas
        .filter((p) => sel.includes(p.id))
        .map((p) => ({ ...p, country: c }))
    })
  }, [countries, selectedPersonas])

  const filteredPersonas = useMemo(() => {
    let out = allPersonas
    if (audienceFilter !== 'all') out = out.filter((p) => p.stakeholderRole === audienceFilter)
    if (regionFilter !== 'all') out = out.filter((p) => p.country === regionFilter)
    if (ageFilter !== 'all') {
      const f = AGE_FILTERS.find((a) => a.id === ageFilter)
      if (f?.test) out = out.filter(f.test)
    }
    return out
  }, [allPersonas, audienceFilter, ageFilter, regionFilter])

  const ALL_TABS = isStakeholder
    ? [...TABS, { id: 'targeted', label: 'Targeted Groups', icon: '🎯', desc: 'Sub-simulations on specific cohorts (moms, policy hawks, ESG investors)' }]
    : TABS

  const filtersActive = audienceFilter !== 'all' || ageFilter !== 'all' || regionFilter !== 'all'

  return (
    <div className="min-h-screen flex flex-col">
      <Header status="Deep Interaction Active" statusKind="success" />

      <main className="flex-1 px-6 py-6">
        <div className="max-w-7xl mx-auto">
          {/* Header strip */}
          <div className="flex items-end justify-between mb-4">
            <div>
              <div className="flex items-center gap-3">
                <span className="section-num">06</span>
                <h2 className="font-display text-2xl font-semibold text-ink">Deep Interaction</h2>
                <StatusPill status="success" label="LIVE" />
              </div>
              <div className="flex items-center gap-2 mt-1 text-sm">
                <span className="text-2xl">{scenarioObj?.icon}</span>
                <span className="text-muted">{scenarioObj?.name}</span>
                <span className="mono text-xs text-subtle">·</span>
                <span className="mono text-xs text-muted">
                  {filteredPersonas.length}{filtersActive && filteredPersonas.length !== allPersonas.length ? ` of ${allPersonas.length}` : ''} personas
                </span>
              </div>
            </div>
            <button onClick={() => navigate('/insights')} className="btn">← Back to Insights</button>
          </div>

          {/* Persistent filter bar (stakeholder scenarios only) */}
          {isStakeholder && tab !== 'targeted' && (
            <div className="card mb-4" style={{ padding: 12 }}>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="mono text-[10px] text-muted tracking-wider flex-shrink-0">FILTER</span>

                <div className="flex items-center gap-1 flex-wrap">
                  <span className="mono text-[10px] text-subtle mr-0.5">audience:</span>
                  <button onClick={() => setAudienceFilter('all')} className={`tag ${audienceFilter === 'all' ? 'border-ink bg-ink text-white' : ''}`}>All</button>
                  {(scenarioObj?.stakeholders || []).map((a) => {
                    const meta = STAKEHOLDER_ROLES.find((r) => r.id === a)
                    return (
                      <button key={a} onClick={() => setAudienceFilter(a)} className={`tag ${audienceFilter === a ? 'border-ink bg-ink text-white' : ''}`}>
                        {meta?.icon} {meta?.label}
                      </button>
                    )
                  })}
                </div>

                <span className="text-subtle mx-1">·</span>

                <div className="flex items-center gap-1 flex-wrap">
                  <span className="mono text-[10px] text-subtle mr-0.5">age:</span>
                  {AGE_FILTERS.map((f) => (
                    <button key={f.id} onClick={() => setAgeFilter(f.id)} className={`tag ${ageFilter === f.id ? 'border-ink bg-ink text-white' : ''}`}>
                      {f.label}
                    </button>
                  ))}
                </div>

                <span className="text-subtle mx-1">·</span>

                <div className="flex items-center gap-1 flex-wrap">
                  <span className="mono text-[10px] text-subtle mr-0.5">region:</span>
                  <button onClick={() => setRegionFilter('all')} className={`tag ${regionFilter === 'all' ? 'border-ink bg-ink text-white' : ''}`}>All</button>
                  {(scenarioObj?.regions || []).map((r) => {
                    const region = COUNTRIES[r]
                    return (
                      <button key={r} onClick={() => setRegionFilter(r)} className={`tag ${regionFilter === r ? 'border-ink bg-ink text-white' : ''}`}>
                        {region?.flag} {region?.name}
                      </button>
                    )
                  })}
                </div>

                {filtersActive && (
                  <button
                    onClick={() => { setAudienceFilter('all'); setAgeFilter('all'); setRegionFilter('all') }}
                    className="ml-auto text-[11px] mono text-muted hover:text-ink underline"
                  >
                    clear filters
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className={`grid gap-2 mb-6 ${ALL_TABS.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
            {ALL_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`card text-left transition-all ${tab === t.id ? 'border-ink' : 'border-border hover:border-muted'}`}
                style={{ padding: 14 }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">{t.icon}</span>
                  <div>
                    <div className="font-semibold text-sm text-ink">{t.label}</div>
                    <div className="text-[11px] text-muted leading-snug">{t.desc}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Tab body */}
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {tab === 'chat' && <ChatWithPersona scenario={scenario} allPersonas={filteredPersonas} />}
              {tab === 'survey' && <SendSurvey scenario={scenario} allPersonas={filteredPersonas} isStakeholder={isStakeholder} />}
              {tab === 'report' && <ReportAgent scenario={scenario} />}
              {tab === 'targeted' && <TargetedGroups scenario={scenario} presetGroupId={presetGroup} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}
