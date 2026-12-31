import { useEffect, useState } from 'react'
import { armyIssues, armyPoints, entryPoints, maxCopies, randomArmy } from '../engine/army'
import type { ArmyEntry, ArmyList, UnitTag } from '../engine/types'
import { plain, word } from '../data/equivalencias'
import { TAG_NAME } from '../data/glossary'
import { go, useStore } from './hooks'
import { Glyph, Icon } from './icons'
import { Choice, Page, UnitSheet } from './parts'

const newId = () => `e${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`
export function Builder({ id }: { id?: string }) {
  const st = useStore()
  const saved = st.armies.find(a => a.id === id)
  if (id && saved) return <Editor key={id} start={saved} />
  const create = (factionId: string, auto: boolean) => {
    const f = st.faction(factionId)!
    const a: ArmyList = auto ? { ...randomArmy(f, 1000, Math.random, plain(f.name)), id: newId() } : { id: newId(), name: `${plain(f.name)}, lista nueva`, factionId, doctrineId: f.doctrines[0].id, limit: 1000, units: [] }
    st.saveArmy(a); go(`ejercitos/${a.id}`)
  }
  return (
    <Page title="Ejércitos">
      <section className="block"><h2>Tus listas</h2>
        {st.armies.length === 0 && <p className="hint">Aún no hay ninguna. Elige una facción aquí debajo para empezar, o juega con un ejército automático.</p>}
        <ul className="army-list">{st.armies.map(a => {
          const f = st.faction(a.factionId), bad = armyIssues(f, a)
          return <li key={a.id}>{f && <Glyph g={f.glyph} s={32} />}<button className="army-open" onClick={() => go(`ejercitos/${a.id}`)}><b>{a.name}</b><span>{f ? `${f.name}, ${armyPoints(f, a)} de ${a.limit} pts` : 'Facción no cargada'}{bad.length > 0 && <em> · {bad[0]}</em>}</span></button>
            <button className="icon-btn" aria-label={`Duplicar ${a.name}`} onClick={() => st.saveArmy({ ...structuredClone(a), id: newId(), name: `${a.name} (copia)` })}><Icon n="copiar" /></button>
            <DeleteButton label={`Borrar ${a.name}`} onDelete={() => st.deleteArmy(a.id)} /></li>
        })}</ul>
      </section>
      <section className="block"><h2>Crear una lista</h2>
        <ul className="faction-rows">{st.factions.map(f => <li key={f.id}><Glyph g={f.glyph} s={52} /><div><h3>{f.name}</h3><p>{f.blurb}</p><p className="hint">{f.style}</p></div><div className="row-actions"><button className="btn" onClick={() => create(f.id, false)}>Lista vacía</button><button className="btn" onClick={() => create(f.id, true)}>Lista automática</button></div></li>)}</ul>
      </section>
    </Page>
  )
}
/** Borrado en dos toques, sin ventana emergente. */
export function DeleteButton({ label, onDelete }: { label: string; onDelete: () => void }) {
  const [arm, setArm] = useState(false)
  useEffect(() => { if (!arm) return; const t = setTimeout(() => setArm(false), 3000); return () => clearTimeout(t) }, [arm])
  return arm ? <button className="btn danger" onClick={onDelete}>¿Borrar?</button> : <button className="icon-btn" aria-label={label} onClick={() => setArm(true)}><Icon n="basura" /></button>
}

