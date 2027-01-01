import { useRef, useState } from 'react'
import { BUILTIN } from '../data/factions'
import { packToJson } from '../engine/pack'
import { SCENARIOS } from '../data/maps'
import { play } from '../app/audio'
import { graphicsTier } from '../app/storage'
import { DeleteButton } from './Builder'
import { QUALITY, TierTable } from './Graphics'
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
  const [over, setOver] = useState(false)
  const load = async (files?: FileList | null) => {
    const lines: string[] = []; let ok = true
    for (const f of [...(files ?? [])]) {
      const r = st.importPack(await f.text())
      if (!r.pack) { ok = false; lines.push(...r.errors.map(e => `${f.name}: ${e}`)) }
      else lines.push(r.saved ? `${r.pack.name} está listo.` : `${r.pack.name} funciona en esta sesión, pero no cabe en el almacenamiento del navegador.`)
    }
    if (lines.length) setMsg({ ok, lines })
  }
  const template = () => {
    const f = structuredClone(BUILTIN[0]); f.id = 'mi-faccion'; f.name = 'Mi facción'; f.glyph = 'rosa'
    download('paquete-plantilla.json', packToJson({ id: 'mi-paquete', name: 'Mi paquete', factions: [f], scenarios: [{ ...structuredClone(SCENARIOS[0]), id: 'mi-escenario', name: 'Mi escenario' }], notes: [{ title: 'Mi nota', body: 'Texto de consulta. Aparece en Reglas y facciones.', source: 'De dónde sale este dato' }] }))
  }
  const Row = ({ name, hint, children }: { name: string; hint?: string; children: React.ReactNode }) => <div className="opt"><div><b>{name}</b>{hint && <p className="hint">{hint}</p>}</div>{children}</div>
  return (
    <Page title="Opciones">
      <section className="block">
        <h2>Partida</h2>
        {Row({ name: 'Ritmo de la IA', hint: 'Cuánto espera entre una acción y la siguiente.', children: <Choice label="Ritmo" value={s.speed} onChange={speed => st.setSettings({ speed })} options={[{ v: 'lenta', name: 'Pausado' }, { v: 'normal', name: 'Normal' }, { v: 'rapida', name: 'Rápido' }]} /> })}
        {Row({ name: 'Avisar al terminar fase', hint: 'Si quedan unidades sin actuar, pide confirmación.', children: <Toggle label="Avisar al terminar fase" on={s.confirmEnd} set={confirmEnd => st.setSettings({ confirmEnd })} /> })}
        <h2>Presentación</h2>
        {Row({ name: 'Equivalencias con Warhammer 40.000', hint: 'Añade entre paréntesis a qué se parece cada cosa. Es una comparación orientativa: Bajamar no tiene relación con Games Workshop. En una partida empezada, los nombres de las unidades cambian en la siguiente.', children: <Toggle label="Equivalencias" on={s.equivalencias} set={equivalencias => st.setSettings({ equivalencias })} /> })}
        {Row({ name: 'Gráficos', hint: `En automático, este equipo usa ${{ carta: 'la carta 2D', bajo: 'calidad baja', medio: 'calidad media', alto: 'calidad alta', ultra: 'calidad ultra', maximo: 'calidad máxima', ilimitado: 'calidad sin límite' }[graphicsTier('auto')]}. Ultra y Máximo piden una tarjeta gráfica dedicada. Sin límite usa las mallas de referencia: descarga varios megas por unidad y es para equipos de gama alta. La carta es el tablero plano.`, children: <Choice label="Gráficos" value={s.graphics} onChange={graphics => st.setSettings({ graphics })} options={QUALITY} /> })}
        <TierTable current={s.graphics} />
        {Row({ name: 'Ficha de unidad plegada', hint: 'En la partida, muestra solo el estado y las órdenes para no tapar el tablero. También con la tecla C.', children: <Toggle label="Ficha de unidad plegada" on={s.compacto} set={compacto => st.setSettings({ compacto })} /> })}
        {Row({ name: 'Animaciones', children: <Toggle label="Animaciones" on={s.motion} set={motion => st.setSettings({ motion })} /> })}
        {typeof navigator.vibrate === 'function' && Row({ name: 'Vibración', hint: 'Un toque breve al confirmar y al combatir, en móviles que lo admiten.', children: <Toggle label="Vibración" on={s.vibracion} set={vibracion => st.setSettings({ vibracion })} /> })}
        {Row({ name: 'Tamaño del texto', children: <Choice label="Tamaño del texto" value={s.textScale} onChange={textScale => st.setSettings({ textScale })} options={[{ v: 1, name: 'Normal' }, { v: 1.12, name: 'Grande' }, { v: 1.25, name: 'Muy grande' }]} /> })}
        <h2>Sonido</h2>
        {Row({ name: 'Activado', children: <Toggle label="Sonido" on={s.sound} set={sound => st.setSettings({ sound })} /> })}
        {s.sound && Row({ name: 'Efectos', children: <Slider label="Volumen de efectos" v={s.volume} set={volume => st.setSettings({ volume })} done={() => play('dice')} /> })}
        {s.sound && Row({ name: 'Música', hint: 'Se genera al momento y se tensa en las fases de combate.', children: <Slider label="Volumen de la música" v={s.music} set={music => st.setSettings({ music })} /> })}
      </section>
      <section className="block">
        <h2>Paquetes de datos privados</h2>
        <p>Un paquete es un archivo JSON con facciones, escenarios y notas de consulta. Se guarda solo en este navegador: no se envía a ningún sitio ni forma parte de la web.</p>
        <div className="drop" data-over={over} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); void load(e.dataTransfer.files) }}>
          <p>Arrastra aquí tus archivos, o elígelos.</p>
          <div className="row-actions"><button className="btn primary" onClick={() => file.current?.click()}>Cargar paquete</button><button className="btn" onClick={template}>Descargar plantilla</button></div>
          <input ref={file} type="file" multiple accept=".json,application/json" hidden onChange={e => { void load(e.target.files).then(() => { if (file.current) file.current.value = '' }) }} />
        </div>
        {msg && <ul className={msg.ok ? 'legal' : 'issues'} role="status">{msg.lines.map(l => <li key={l}>{l}</li>)}</ul>}
        <ul className="army-list">{st.packs.map(p => <li key={p.id}><Glyph g={p.factions[0]?.glyph ?? 'rosa'} s={32} /><span className="army-open"><b>{p.name}</b><span>{[[p.factions.length, 'facción', 'facciones'], [p.scenarios.length, 'escenario', 'escenarios'], [p.notes.length, 'nota', 'notas']].filter(x => x[0]).map(([n, a, b]) => `${n} ${n === 1 ? a : b}`).join(', ')}</span></span><button className="btn" onClick={() => download(`${p.id}.json`, st.exportPack(p.id))}>Exportar</button><DeleteButton label={`Borrar ${p.name}`} onDelete={() => st.deletePack(p.id)} /></li>)}</ul>
      </section>
    </Page>
  )
}
const Toggle = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => <button className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)}><i /></button>
export const Slider = ({ label, v, set, done }: { label: string; v: number; set: (v: number) => void; done?: () => void }) => <span className="slider"><input type="range" min={0} max={1} step={0.05} value={v} aria-label={label} onChange={e => set(Number(e.target.value))} onPointerUp={done} /><b>{Math.round(v * 100)}</b></span>
