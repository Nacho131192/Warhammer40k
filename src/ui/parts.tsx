import type { ReactNode } from 'react'
import { WORD, word } from '../data/equivalencias'
import { ABILITY_TEXT, TAG_NAME, TRAIT_TEXT } from '../data/glossary'
import type { Faction, UnitDef, Weapon } from '../engine/types'
import { go } from './hooks'
import { Icon } from './icons'
import { InspectButton } from './Inspect'

export function Page({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <main className="page">
      <header className="page-head">
        <button className="icon-btn" onClick={() => go('')} aria-label="Volver al menú"><Icon n="atras" /></button>
        <h1>{title}</h1><div className="page-actions">{actions}</div>
      </header>
      {children}
    </main>
  )
}
export function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; name: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(o => <button key={String(o.v)} role="radio" aria-checked={o.v === value} onClick={() => onChange(o.v)}>{o.name}</button>)}
    </div>
  )
}
/** Con `base` señala los valores que ahora mismo están modificados. */
export function Stats({ d, base }: { d: UnitDef; base?: UnitDef }) {
  const diff = (k: 'move' | 'armor') => (base && d[k] !== base[k] ? Math.sign(d[k] - base[k]) : 0)
  const rows: [string, string | number, string, number?][] = [
    ['Mov', `${d.move}″`, 'Movimiento', diff('move')], ['Bli', d.armor, 'Blindaje: lo que debe igualar la penetración', diff('armor')], ['Agu', d.hp, 'Aguante por figura'], ['Tem', d.temple, 'Temple: con esta presión queda quebrada'], ['Pre', d.presence, 'Presencia por figura para controlar fuentes'],
  ]
  return <dl className="stats">{rows.map(([k, v, t, m]) => <div key={k} title={m ? `${t}. Modificado por rasgos u órdenes` : t} data-mod={m ? (m > 0 ? 'mas' : 'menos') : undefined}><dt>{k}{WORD[k] && word(k) !== k && <small>{WORD[k]}</small>}</dt><dd>{v}{m ? <Icon n={m > 0 ? 'plegar' : 'desplegar'} s={12} /> : null}</dd></div>)}</dl>
}
export const traitLine = (w: Weapon) => w.traits.map(t => TRAIT_TEXT[t.key].name + (t.value ? ` ${t.value}` : '')).join(', ')
export function WeaponTable({ list, counts }: { list: Weapon[]; counts?: Record<string, number> }) {
  return (
    <table className="weapons">
      <thead><tr><th>Arma</th><th title="Alcance">Alc</th><th title="Ataques por figura">At</th><th title="Tirada para impactar">Imp</th><th title="Penetración">Pen</th><th title="Daño">Daño</th></tr></thead>
      <tbody>{list.map(w => (
        <tr key={w.id}>
          <td>{counts?.[w.id] ? <i>{counts[w.id]}× </i> : null}{w.name}{w.traits.length > 0 && <small title={w.traits.map(t => `${TRAIT_TEXT[t.key].name}: ${TRAIT_TEXT[t.key].text(t.value)}`).join('\n')}>{traitLine(w)}</small>}</td>
          <td>{w.kind === 'fuego' ? `${w.range}″` : 'choque'}</td><td>{w.attacks}</td><td>{w.traits.some(t => t.key === 'abrasadora') ? 'auto' : `${w.aim}+`}</td><td>{w.pen}</td><td>{w.dmg}</td>
        </tr>))}</tbody>
    </table>
  )
}
export function Abilities({ d }: { d: UnitDef }) {
  if (!d.abilities.length) return null
  return <ul className="abilities">{d.abilities.map(a => <li key={a.key}><b>{ABILITY_TEXT[a.key].name}.</b> {ABILITY_TEXT[a.key].text(a.value)}</li>)}</ul>
}
export function UnitSheet({ f, d }: { f: Faction; d: UnitDef }) {
  const ids = [...new Set([...d.weapons, ...d.options.flatMap(o => o.weapons)])]
  return (
    <div className="sheet">
      <p className="blurb">{d.blurb}</p>
      <InspectButton f={f} d={d} />
      <Stats d={d} />
      <WeaponTable list={ids.map(i => f.weapons.find(w => w.id === i)!)} />
      <Abilities d={d} />
      <p className="sizes">{TAG_NAME[d.tag]}. {d.sizes.map(z => `${z.count} ${z.count === 1 ? 'figura' : 'figuras'}: ${z.points} pts`).join(' · ')}</p>
      {d.options.map(o => <p key={o.id} className="sizes">Equipo: {o.name}, {o.perFive ? `${o.perFive} de cada 5 figuras, +${o.points} pts por cada 5` : `toda la unidad, +${o.points} pts`}.</p>)}
    </div>
  )
}
