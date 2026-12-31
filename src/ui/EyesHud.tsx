import { useEffect, useState } from 'react'
import type { Session } from '../app/session'
import { TERRAIN_TEXT } from '../data/glossary'
import type { SightLine } from '../engine/vision'
import type { BoardRenderer, EyesInfo } from '../render/types'
import { Icon } from './icons'

export const SIGHT_NAME = { libre: 'Despejada', cubierta: 'A cubierto', nada: 'Oculta' } as const
const obstacles = (l: SightLine) => l.through.map(k => TERRAIN_TEXT[k].name.toLowerCase()).join(' y ')
/** Visor de la unidad: retícula, distancia, rumbo y estado del objetivo centrado. */
export function EyesHud({ s, id, api, report, onExit, onTop }: { s: Session; id: string; api: React.RefObject<BoardRenderer | null>; report: SightLine[]; onExit: () => void; onTop: () => void }) {
  const [i, setI] = useState<EyesInfo | null>(null)
  useEffect(() => { const t = setInterval(() => setI(api.current?.eyesInfo() ?? null), 90); return () => clearInterval(t) }, [])
  const u = s.state.units.find(x => x.id === id), line = i?.unit ? report.find(r => r.id === i.unit) : undefined, seen = report.filter(r => r.sight !== 'nada').length, aimed = i?.unit ? s.state.units.find(x => x.id === i.unit) : undefined
  if (!u) return null
  return (
    <div className="eyes" data-sight={line?.sight ?? 'none'}>
      <svg className="reticle" viewBox="-100 -100 200 200" aria-hidden="true"><circle r="62" /><path d="M-92 0h44M48 0h44M0-92v44M0 48v44M-6 0h12M0-6v12" /><path className="ticks" d="M-30 8v-8M-20 5v-5M-10 5v-5M10 5v-5M20 5v-5M30 8v-8M0 20h6M0 30h9M0 40h6" /></svg>
      <div className="eyes-top"><b>{u.name}</b><span>{seen} de {report.length} enemigos a la vista</span></div>
      <div className="heading" aria-hidden="true">{[-2, -1, 0, 1, 2].map(k => { const h = (((Math.round((i?.heading ?? 0) / 15) + k) * 15) % 360 + 360) % 360; return <span key={k}>{h % 90 === 0 ? ['N', 'E', 'S', 'O'][h / 90] : h}</span> })}</div>
      <div className="aim" role="status">
        {i?.dist != null ? <b>{i.dist.toFixed(1)}″</b> : <b>—</b>}
        {aimed && line ? <><span>{aimed.name}</span><span className="tag">{SIGHT_NAME[line.sight]}</span>{line.through.length > 0 && <span>Se interpone: {obstacles(line)}</span>}{line.reason && s.state.phase === 'fuego' && <span>{line.reason}</span>}</> : aimed ? <span>{aimed.name}, aliada</span> : <span>{i?.terrain ? TERRAIN_TEXT[i.terrain].name : i?.dist != null ? 'Suelo' : 'Horizonte'}</span>}
      </div>
      <div className="eyes-exit"><button className="btn primary" onClick={onExit}><Icon n="atras" />Vista táctica</button><button className="btn" onClick={onTop}><Icon n="camara" />Cenital</button></div>
    </div>
  )
}
/** Lista de lo que ve la unidad seleccionada. */
export function SightList({ s, report, onPick }: { s: Session; report: SightLine[]; onPick: (id: string) => void }) {
  if (!report.length) return null
  const wells = ({ libre: 0, cubierta: 1, nada: 2 }) as const
  return <div className="sights"><h3>Línea de visión</h3><ul>{report.slice().sort((a, b) => wells[a.sight] - wells[b.sight] || a.gap - b.gap).map(l => <li key={l.id} data-sight={l.sight}><button onClick={() => onPick(l.id)}><b>{s.state.units.find(x => x.id === l.id)?.name}</b><span>{Math.max(0, l.gap).toFixed(0)}″</span><small>{SIGHT_NAME[l.sight]}{l.through.length > 0 && `: ${obstacles(l)}`}{!l.inRange && ', fuera de alcance'}</small></button></li>)}</ul></div>
}
