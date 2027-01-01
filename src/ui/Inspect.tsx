import { useEffect, useRef, useState } from 'react'
import type { Faction, UnitDef } from '../engine/types'
import { gestureFor } from '../render3d/actions'
import type { ActionName } from '../render3d/bones'
import { bestGrade, loadSculpture } from '../render3d/sculpts'
import { LIVERIES } from '../render3d/liveries'
import type { Showcase } from '../render3d/showcase'
import { useStore } from './hooks'
import { Icon } from './icons'
import { Choice } from './parts'

/** Escaparate de una miniatura a pantalla completa. */
export function Inspect({ f, d, side = 0, onClose }: { f: Faction; d: UnitDef; side?: 0 | 1; onClose: () => void }) {
  const st = useStore(), box = useRef<HTMLDivElement>(null), dlg = useRef<HTMLDialogElement>(null), show = useRef<Showcase | null>(null), pts = useRef(new Map<number, { x: number; y: number }>())
  const [bando, setBando] = useState<0 | 1>(side), [alt, setAlt] = useState(''), [mesh, setMesh] = useState({ triangles: 0, bytes: 0 }), [lod, setLod] = useState<-1 | 0 | 1 | 2 | 3>(0), [wire, setWire] = useState(false), [walk, setWalk] = useState(false), [state, setState] = useState<'carga' | 'listo' | 'fallo'>('carga'), livery = st.settings.liveries[f.id] ?? 'base'
  useEffect(() => { dlg.current?.showModal(); let live = true; import('../render3d/showcase').then(m => { if (live) { show.current = new m.Showcase(box.current!, st.settings.motion); setState('listo') } }).catch(() => live && setState('fallo')); return () => { live = false; show.current?.dispose(); show.current = null } }, [])
  useEffect(() => {
    if (state !== 'listo') return
    let live = true
    // La escultura de más detalle se descarga al abrir la ficha.
    void loadSculpture(d.id, lod < 0 ? bestGrade(d.id, true) : lod === 0 ? 'hd' : 'mesa').then(() => { if (live && show.current) setMesh(show.current.show(f, d, bando, !!alt, livery, Math.max(0, lod) as 0 | 1 | 2 | 3, lod < 0)) })
    return () => { live = false }
  }, [state, bando, alt, livery, d, lod])
  useEffect(() => { const el = box.current!, w = (e: WheelEvent) => { e.preventDefault(); show.current?.zoom(Math.exp(-e.deltaY * 0.0015)) }; el.addEventListener('wheel', w, { passive: false }); return () => el.removeEventListener('wheel', w) }, [])
  // Los gestos que esta unidad usa de verdad con sus armas.
  const all = [...new Set([...d.weapons, ...d.options.flatMap(o => o.weapons)])], moves: [ActionName, string][] = [...(all.some(w => f.weapons.find(x => x.id === w)?.kind === 'fuego') ? [[gestureFor(f, d, 'fuego', !!alt), 'Disparar'] as [ActionName, string]] : []), ...(all.some(w => f.weapons.find(x => x.id === w)?.kind === 'choque') ? [[gestureFor(f, d, 'choque', !!alt), 'Golpear'] as [ActionName, string]] : []), ['impacto', 'Recibir impacto'], ['caida', 'Caer']]
  const move = (e: React.PointerEvent) => {
    const p = pts.current.get(e.pointerId); if (!p) return
    const others = [...pts.current].filter(([k]) => k !== e.pointerId).map(x => x[1])
    if (others.length) { const o = others[0], a = Math.hypot(p.x - o.x, p.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (a > 0) show.current?.zoom(b / a) } else show.current?.turn(e.clientX - p.x, e.clientY - p.y)
    p.x = e.clientX; p.y = e.clientY
  }
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId) }
  return (
    <dialog ref={dlg} className="inspect" aria-label={`Miniatura de ${d.name}`} onClose={onClose}>
      <header><div><h2>{d.name}</h2><p>{d.blurb}</p></div><button className="icon-btn" aria-label="Cerrar" onClick={() => dlg.current?.close()}><Icon n="cerrar" /></button></header>
      <div className="stage" ref={box} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{state !== 'listo' && <p>{state === 'fallo' ? 'Este dispositivo no puede mostrar la miniatura en 3D.' : 'Sacando la miniatura de la caja…'}</p>}</div>
      <footer>
        {LIVERIES[f.id] && <Choice label="Colores" value={livery} onChange={v => st.setSettings({ liveries: { ...st.settings.liveries, [f.id]: v } })} options={LIVERIES[f.id].map(l => ({ v: l.id, name: l.name }))} />}
        <Choice<string> label="Bando" value={String(bando)} onChange={v => setBando(Number(v) as 0 | 1)} options={[{ v: '0', name: 'Poniente' }, { v: '1', name: 'Levante' }]} />
        {d.options.length > 0 && <Choice label="Equipo" value={alt} onChange={setAlt} options={[{ v: '', name: 'De serie' }, { v: 'x', name: 'Equipo especial' }]} />}
        {st.settings.motion && <button className="btn" aria-pressed={walk} onClick={() => { show.current?.setWalk(!walk); setWalk(!walk) }}>{walk ? 'Parar' : 'Andar'}</button>}
        {st.settings.motion && <div className="seg" role="group" aria-label="Animaciones">{moves.map(([a, n]) => <button key={a} onClick={() => show.current?.act(a)}>{n}</button>)}</div>}
        <Choice<number> label="Nivel de detalle" value={lod} onChange={v => setLod(v as -1 | 0 | 1 | 2 | 3)} options={[...(bestGrade(d.id, true) === 'uhd' ? [{ v: -1, name: 'Sin límite' }] : []), { v: 0, name: 'Ultra' }, { v: 1, name: 'Cerca' }, { v: 2, name: 'Media' }, { v: 3, name: 'Lejos' }]} />
        <button className="btn" aria-pressed={wire} onClick={() => { show.current?.setWire(!wire); setWire(!wire) }}>{wire ? 'Ver superficie' : 'Ver malla'}</button>
        <p className="hint">Arrastra para girar y usa la rueda o dos dedos para acercarte.{mesh.triangles > 0 && <b> {mesh.triangles.toLocaleString('es-ES')} triángulos, {(mesh.bytes / 1e6).toFixed(1).replace('.', ',')} MB.</b>}</p>
      </footer>
    </dialog>
  )
}
export function InspectButton({ f, d, side }: { f: Faction; d: UnitDef; side?: 0 | 1 }) {
  const [on, set] = useState(false)
  return <><button className="btn inspect-btn" onClick={() => set(true)}><Icon n="lupa" />Ver miniatura</button>{on && <Inspect f={f} d={d} side={side} onClose={() => set(false)} />}</>
}
