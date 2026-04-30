import { describe, it, expect } from 'vitest'
import { buildKnowledgeGraph, SCENARIOS } from '../src/utils/data.js'
import { layoutGraph } from '../src/components/PersonaGraph.layout.js'

const TARGETS = [5, 10, 15, 20, 25, 30, 100, 300]

describe('layoutGraph — every node gets a finite (x, y) position', () => {
  for (const scenario of SCENARIOS) {
    for (const TARGET of TARGETS) {
      it(`scenario=${scenario.id} TARGET=${TARGET}`, () => {
        const { nodes, edges } = buildKnowledgeGraph(scenario.id, scenario.regions, null, TARGET)
        const layout = layoutGraph(nodes, edges, scenario.regions)

        expect(layout.positions).toBeInstanceOf(Map)
        expect(Number.isFinite(layout.W)).toBe(true)
        expect(Number.isFinite(layout.H)).toBe(true)

        // Every node that should be positioned (Persona, Region, Brand) has a finite position.
        for (const n of nodes) {
          if (n.type !== 'Persona' && n.type !== 'Region' && n.type !== 'Brand') continue
          const pos = layout.positions.get(n.id)
          expect(pos, `missing position for ${n.id} (${n.type}, ${n.kind})`).toBeDefined()
          expect(Number.isFinite(pos.x), `non-finite x for ${n.id}`).toBe(true)
          expect(Number.isFinite(pos.y), `non-finite y for ${n.id}`).toBe(true)
        }

        // Super-region labels also must have finite positions.
        for (const [s, p] of Object.entries(layout.superRegionLabels || {})) {
          expect(Number.isFinite(p.cx), `non-finite super label cx for ${s}`).toBe(true)
          expect(Number.isFinite(p.cy), `non-finite super label cy for ${s}`).toBe(true)
        }
      })
    }
  }
})
