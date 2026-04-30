import { createContext, useContext, useEffect, useState } from 'react'
import { COUNTRY_ORDER, COUNTRIES, SCENARIOS, isStakeholderScenario } from '../utils/data'

const RunContext = createContext(null)

const STORAGE_KEY = 'focusfish.run'

function readInitial() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return null
}

function defaultSelectedPersonas(countries) {
  // By default every persona for every selected country is included.
  const out = {}
  for (const c of countries) {
    out[c] = (COUNTRIES[c]?.personas || []).map((p) => p.id)
  }
  return out
}

export function RunProvider({ children }) {
  const params = new URLSearchParams(window.location.search)
  const initial = readInitial()
  const [scenario, setScenario] = useState(initial?.scenario || params.get('scenario') || 'coke-launch')
  const [countries, setCountries] = useState(() => {
    const fromUrl = params.get('countries')?.split(',').filter(Boolean)
    if (fromUrl && fromUrl.length) return fromUrl
    return initial?.countries || COUNTRY_ORDER
  })
  const [stimulus, setStimulus] = useState(initial?.stimulus || '')
  const [goal, setGoal] = useState(initial?.goal || 'Brand Reputation')
  const [selectedPersonas, setSelectedPersonas] = useState(() => initial?.selectedPersonas || defaultSelectedPersonas(initial?.countries || COUNTRY_ORDER))
  const [activeFilter, setActiveFilter] = useState(initial?.activeFilter || 'all')
  const [selectedCells, setSelectedCells] = useState(() => initial?.selectedCells || {})

  useEffect(() => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ scenario, countries, stimulus, goal, selectedPersonas, activeFilter, selectedCells })
    )
  }, [scenario, countries, stimulus, goal, selectedPersonas, activeFilter, selectedCells])

  // When the scenario changes, swap countries to the scenario's region pool and reset selections.
  useEffect(() => {
    const s = SCENARIOS.find((x) => x.id === scenario)
    if (!s) return
    const regions = s.regions || COUNTRY_ORDER
    const isStake = isStakeholderScenario(s)
    setCountries(regions)
    if (isStake) {
      // Build default selectedCells from scenario.defaultCells
      const cells = {}
      const defaults = s.defaultCells || []
      defaults.forEach(({ region, stakeholder }) => {
        cells[region] = cells[region] || []
        if (!cells[region].includes(stakeholder)) cells[region].push(stakeholder)
      })
      setSelectedCells(cells)
      // Sync selectedPersonas to match cells
      const sp = {}
      regions.forEach((r) => {
        const region = COUNTRIES[r]
        const activeRoles = cells[r] || []
        sp[r] = (region?.personas || []).filter((p) => activeRoles.includes(p.stakeholderRole)).map((p) => p.id)
      })
      setSelectedPersonas(sp)
    } else {
      setSelectedCells({})
      setSelectedPersonas(defaultSelectedPersonas(regions))
    }
  }, [scenario]) // eslint-disable-line react-hooks/exhaustive-deps

  // When countries list changes, ensure selectedPersonas is defined for every selected country.
  useEffect(() => {
    setSelectedPersonas((prev) => {
      const next = { ...prev }
      let changed = false
      for (const c of countries) {
        if (!next[c]) {
          next[c] = (COUNTRIES[c]?.personas || []).map((p) => p.id)
          changed = true
        }
      }
      // remove keys for countries no longer selected
      for (const c of Object.keys(next)) {
        if (!countries.includes(c)) {
          delete next[c]
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [countries])

  function togglePersona(country, personaId) {
    setSelectedPersonas((prev) => {
      const list = new Set(prev[country] || [])
      if (list.has(personaId)) list.delete(personaId)
      else list.add(personaId)
      return { ...prev, [country]: Array.from(list) }
    })
  }

  function isPersonaSelected(country, personaId) {
    return (selectedPersonas[country] || []).includes(personaId)
  }

  function selectedCount() {
    return Object.values(selectedPersonas).reduce((acc, arr) => acc + arr.length, 0)
  }

  function totalCount() {
    return countries.reduce((acc, c) => acc + (COUNTRIES[c]?.personas?.length || 0), 0)
  }

  function toggleCell(regionCode, stakeholderId) {
    setSelectedCells((prev) => {
      const list = new Set(prev[regionCode] || [])
      if (list.has(stakeholderId)) list.delete(stakeholderId)
      else list.add(stakeholderId)
      const next = { ...prev, [regionCode]: Array.from(list) }
      // Sync selectedPersonas
      setSelectedPersonas((sp) => {
        const region = COUNTRIES[regionCode]
        const activeRoles = next[regionCode] || []
        const matching = (region?.personas || []).filter((p) => activeRoles.includes(p.stakeholderRole)).map((p) => p.id)
        return { ...sp, [regionCode]: matching }
      })
      return next
    })
  }

  function isCellSelected(regionCode, stakeholderId) {
    return (selectedCells[regionCode] || []).includes(stakeholderId)
  }

  function bulkSelectCells(predicate) {
    // predicate({region, stakeholder}) -> bool
    const next = {}
    const allRegions = SCENARIOS.find((x) => x.id === scenario)?.regions || []
    const allStakeholders = SCENARIOS.find((x) => x.id === scenario)?.stakeholders || []
    for (const r of allRegions) {
      next[r] = []
      for (const s of allStakeholders) {
        if (predicate({ region: r, stakeholder: s })) next[r].push(s)
      }
    }
    setSelectedCells(next)
    // Sync personas
    const sp = {}
    allRegions.forEach((r) => {
      const region = COUNTRIES[r]
      const activeRoles = next[r] || []
      sp[r] = (region?.personas || []).filter((p) => activeRoles.includes(p.stakeholderRole)).map((p) => p.id)
    })
    setSelectedPersonas(sp)
  }

  function applyFilter(filterId) {
    setActiveFilter(filterId)
    if (filterId === 'all') {
      setSelectedPersonas(defaultSelectedPersonas(countries))
      return
    }
    const next = {}
    for (const c of countries) {
      const ps = COUNTRIES[c]?.personas || []
      next[c] = ps.filter((p) => personaMatchesFilter(p, filterId)).map((p) => p.id)
    }
    setSelectedPersonas(next)
  }

  return (
    <RunContext.Provider
      value={{
        scenario, setScenario,
        countries, setCountries,
        stimulus, setStimulus,
        goal, setGoal,
        selectedPersonas, setSelectedPersonas,
        togglePersona, isPersonaSelected, selectedCount, totalCount,
        activeFilter, setActiveFilter, applyFilter,
        selectedCells, setSelectedCells, toggleCell, isCellSelected, bulkSelectCells,
      }}
    >
      {children}
    </RunContext.Provider>
  )
}

export function personaMatchesFilter(persona, filterId) {
  switch (filterId) {
    case 'all':
      return true
    case 'genz':
      return persona.age <= 25
    case 'millennial':
      return persona.age >= 26 && persona.age <= 40
    case 'older':
      return persona.age > 40
    case 'trend':
      return persona.values.some((v) => /trend/i.test(v))
    case 'frugal':
      return persona.values.some((v) => /frugal/i.test(v))
    case 'family':
      return persona.values.some((v) => /family/i.test(v))
    case 'brand':
      return persona.values.some((v) => /brand/i.test(v))
    default:
      return true
  }
}

export function useRun() {
  const ctx = useContext(RunContext)
  if (!ctx) throw new Error('useRun must be used within RunProvider')
  return ctx
}
