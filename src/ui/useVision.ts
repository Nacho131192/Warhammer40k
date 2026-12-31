import { useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '../app/session'
import { onTable } from '../engine/query'
import type { Vec } from '../engine/types'
import { eyesOf, sightReport, visionSteps, type SightLine, type VisionField } from '../engine/vision'

/** Calcula el campo de visión en tandas de pocos milisegundos y guarda los últimos resultados. */
export function useVision(s: Session, unitId: string | null, on: boolean): { field: VisionField | null; report: SightLine[]; eyes: Vec[] } {
  const u = unitId ? s.state.units.find(x => x.id === unitId) ?? null : null, live = u && onTable(u) ? u : null
  const spots = live && s.selectedId === live.id && s.ghost?.ok && s.ghost.pinned ? s.ghost.spots : null
  const eyes = useMemo(() => (live ? eyesOf(live, spots ?? undefined) : []), [live, spots])
  const report = useMemo(() => (live && on ? sightReport(s.state, spots ? { ...live, figures: live.figures.map((f, i) => ({ ...f, pos: spots[i] })) } : live) : []), [s.state, live, spots, on])
  const [field, setField] = useState<VisionField | null>(null), cache = useRef(new Map<string, VisionField>())
  useEffect(() => {
    if (!on || !eyes.length) { setField(null); return }
    // El terreno no cambia durante la partida: el campo solo depende de dónde están los ojos.
    const cell = matchMedia('(pointer: coarse)').matches ? 1 : 0.6, key = `${s.state.map.id}${s.state.map.w}|${cell}|${eyes.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(';')}`, hit = cache.current.get(key)
    if (hit) { setField(hit); return }
    const steps = visionSteps(s.state, eyes, cell); let t: ReturnType<typeof setTimeout>
    const run = () => { const end = performance.now() + 6; for (;;) { const r = steps.next(); if (r.done) { cache.current.set(key, r.value); if (cache.current.size > 24) cache.current.delete(cache.current.keys().next().value!); setField(r.value); return } if (performance.now() > end) break } t = setTimeout(run) }
    run(); return () => clearTimeout(t)
  }, [eyes, on, s.state.map])
  return { field, report, eyes }
}
