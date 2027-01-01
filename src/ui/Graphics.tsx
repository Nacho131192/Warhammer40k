import { useEffect, useState } from 'react'
import { type Graphics, graphicsTier } from '../app/storage'
import type { BoardRenderer, BoardStats } from '../render/types'
import { type Quality, TIERS } from '../render3d/tiers'
import { useStore } from './hooks'
import { Choice } from './parts'

export const QUALITY: { v: Graphics; name: string }[] = [{ v: 'auto', name: 'Automático' }, { v: 'bajo', name: 'Bajo' }, { v: 'medio', name: 'Medio' }, { v: 'alto', name: 'Alto' }, { v: 'ultra', name: 'Ultra' }, { v: 'maximo', name: 'Máximo' }, { v: 'ilimitado', name: 'Sin límite' }, { v: 'carta', name: 'Carta 2D' }]
const LEVELS = ['Ultra', 'Cerca', 'Media', 'Lejos']
/** 1 234 567 → «1,23 M». */
export const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2).replace('.', ',')} M` : n >= 1000 ? `${Math.round(n / 1000)} k` : `${Math.round(n)}`)
function Gauge({ name, value, max, text }: { name: string; value: number; max: number; text: string }) {
  const k = max > 0 ? Math.min(1, value / max) : 0
  return <div className="gauge" data-level={k > 0.95 ? 'alto' : k > 0.75 ? 'medio' : 'bien'}><span>{name}</span><b>{text}</b><div className="meter" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(value)}><i style={{ width: `${k * 100}%` }} /></div></div>
}
/** Diagnóstico en directo: presupuesto de triángulos, memoria, nivel de detalle y fluidez. */
export function GraphicsPanel({ api }: { api: React.RefObject<BoardRenderer | null> }) {
  const st = useStore(), [s, set] = useState<BoardStats | null>(null)
  useEffect(() => { const f = () => set(api.current?.stats() ?? null); f(); const t = setInterval(f, 500); return () => clearInterval(t) }, [])
  const total = s ? s.lods.reduce((a, b) => a + b, 0) : 0, name = (q: string) => QUALITY.find(x => x.v === q)?.name ?? q
  return (
    <div className="gfx">
      <Choice label="Calidad gráfica" value={st.settings.graphics} onChange={graphics => st.setSettings({ graphics })} options={QUALITY} />
      {!s ? <p className="hint">{st.settings.graphics === 'carta' ? 'La carta 2D no usa la tarjeta gráfica. Elige otra calidad para ver el tablero en 3D.' : 'Preparando el tablero…'}</p> : <>
        <p className="gfx-head"><b>{s.fps}</b><span>{s.idle ? 'fotogramas por segundo. En reposo se dibuja menos para ahorrar' : 'fotogramas por segundo'}</span><span>Perfil {name(s.quality)}</span></p>
        <Gauge name="Triángulos de miniaturas" value={s.units} max={s.budget} text={`${short(s.units)} de ${short(s.budget)}`} />
        <Gauge name="Memoria gráfica estimada" value={s.meshMB + s.textureMB} max={s.capMB} text={`${s.meshMB + s.textureMB} MB de ${s.capMB}`} />
        <div className="lod-bar"><span>Figuras por nivel de detalle</span><div aria-hidden="true">{s.lods.map((n, i) => n > 0 && <i key={i} data-lod={i} style={{ flexGrow: n }} />)}</div>
          <dl>{s.lods.map((n, i) => <div key={i} data-lod={i}><dt>{i === 0 && s.quality === 'ilimitado' ? 'Máxima' : LEVELS[i]}</dt><dd>{n}</dd></div>)}</dl></div>
        {s.streaming > 0 && <p className="hint" role="status">Descargando mallas ultra: {s.streaming}</p>}
        {s.trimmed > 0 && <p className="hint">{s.trimmed === 1 ? '1 unidad lejana pierde' : `${s.trimmed} unidades lejanas pierden`} detalle para respetar el presupuesto.</p>}
        <dl className="gfx-list">
          <div><dt>Triángulos por fotograma, con sombras</dt><dd>{short(s.triangles)}</dd></div>
          <div><dt>Llamadas de dibujo</dt><dd>{s.calls}</dd></div>
          <div><dt>Mallas ultra cargadas</dt><dd>{s.ultra}</dd></div>
          <div><dt>Mallas y texturas</dt><dd>{s.meshMB} y {s.textureMB} MB</dd></div>
          <div><dt>Resolución interna</dt><dd>{s.width} × {s.height}{s.scale < 1 && ` (${Math.round(s.scale * 100)} %)`}</dd></div>
          {s.gpuMs !== null && <div><dt>Tarjeta gráfica por fotograma</dt><dd>{s.gpuMs.toFixed(1).replace('.', ',')} ms</dd></div>}
          <div><dt>Procesador por fotograma</dt><dd>{s.cpuMs.toFixed(1).replace('.', ',')} ms</dd></div>
        </dl>
        {total === 0 && <p className="hint">Aún no hay miniaturas sobre la mesa.</p>}
      </>}
    </div>
  )
}
/** Tabla de topes por perfil, para elegir con criterio antes de jugar. */
export function TierTable({ current }: { current: Graphics }) {
  const now = graphicsTier(current), tiers = Object.entries(TIERS) as [Quality, (typeof TIERS)[Quality]][]
  return (
    <div className="tier-wrap"><table className="tier-table">
      <thead><tr><th scope="col">Perfil</th><th scope="col">Triángulos</th><th scope="col">Mallas</th><th scope="col">Detalle máximo</th><th scope="col">Sombras</th></tr></thead>
      <tbody>{tiers.map(([q, t]) => <tr key={q} aria-current={q === now || undefined}><th scope="row">{QUALITY.find(x => x.v === q)!.name}</th><td>{short(t.tris)}</td><td>{t.meshMB} MB</td><td>{t.raw ? 'Sin límite' : LEVELS[t.lod]}</td><td>{t.shadow ? `${t.shadow} px` : 'De contacto'}</td></tr>)}</tbody>
    </table></div>
  )
}
