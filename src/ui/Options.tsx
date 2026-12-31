import { useRef, useState } from 'react'
import { BUILTIN } from '../data/factions'
import { parseFaction } from '../engine/custom'
import { play } from '../app/audio'
import { graphicsTier } from '../app/storage'
import { DeleteButton } from './Builder'
import { useStore } from './hooks'
import { Glyph } from './icons'
import { Choice, Page } from './parts'

function download(name: string, text: string) {
  const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a')
  a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000)
}
export function Options() {
  const st = useStore(), s = st.settings, file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ ok: boolean; lines: string[] } | null>(null)
  const load = async (f?: File) => {
    if (!f) return
    const r = parseFaction(await f.text(), BUILTIN.map(b => b.id))
    if (!r.faction) return setMsg({ ok: false, lines: r.errors })
    const ok = st.addFaction(r.faction)
    setMsg({ ok, lines: [ok ? `${r.faction.name} está lista para jugar.` : 'La facción funciona en esta sesión, pero el navegador no permite guardarla.'] })
  }
  const template = () => { const t = structuredClone(BUILTIN[0]); t.id = 'mi-faccion'; t.name = 'Mi facción'; t.glyph = 'rosa'; download('faccion-plantilla.json', JSON.stringify(t, null, 2)) }
  const Row = ({ name, hint, children }: { name: string; hint?: string; children: React.ReactNode }) => <div className="opt"><div><b>{name}</b>{hint && <p className="hint">{hint}</p>}</div>{children}</div>
  return (
    <Page title="Opciones">
      <section className="block">
        <h2>Partida</h2>
        {Row({ name: 'Ritmo de la IA', hint: 'Cuánto espera entre una acción y la siguiente.', children: <Choice label="Ritmo" value={s.speed} onChange={speed => st.setSettings({ speed })} options={[{ v: 'lenta', name: 'Pausado' }, { v: 'normal', name: 'Normal' }, { v: 'rapida', name: 'Rápido' }]} /> })}
        {Row({ name: 'Avisar al terminar fase', hint: 'Si quedan unidades sin actuar, pide confirmación.', children: <Toggle label="Avisar al terminar fase" on={s.confirmEnd} set={confirmEnd => st.setSettings({ confirmEnd })} /> })}
        <h2>Presentación</h2>
        {Row({ name: 'Gráficos', hint: `En automático, este equipo usa ${{ carta: 'la carta 2D', bajo: 'calidad baja', medio: 'calidad media', alto: 'calidad alta' }[graphicsTier('auto')]}. La carta es el tablero plano.`, children: <Choice label="Gráficos" value={s.graphics} onChange={graphics => st.setSettings({ graphics })} options={[{ v: 'auto', name: 'Automático' }, { v: 'bajo', name: 'Bajo' }, { v: 'medio', name: 'Medio' }, { v: 'alto', name: 'Alto' }, { v: 'carta', name: 'Carta 2D' }]} /> })}
        {Row({ name: 'Animaciones', children: <Toggle label="Animaciones" on={s.motion} set={motion => st.setSettings({ motion })} /> })}
        {Row({ name: 'Tamaño del texto', children: <Choice label="Tamaño del texto" value={s.textScale} onChange={textScale => st.setSettings({ textScale })} options={[{ v: 1, name: 'Normal' }, { v: 1.12, name: 'Grande' }, { v: 1.25, name: 'Muy grande' }]} /> })}
        {Row({ name: 'Sonido', children: <Toggle label="Sonido" on={s.sound} set={sound => { st.setSettings({ sound }); if (sound) play('order') }} /> })}
        {s.sound && Row({ name: 'Volumen', children: <input type="range" min={0} max={1} step={0.05} value={s.volume} aria-label="Volumen" onChange={e => st.setSettings({ volume: Number(e.target.value) })} onPointerUp={() => play('dice')} /> })}
      </section>
      <section className="block">
        <h2>Facciones propias</h2>
        <p>Una facción es un archivo JSON con sus unidades, armas, doctrinas y órdenes. Descarga la plantilla, cámbiala y vuelve a cargarla. Se queda en este navegador.</p>
        <div className="row-actions"><button className="btn" onClick={template}>Descargar plantilla</button><button className="btn primary" onClick={() => file.current?.click()}>Cargar facción</button><input ref={file} type="file" accept=".json,application/json" hidden onChange={e => { void load(e.target.files?.[0]); e.target.value = '' }} /></div>
        {msg && <ul className={msg.ok ? 'legal' : 'issues'} role="status">{msg.lines.map(l => <li key={l}>{l}</li>)}</ul>}
        <ul className="army-list">{st.custom.map(f => <li key={f.id}><Glyph g={f.glyph} s={32} /><span className="army-open"><b>{f.name}</b><span>{f.units.length} unidades</span></span><button className="btn" onClick={() => download(`${f.id}.json`, JSON.stringify(f, null, 2))}>Exportar</button><DeleteButton label={`Borrar ${f.name}`} onDelete={() => st.deleteFaction(f.id)} /></li>)}</ul>
      </section>
    </Page>
  )
}
const Toggle = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => <button className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)}><i /></button>
