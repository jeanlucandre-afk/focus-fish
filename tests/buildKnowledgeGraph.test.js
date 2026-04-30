import { describe, it, expect } from 'vitest'
import { buildKnowledgeGraph, SCENARIOS } from '../src/utils/data.js'

const TARGETS = [5, 10, 15, 20, 25, 30, 100, 300]
const SCENARIO_IDS = SCENARIOS.map((s) => s.id)

describe('buildKnowledgeGraph — parameterized across scenarios × TARGETs', () => {
  for (const scenarioId of SCENARIO_IDS) {
    const scenario = SCENARIOS.find((s) => s.id === scenarioId)
    const regions = scenario.regions

    for (const TARGET of TARGETS) {
      it(`scenario=${scenarioId} TARGET=${TARGET} produces a valid graph`, () => {
        const t0 = performance.now()
        const { nodes, edges } = buildKnowledgeGraph(scenarioId, regions, null, TARGET)
        const elapsed = performance.now() - t0

        // Performance: must complete in under 100ms even at TARGET=30.
        expect(elapsed, `buildKnowledgeGraph took ${elapsed.toFixed(1)}ms`).toBeLessThan(100)

        // Basic shape
        expect(Array.isArray(nodes)).toBe(true)
        expect(Array.isArray(edges)).toBe(true)
        expect(nodes.length).toBeGreaterThan(0)

        // Edge cap (Layer-1 safety): graph never returns more than EDGE_CAP edges.
        expect(edges.length).toBeLessThanOrEqual(1500)

        // No duplicate node IDs.
        const ids = new Set()
        for (const n of nodes) {
          expect(ids.has(n.id), `duplicate node id: ${n.id}`).toBe(false)
          ids.add(n.id)
        }

        // Every edge endpoint must reference a node that exists.
        // This catches the kind of ID-format mismatch that can crash the SVG renderer
        // when positions.get() returns undefined for procedural personas.
        for (const e of edges) {
          expect(ids.has(e.source), `edge source missing: ${e.source}`).toBe(true)
          expect(ids.has(e.target), `edge target missing: ${e.target}`).toBe(true)
          expect(e.source).not.toBe(e.target) // no self-loops
        }

        // No node should have NaN/Infinity in any numeric meta field.
        for (const n of nodes) {
          if (n.meta?.age !== undefined) {
            expect(Number.isFinite(n.meta.age), `non-finite age on node ${n.id}`).toBe(true)
          }
        }

        // Every node must have a non-empty id, type, and (for personas) country.
        for (const n of nodes) {
          expect(typeof n.id).toBe('string')
          expect(n.id.length).toBeGreaterThan(0)
          expect(typeof n.type).toBe('string')
          if (n.type === 'Persona') {
            expect(typeof n.country).toBe('string')
            expect(regions).toContain(n.country)
          }
        }
      })
    }
  }
})

describe('buildKnowledgeGraph — procedural-vs-featured invariants', () => {
  it('procedural persona ids start with proc- and have kind=procedural', () => {
    const { nodes } = buildKnowledgeGraph('coke-launch', ['china', 'usa', 'india'], null, 10)
    const procedural = nodes.filter((n) => n.type === 'Persona' && n.kind === 'procedural')
    expect(procedural.length).toBeGreaterThan(0)
    for (const n of procedural) {
      // node id format is 'p:proc-<country>-<idx>'
      expect(n.id).toMatch(/^p:proc-[a-z-]+-\d+$/)
    }
  })

  it('TARGET=5 produces no procedural personas for coke-launch (each region has 6 featured)', () => {
    const { nodes } = buildKnowledgeGraph('coke-launch', ['china', 'usa', 'india'], null, 5)
    const procedural = nodes.filter((n) => n.type === 'Persona' && n.kind === 'procedural')
    expect(procedural.length).toBe(0)
  })

  it('TARGET=10 produces ~12 procedural personas for coke-launch (4 per region × 3 regions)', () => {
    const { nodes } = buildKnowledgeGraph('coke-launch', ['china', 'usa', 'india'], null, 10)
    const procedural = nodes.filter((n) => n.type === 'Persona' && n.kind === 'procedural')
    expect(procedural.length).toBe(12)
  })
})