function Editor({ start }: { start: ArmyList }) {
  const st = useStore(), [a, setA] = useState(start), [open, setOpen] = useState<string | null>(null), [full, setFull] = useState(false)
  const f = st.faction(a.factionId)
  const save = (n: ArmyList) => { setA(n); setFull(!st.saveArmy(n)) }
  if (!f) return <Page title={a.name}><p className="block">Esta lista usa una facción que ya no está cargada. Impórtala de nuevo en Opciones.</p></Page>
  const pts = armyPoints(f, a), bad = armyIssues(f, a), tags: UnitTag[] = ['lider', 'infanteria', 'montada', 'coloso']
  const edit = (i: number, p: Partial<ArmyEntry>) => save({ ...a, units: a.units.map((e, k) => (k === i ? { ...e, ...p } : e)) })
  return (
    <Page title="Editar lista" actions={<button className="btn" onClick={() => go('ejercitos')}>Ver todas</button>}>
      <div className="builder">
        <section className="roster">
          <label className="field">Nombre<input value={a.name} maxLength={50} onChange={e => save({ ...a, name: e.target.value })} /></label>
          <Choice label="Límite de puntos" value={a.limit} onChange={limit => save({ ...a, limit })} options={[500, 1000, 1500].map(v => ({ v, name: `${v} pts` }))} />
          <div className="points" data-over={pts > a.limit}><b>{pts}</b><span>de {a.limit} puntos</span><div className="meter"><i style={{ width: `${Math.min(100, (pts / a.limit) * 100)}%` }} /></div></div>
          {bad.length > 0 ? <ul className="issues">{bad.map(b => <li key={b}><Icon n="aviso" s={16} />{b}</li>)}</ul> : <p className="legal"><Icon n="ok" s={16} />Lista válida. Se guarda sola.</p>}
          {full && <p className="error" role="alert">El navegador no permite guardar. Los cambios se perderán al cerrar.</p>}
          <fieldset className="doctrines"><legend>{word('Doctrina')}</legend>{f.doctrines.map(d => <label key={d.id}><input type="radio" name="doc" checked={a.doctrineId === d.id} onChange={() => save({ ...a, doctrineId: d.id })} /><span><b>{d.name}.</b> {d.desc}</span></label>)}</fieldset>
          <h2>Unidades</h2>
          {a.units.length === 0 && <p className="hint">Añade unidades desde el catálogo.</p>}
          <ul className="entries">{a.units.map((e, i) => {
            const d = f.units.find(u => u.id === e.unitId)
            if (!d) return null
            return <li key={i}><div className="entry-top"><b>{d.name}</b><span>{entryPoints(d, e)} pts</span><button className="icon-btn" aria-label={`Quitar ${d.name}`} onClick={() => save({ ...a, units: a.units.filter((_, k) => k !== i) })}><Icon n="cerrar" /></button></div>
              {(d.sizes.length > 1 || d.options.length > 0) && <div className="entry-opts">
                {d.sizes.length > 1 && <label>Figuras<select value={e.size} onChange={x => edit(i, { size: Number(x.target.value) })}>{d.sizes.map(z => <option key={z.count} value={z.count}>{z.count}</option>)}</select></label>}
                {d.options.length > 0 && <label>Equipo<select value={e.optionId ?? ''} onChange={x => edit(i, { optionId: x.target.value || undefined })}><option value="">De serie</option>{d.options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
              </div>}</li>
          })}</ul>
        </section>
        <section className="catalog">
          <div className="faction-title"><Glyph g={f.glyph} s={46} /><div><h2>{f.name}</h2><p><b>{f.trait.name}.</b> {f.trait.desc}</p></div></div>
          {tags.map(tag => { const us = f.units.filter(u => u.tag === tag); return us.length > 0 && <div key={tag}><h3>{TAG_NAME[tag]}</h3><ul>{us.map(d => {
            const n = a.units.filter(e => e.unitId === d.id).length, max = maxCopies(d)
            return <li key={d.id} data-open={open === d.id}><div className="cat-row"><button className="cat-name" aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)}><Icon n="abajo" s={18} /><b>{d.name}</b><span>{d.sizes[0].points} pts{n > 0 && `, ${n} de ${max}`}</span></button>
              <button className="btn" disabled={n >= max} onClick={() => save({ ...a, units: [...a.units, { unitId: d.id, size: d.sizes[0].count }] })}>Añadir</button></div>
              {open === d.id && <UnitSheet f={f} d={d} />}</li>
          })}</ul></div> })}
        </section>
      </div>
    </Page>
  )
}
