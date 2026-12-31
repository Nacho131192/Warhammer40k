import { useMemo, useState } from 'react'
import { armyIssues, armyPoints, randomArmy } from '../engine/army'
import { createGame, type SetupPlayer } from '../engine/game'
import type { ArmyList, GameState, MandateId, PlayerState } from '../engine/types'
import { boardFor, buildMap, MAP_DEFS, SCENARIOS } from '../data/maps'
import { word } from '../data/equivalencias'
import { MANDATES } from '../data/orders'
import { LIVERIES } from '../render3d/liveries'
import { account } from '../account'
import { useStore } from './hooks'
import { Glyph } from './icons'
import { Choice, Page } from './parts'

type Ai = PlayerState['ai']
interface Side { factionId: string; armyId: string; ai: Ai; mandates: MandateId[] }

export function Setup({ onStart }: { onStart: (s: GameState) => void }) {
  const st = useStore()
  const [limit, setLimit] = useState(1000)
  const [scenario, setScenario] = useState(SCENARIOS[0].id), [map, setMap] = useState(MAP_DEFS[0].id)
  const [sides, setSides] = useState<[Side, Side]>([
    { factionId: st.faction(account.data.profile.favorite ?? '')?.id ?? 'dique', armyId: 'auto', ai: null, mandates: ['caza', 'baluarte'] },
    { factionId: 'sal', armyId: 'auto', ai: 'normal', mandates: ['sondeo', 'capitan'] },
  ])
  const [error, setError] = useState('')
  const set = (i: 0 | 1, p: Partial<Side>) => { setError(''); setSides(s => { const n = [...s] as [Side, Side]; n[i] = { ...n[i], ...p }; return n }) }
  const board = useMemo(() => buildMap(map, boardFor(limit)), [map, limit])
  const sc = st.scenarios.find(s => s.id === scenario) ?? SCENARIOS[0]
  const lists = (side: Side) => st.armies.filter(a => a.factionId === side.factionId && a.limit <= limit)

  const start = () => {
    try {
      const mk = (side: Side, i: number): SetupPlayer => {
        const f = st.faction(side.factionId)!
        const saved = lists(side).find(a => a.id === side.armyId)
        const army: ArmyList = saved ?? randomArmy(f, limit, Math.random)
        const bad = armyIssues(f, army)
        if (bad.length) throw new Error(`${army.name}: ${bad[0]}`)
        if (side.mandates.length !== 2) throw new Error(`Elige dos encargos para el bando ${i + 1}.`)
        const same = sides[0].factionId === sides[1].factionId
        return { name: same ? `${f.name} ${i ? 'II' : 'I'}` : f.name, ai: side.ai, army, mandates: side.mandates }
      }
      onStart(createGame({
        seed: (Math.random() * 2 ** 31) | 0, map: board, scenario: sc,
        factions: Object.fromEntries(sides.map(s => [s.factionId, st.faction(s.factionId)!])),
        players: [mk(sides[0], 0), mk(sides[1], 1)],
      }))
    } catch (e) { setError((e as Error).message) }
  }

  return (
    <Page title="Nueva partida">
      <div className="setup">
        <section className="setup-map">
          <MapPreview map={board} fuentes={sc.fuentes} />
          <Choice label="Mapa" value={map} onChange={setMap} options={MAP_DEFS.map(m => ({ v: m.id, name: m.name }))} />
          <p className="hint">{MAP_DEFS.find(m => m.id === map)!.desc} Tablero de {board.w}″ × {board.h}″.</p>
          <h2>Escenario</h2>
          <Choice label="Escenario" value={scenario} onChange={setScenario} options={st.scenarios.map(s => ({ v: s.id, name: s.name }))} />
          <p className="hint">{sc.desc}</p>
          <TideTable tide={sc.tide} />
          <h2>Tamaño</h2>
          <Choice label="Puntos por bando" value={limit} onChange={setLimit} options={[{ v: 500, name: '500 · corta' }, { v: 1000, name: '1000 · media' }, { v: 1500, name: '1500 · larga' }]} />
        </section>
        {([0, 1] as const).map(i => {
          const side = sides[i], f = st.faction(side.factionId) ?? st.factions[0]
          return (
            <section key={i} className={`side side-${i}`}>
              <h2>{i === 0 ? 'Poniente' : 'Levante'}</h2>
              <Choice<string> label="Quién juega" value={side.ai ?? 'humano'} onChange={v => set(i, { ai: v === 'humano' ? null : (v as Ai) })} options={[{ v: 'humano', name: 'Persona' }, { v: 'facil', name: 'IA fácil' }, { v: 'normal', name: 'IA normal' }, { v: 'dificil', name: 'IA difícil' }]} />
              <div className="factions" role="radiogroup" aria-label="Facción">
                {st.factions.map(x => <button key={x.id} role="radio" aria-checked={x.id === f.id} onClick={() => set(i, { factionId: x.id, armyId: 'auto' })}><Glyph g={x.glyph} s={34} />{x.name}</button>)}
              </div>
              <p className="hint">{f.style}</p>
              {LIVERIES[f.id] && <Choice label="Colores" value={st.settings.liveries[f.id] ?? 'base'} onChange={v => st.setSettings({ liveries: { ...st.settings.liveries, [f.id]: v } })} options={LIVERIES[f.id].map(l => ({ v: l.id, name: l.name }))} />}
              <label className="field">Ejército
                <select value={side.armyId} onChange={e => set(i, { armyId: e.target.value })}>
                  <option value="auto">Automático de {limit} puntos</option>
                  {lists(side).map(a => <option key={a.id} value={a.id}>{a.name} ({armyPoints(f, a)} pts)</option>)}
                </select>
              </label>
              <fieldset className="mandates"><legend>{word('Encargos')}: elige dos</legend>
                {MANDATES.map(m => {
                  const on = side.mandates.includes(m.id)
                  return <label key={m.id}><input type="checkbox" checked={on} disabled={!on && side.mandates.length >= 2} onChange={() => set(i, { mandates: on ? side.mandates.filter(x => x !== m.id) : [...side.mandates, m.id] })} /><span><b>{m.name}.</b> {m.desc}</span></label>
                })}
              </fieldset>
            </section>
          )
        })}
      </div>
      <footer className="page-foot">{error && <p className="error" role="alert">{error}</p>}<button className="btn primary big" onClick={start}>Desplegar</button></footer>
    </Page>
  )
}

