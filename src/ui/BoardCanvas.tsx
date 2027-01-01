import { useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '../app/session'
import { graphicsTier, lowerTier } from '../app/storage'
import { chargeChance, chargeNeed } from '../engine/game'
import { defOf, moveOf, onTable, runOf, weaponOf } from '../engine/query'
import type { SightLine, VisionField } from '../engine/vision'
import type { Vec } from '../engine/types'
import { CanvasBoard } from '../render/canvas2d'
import type { BoardRenderer, BoardScene, Inset } from '../render/types'
import { useStore } from './hooks'

type Mode = 'none' | 'tap' | 'pan' | 'pinch' | 'drag' | 'measure' | 'rotate'
const TAP = (e: React.PointerEvent) => (e.pointerType === 'mouse' ? 5 : 10)

export function BoardCanvas({ session: s, inset, api, vision, sights, eyes, marks, onCamera }: { session: Session; inset: Inset; api: React.RefObject<BoardRenderer | null>; vision: VisionField | null; sights: SightLine[]; eyes: string | null; marks?: BoardScene['marks']; onCamera?: () => void }) {
  const box = useRef<HTMLDivElement>(null), st = useStore(), tier = graphicsTier(st.settings.graphics)
  const [hoverId, setHover] = useState<string | null>(null)
  const [ready, setReady] = useState(0), [failed, setFailed] = useState(false), [load, setLoad] = useState(0)
  const livery = s.state.players.map(p => st.settings.liveries[p.factionId] ?? 'base') as [string, string]
  const pts = useRef(new Map<number, { x: number; y: number; sx: number; sy: number }>()), mode = useRef<Mode>('none')
  const cam = useRef(onCamera); cam.current = onCamera
  const kind = failed ? 'carta' : tier

  // El módulo 3D se descarga solo si se va a usar. Si WebGL falla, se pasa a la carta 2D.
  useEffect(() => {
    setReady(0); setLoad(0)
    let live = true, off = () => {}, r: BoardRenderer | null = null
    const el = box.current!
    const mount = (x: BoardRenderer) => {
      r = api.current = x
      if (import.meta.env.DEV) (window as unknown as { __board: unknown }).__board = x
      off = s.onFx((e, a, b) => x.play(e, a, b)); setReady(n => n + 1)
    }
    const flat = (why: string) => { if (!live) return; setFailed(true); s.say(why) }
    if (kind === 'carta') mount(new CanvasBoard(el))
    else import('../render3d/board3d').then(async ({ Board3D }) => {
      if (!live) return
      const b = r = new Board3D(el, kind)
      await b.prepare(s.state, livery, p => { if (live) setLoad(p) })
      if (live) mount(b)
    }).catch(() => flat('Este dispositivo no puede mostrar el 3D. Se usa la carta.'))
    const wheel = (e: WheelEvent) => { e.preventDefault(); const b = el.getBoundingClientRect(); r?.zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - b.left, e.clientY - b.top); cam.current?.() }
    const lost = () => { if (!live) return; const next = lowerTier(kind); if (next === 'carta') return flat('Se ha perdido el contexto gráfico. Se usa la carta.'); s.say('La gráfica no ha aguantado esta calidad. Se baja un nivel.'); st.setSettings({ graphics: next }) }
    el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('gl-lost', lost)
    return () => { live = false; off(); el.removeEventListener('wheel', wheel); el.removeEventListener('gl-lost', lost); r?.destroy(); api.current = null }
  }, [s, kind])
  useEffect(() => {
    const fit = () => { const b = box.current!; api.current?.resize(b.clientWidth, b.clientHeight, devicePixelRatio, inset) }
    const ro = new ResizeObserver(fit); ro.observe(box.current!); fit()
    return () => ro.disconnect()
  }, [inset.top, inset.bottom, inset.left, inset.right, s, ready])

  const u = s.acting, sel = s.selected, phase = s.state.phase
  const targets = useMemo(() => {
    if (!u) return []
    if (phase === 'maniobra') return s.ghost?.ok ? s.ghost.targets.map(id => ({ id, label: '' })) : []
    return s.targetsOf(u).map(t => ({ id: t.unit.id, label: t.kind === 'carga' ? `${Math.round(chargeChance(s.state, u, chargeNeed(s.state, u, t.unit)) * 100)} %` : '' }))
  }, [s.state, s.selectedId, s.ghost])
  useEffect(() => {
    const guns = sel && !sel.reserve && (phase === 'maniobra' || phase === 'fuego' || phase === 'despliegue')
      ? [...new Set(sel.figures.flatMap(f => f.weapons).map(w => weaponOf(s.state, sel.owner, w)).filter(w => w.kind === 'fuego').map(w => w.range))].sort((a, b) => a - b).slice(-2) : []
    api.current?.setScene({
      state: s.state, selectedId: s.selectedId, targetId: s.targetId, hoverId, ready: new Set(phase === 'despliegue' ? [] : s.pending.map(x => x.id)), targets,
      reach: u && phase === 'maniobra' && !u.reserve ? { field: s.fieldFor(u), walk: moveOf(s.state, u), run: runOf(s.state, u) } : null,
      ranges: guns, ghost: s.ghost, measure: s.measure, motion: st.settings.motion, livery, vision, sights, marks,
    })
  }, [s.version, hoverId, st.settings.motion, ready, vision, sights, livery.join(), marks])
  useEffect(() => { api.current?.setEyes(eyes) }, [eyes, ready])

  const at = (e: React.PointerEvent) => { const b = box.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
  const board = (p: { x: number; y: number }): Vec => api.current!.toBoard(p.x, p.y)
  const slop = (e: React.PointerEvent) => (e.pointerType === 'mouse' ? 3 : 14) / api.current!.scale()
  const hit = (e: React.PointerEvent, p: { x: number; y: number }) => api.current!.pick(p.x, p.y, slop(e)) ?? s.unitAt(board(p), slop(e))?.id ?? null

  const down = (e: React.PointerEvent) => {
    if (!api.current) return
    try { box.current!.setPointerCapture(e.pointerId) } catch { /* puntero ya liberado */ }
    const p = at(e)
    pts.current.set(e.pointerId, { ...p, sx: p.x, sy: p.y })
    if (pts.current.size === 2) { mode.current = 'pinch'; if (s.ghost && !s.ghost.pinned) s.clearHover(); return }
    if (e.button === 2 || e.button === 1) { mode.current = 'rotate'; return }
    const b = board(p), act = s.acting
    if (eyes) { mode.current = 'tap'; return }
    if (s.measuring) { mode.current = 'measure'; s.setMeasure({ a: b, b }); return }
    // Arrastrar la unidad activa (o su silueta) la mueve; arrastrar el fondo desplaza la vista.
    const onGhost = act && s.ghost?.ok && s.ghost.spots.some(q => Math.hypot(q.x - b.x, q.y - b.y) <= defOf(s.state, act).radius + slop(e))
    const onUnit = act && onTable(act) && hit(e, p) === act.id
    mode.current = act && (phase === 'maniobra' || phase === 'despliegue') && (onUnit || onGhost) ? 'drag' : 'tap'
  }
  const move = (e: React.PointerEvent) => {
    const r = api.current
    if (!r) return
    const p = at(e), q = pts.current.get(e.pointerId)
    if (!q) {
      if (e.pointerType !== 'mouse') return
      const h = r.pick(p.x, p.y) ?? s.unitAt(board(p))?.id ?? null
      if (h !== hoverId) setHover(h)
      if (s.measuring || eyes) return
      if (h && h !== s.selectedId) s.clearHover(); else s.preview(board(p), false)
      return
    }
    const dx = p.x - q.x, dy = p.y - q.y
    if (mode.current === 'pinch' && pts.current.size === 2) {
      const pair = () => { const [a, b] = [...pts.current.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), an: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
      const a = pair(); q.x = p.x; q.y = p.y; const b = pair()
      let turn = b.an - a.an
      if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI
      if (a.d > 0) r.zoom(b.d / a.d, b.x, b.y)
      r.pan(b.x - a.x, b.y - a.y); r.rotate(turn, 0); cam.current?.()
      return
    }
    const far = Math.hypot(p.x - q.sx, p.y - q.sy) > TAP(e)
    if (mode.current === 'tap' && far) { mode.current = 'pan'; cam.current?.() }
    if (mode.current === 'pan') r.pan(dx, dy)
    if (mode.current === 'rotate') { r.rotate(dx * 0.006, dy * 0.005); if (far) cam.current?.() }
    if (mode.current === 'drag' && far) { if (s.ghost) s.ghost = { ...s.ghost, pinned: false }; s.preview(board(p), false) }
    if (mode.current === 'measure' && s.measure) s.setMeasure({ a: s.measure.a, b: board(p) })
    q.x = p.x; q.y = p.y
  }
  const up = (e: React.PointerEvent) => {
    const q = pts.current.get(e.pointerId), m = mode.current
    pts.current.delete(e.pointerId)
    if (!q || !api.current) return
    if (pts.current.size) { mode.current = 'pan'; return }
    mode.current = 'none'
    if (e.type === 'pointercancel') return
    const p = at(e), far = Math.hypot(p.x - q.sx, p.y - q.sy) > TAP(e)
    if (m === 'drag' && far) { s.ghost = null; s.preview(board(p), true) }
    else if (m === 'tap' || m === 'drag') s.tap(board(p), slop(e), hit(e, p))
  }
  return (
    <div className="board" ref={box} role="application" data-measuring={s.measuring} data-look={kind}
      aria-label="Tablero. Usa Tab para pasar de unidad e Intro para confirmar."
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()}
      onPointerLeave={() => { if (hoverId) setHover(null); if (!pts.current.size) s.clearHover() }}>
      {!ready && <div className="loading" role="progressbar" aria-label="Preparando el tablero" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(load * 100)}><p>{load < 0.3 ? 'Drenando el lecho' : load < 0.86 ? 'Formando las unidades' : 'Encendiendo las balizas'}</p><div><i style={{ transform: `scaleX(${Math.max(0.04, load)})` }} /></div></div>}
    </div>
  )
}

