const STEPS = [
  { num: '01', title: 'Define Scenario', desc: 'Stimulus brief & goal selection — defines what the focus groups will react to' },
  { num: '02', title: 'Select Markets', desc: 'Pick countries, platforms, and demographic targeting per market' },
  { num: '03', title: 'Build Focus Groups', desc: 'Generate culturally-specific personas, then refine to a subgroup if needed' },
  { num: '04', title: 'Run Simulation', desc: 'Inject stimulus, synthesize cross-platform conversations, build social graph' },
  { num: '05', title: 'Compare Insights', desc: 'Side-by-side reactions across markets, sentiment deltas, top quotes' },
  { num: '06', title: 'Deep Interaction', desc: 'Chat with any persona, send surveys, query the ReportAgent' },
]

export default function WorkflowSteps({ activeStep = 1 }) {
  return (
    <div>
      <div className="section-label mb-6 flex items-center gap-2">
        <span>◇</span>
        <span>Workflow Steps</span>
      </div>
      <ol className="space-y-6">
        {STEPS.map((s, i) => {
          const idx = i + 1
          const active = idx === activeStep
          const done = idx < activeStep
          return (
            <li key={s.num} className="flex gap-4">
              <span className={`mono text-xs flex-shrink-0 mt-0.5 ${done ? 'text-muted' : active ? 'text-ink' : 'text-subtle'}`}>
                {s.num}
              </span>
              <div className="flex-1 min-w-0">
                <div className={`font-semibold ${active ? 'text-ink' : done ? 'text-muted' : 'text-subtle'}`}>
                  {s.num.replace(/^0/, '')}. {s.title}
                </div>
                <div className={`text-xs leading-relaxed mt-1 ${active || done ? 'text-muted' : 'text-subtle'}`}>
                  {s.desc}
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