export function TideTable({ tide, now }: { tide: number[]; now?: number }) {
  const names = ['Baja', 'Media', 'Pleamar']
  return <ol className="tides" aria-label="Tabla de mareas">{tide.map((t, i) => <li key={i} data-t={t} aria-current={now === i + 1 ? 'step' : undefined}><span>Ronda {i + 1}</span><b>{names[t]}</b></li>)}</ol>
}
function MapPreview({ map, fuentes }: { map: ReturnType<typeof buildMap>; fuentes: { x: number; y: number; value: number }[] }) {
  return (
    <svg className="map-preview" viewBox={`-1 -1 ${map.w + 2} ${map.h + 2}`} role="img" aria-label={`Plano de ${map.name}`}>
      <rect width={map.w} height={map.h} className="bed" />
      {map.terrain.slice().sort((a, b) => (a.kind === 'canal' ? -1 : 0) - (b.kind === 'canal' ? -1 : 0)).map(t => <polygon key={t.id} points={t.poly.map(p => `${p.x},${p.y}`).join(' ')} className={`t-${t.kind}`} />)}
      <rect width={map.deploy} height={map.h} className="z0" /><rect x={map.w - map.deploy} width={map.deploy} height={map.h} className="z1" />
      {fuentes.map((f, i) => <g key={i}><circle cx={f.x * map.w} cy={f.y * map.h} r={3} className="ring" /><circle cx={f.x * map.w} cy={f.y * map.h} r={1.5} className="well" /><text x={f.x * map.w} y={f.y * map.h + 0.75}>{f.value}</text></g>)}
      <rect width={map.w} height={map.h} className="frame" />
    </svg>
  )
}
