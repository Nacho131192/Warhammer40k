import { useState } from 'react'
import { ABILITY_TEXT, RULES, TERRAIN_TEXT, TRAIT_TEXT } from '../data/glossary'
import { COMMON_ORDERS } from '../data/orders'
import { go, useStore } from './hooks'
import { Glyph } from './icons'
import { Page, UnitSheet } from './parts'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function Rules({ section = 'reglas' }: { section?: string }) {
  const st = useStore(), [q, setQ] = useState(''), f = st.faction(section), n = norm(q.trim())
  const hits = n.length < 2 ? [] : [
    ...RULES.flatMap(r => r.body.filter(b => norm(r.title + b).includes(n)).map(b => ({ k: r.title, t: b, to: 'reglas' }))),
    ...Object.values(TRAIT_TEXT).map(x => ({ k: x.name, t: x.text(), to: 'glosario' })), ...Object.values(ABILITY_TEXT).map(x => ({ k: x.name, t: x.text(), to: 'glosario' })),
    ...Object.values(TERRAIN_TEXT).map(x => ({ k: x.name, t: x.text as string, to: 'glosario' })), ...COMMON_ORDERS.map(o => ({ k: o.name, t: o.desc, to: 'glosario' })),
    ...st.factions.flatMap(x => [...x.units.map(u => ({ k: u.name, t: `${x.name}. ${u.blurb}`, to: x.id })), ...x.orders.map(o => ({ k: o.name, t: o.desc, to: x.id }))]),
  ].filter(h => norm(h.k + h.t).includes(n)).slice(0, 24)
  const tab = (id: string, name: string) => <button key={id} aria-current={section === id ? 'page' : undefined} onClick={() => { setQ(''); go(`reglas/${id}`) }}>{name}</button>
  return (
    <Page title="Reglas y facciones">
      <div className="codex">
        <nav><input type="search" placeholder="Buscar regla, unidad o arma" aria-label="Buscar" value={q} onChange={e => setQ(e.target.value)} />{tab('reglas', 'Cómo se juega')}{tab('glosario', 'Terreno, órdenes y rasgos')}{st.factions.map(x => tab(x.id, x.name))}</nav>
        <article>
          {n.length >= 2 ? <><h2>{hits.length ? `Resultados para «${q.trim()}»` : `Nada coincide con «${q.trim()}»`}</h2>{!hits.length && <p>Prueba con una palabra más corta o con el nombre de la unidad.</p>}<ul className="hits">{hits.map((h, i) => <li key={i}><button onClick={() => { setQ(''); go(`reglas/${h.to}`) }}><b>{h.k}</b><span>{h.t}</span></button></li>)}</ul></>
          : section === 'glosario' ? <>
            <h2>Terreno</h2><Defs list={Object.values(TERRAIN_TEXT).map(x => [x.name, x.text])} />
            <h2>Órdenes comunes</h2><Defs list={COMMON_ORDERS.map(o => [`${o.name} (${o.cost} PM)`, o.desc])} />
            <h2>Rasgos de arma</h2><Defs list={Object.values(TRAIT_TEXT).map(x => [x.name, x.text()])} />
            <h2>Habilidades</h2><Defs list={Object.values(ABILITY_TEXT).map(x => [x.name, x.text()])} />
          </> : f ? <>
            <div className="faction-title"><Glyph g={f.glyph} s={64} /><div><h2>{f.name}</h2><p className="motto">{f.motto}</p></div></div>
            <p>{f.blurb}</p>
            <Defs list={[[f.trait.name, f.trait.desc], ...f.doctrines.map(d => [`Doctrina: ${d.name}`, d.desc] as [string, string]), ...f.orders.map(o => [`Orden: ${o.name} (${o.cost} PM)`, o.desc] as [string, string])]} />
            {f.units.map(d => <section key={d.id}><h3>{d.name}</h3><UnitSheet f={f} d={d} /></section>)}
          </> : RULES.map(r => <section key={r.id}><h2>{r.title}</h2>{r.body.map(b => <p key={b}>{b}</p>)}</section>)}
        </article>
      </div>
    </Page>
  )
}
const Defs = ({ list }: { list: (readonly [string, string])[] }) => <dl className="defs">{list.map(([k, t]) => <div key={k}><dt>{k}</dt><dd>{t}</dd></div>)}</dl>
