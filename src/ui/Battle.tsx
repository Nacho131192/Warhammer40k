import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChargeEvent, Session, TargetInfo, VolleyEvent } from '../app/session'
import { orderBlock, ordersFor, projectedScore, reserveBlock, MANDATE_CAP, RESERVE_FROM, RESERVE_LAST } from '../engine/game'
import { ability, center, controller, defOf, effectsOf, factionOf, isBroken, isEngaged, onTable, tide, weaponOf } from '../engine/query'
import type { LogEntry, PlayerId, Unit } from '../engine/types'
import { PHASES, TIDE_NAME } from '../data/glossary'
import { shootingVolley } from '../engine/combat'
import { plain, word } from '../data/equivalencias'
import { MANDATES } from '../data/orders'
import type { BoardRenderer } from '../render/types'
import { BoardCanvas } from './BoardCanvas'
import { go, useMedia, useSession, useStore } from './hooks'
import { Glyph, Icon, type IconName } from './icons'
import { Abilities, Stats, WeaponTable } from './parts'
import { play } from '../app/audio'
import type { SightLine } from '../engine/vision'
import { EyesHud, SightList } from './EyesHud'
import type { Tutorial } from '../app/tutorial'
import { Coach } from './Coach'
import { GraphicsPanel } from './Graphics'
import { HelpPanel } from './Help'
import { InspectButton } from './Inspect'
import { useVision } from './useVision'
import { Slider } from './Options'
import { TideTable } from './Setup'

type Panel = 'registro' | 'marcador' | 'sonido' | 'graficos' | 'ayuda' | null
const PANEL_NAME = { registro: 'Registro', marcador: 'Marcador', sonido: 'Sonido', graficos: 'Gráficos', ayuda: 'Controles' }
export function Battle({ session, tutorial: t }: { session: Session; tutorial?: Tutorial }) {
  const s = useSession(session), wide = useMedia('(min-width: 1000px)'), api = useRef<BoardRenderer | null>(null)
  const [panel, setPanel] = useState<Panel>(null), [unitOpen, setUnitOpen] = useState(false)
  const top = useRef<HTMLElement>(null), dock = useRef<HTMLElement>(null), [inset, setInset] = useState({ top: 60, bottom: 120, left: 0, right: 0 })
  const [coachH, setCoachH] = useState(0)
  const g = s.state, sel = s.selected, st = useStore(), flat = st.settings.graphics === 'carta'
  const [eyes, setEyes] = useState<string | null>(null), [vision, setVision] = useState(false)
  const alive = (id: string | null) => !!id && g.units.some(u => u.id === id && onTable(u)), watcher = eyes && alive(eyes) ? eyes : null
  const sight = useVision(s, watcher ?? s.selectedId, vision || !!watcher)
  // Si la unidad cae o termina la partida, la cámara vuelve sola a la mesa.
  useEffect(() => { if (eyes && (!alive(eyes) || g.phase === 'fin' || flat)) setEyes(null) }, [s.version, flat])
  const enterEyes = () => { if (watcher) return setEyes(null); const u = sel && onTable(sel) ? sel : g.units.find(x => x.owner === g.active && onTable(x)); if (u) { setEyes(u.id); setUnitOpen(false) } }
  useEffect(() => { session.start(); return () => session.stop() }, [session])
  // El tutorial se entera de lo que pasa fuera del motor: cámara, campo de visión y vista subjetiva.
  const lesson = t?.i
  useEffect(() => { if (t) { t.flat = flat; if (flat && t.step.only3d) t.begin(t.i) } }, [flat])
  useEffect(() => { if (t && vision) t.notify('vision') }, [vision, lesson])
  useEffect(() => { if (t) t.notify(watcher ? 'ojos' : 'mesa') }, [watcher, lesson])
  useEffect(() => { if (!t) return; if (t.step.start && t.step.id !== 'vision') { setVision(false); setEyes(null) } setUnitOpen(false); const m = t.step.marks?.(t.session.state); if (!wide) api.current?.fit(); else if (m?.length) api.current?.focus(m[0].pos) }, [lesson])
  const marks = useMemo(() => (t && !t.passed ? t.step.marks?.(g) : undefined), [lesson, t?.passed, g])
  // Flechas: la cámara se desliza mientras se mantienen pulsadas.
  useEffect(() => {
    const held = new Set<string>(); let raf = 0
    const loop = () => { const k = 15, x = (held.has('ArrowLeft') ? k : 0) - (held.has('ArrowRight') ? k : 0), y = (held.has('ArrowUp') ? k : 0) - (held.has('ArrowDown') ? k : 0); if (x || y) api.current?.pan(x, y); raf = held.size ? requestAnimationFrame(loop) : 0 }
    const dn = (e: KeyboardEvent) => { if (!e.key.startsWith('Arrow') || /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).closest?.('[role=radiogroup], dialog')) return; e.preventDefault(); held.add(e.key); t?.notify('camara'); if (!raf) raf = requestAnimationFrame(loop) }
    const up = (e: KeyboardEvent) => held.delete(e.key), off = () => held.clear()
    addEventListener('keydown', dn); addEventListener('keyup', up); addEventListener('blur', off); return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up); removeEventListener('blur', off); cancelAnimationFrame(raf) }
  }, [t])
  // La cámara acompaña a la IA cuando actúa fuera de la vista.
  useEffect(() => session.onFx((ev, before, after) => {
    if (!before.players[before.active].ai) return
    for (const e of ev) if (e.t === 'move' || e.t === 'arrive' || e.t === 'volley') { const u = after.units.find(x => x.id === (e.t === 'volley' ? e.target : e.unit)); if (u && onTable(u)) { api.current?.focus(center(u)); return } }
  }), [session])
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __session: Session }).__session = session }, [session])
  useEffect(() => {
    // El tablero se encaja en el hueco libre. La barra inferior reserva una altura fija para no dar saltos.
    const f = () => setInset({ top: (top.current?.offsetHeight ?? 0) + (wide ? 0 : 50 + (coachH ? coachH + 10 : 0)), bottom: wide ? 150 : 200, left: wide ? 338 : 0, right: wide ? (t ? 412 : 62) : 0 })
    const ro = new ResizeObserver(f); if (top.current) ro.observe(top.current); f(); return () => ro.disconnect()
  }, [wide, !!t, coachH])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (/INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName) || e.ctrlKey && e.key !== 'z' || e.metaKey || e.altKey) return
      const onBtn = (e.target as HTMLElement).tagName === 'BUTTON'
      const k = e.key.toLowerCase()
      if (k === 'escape') { if (watcher) setEyes(null); else s.cancel() }
      else if (k === '?') setPanel(p => (p === 'ayuda' ? null : 'ayuda'))
      else if (k === ' ' && !onBtn) { if (s.thinking) { e.preventDefault(); s.hurry() } else return }
      else if (/^[1-9]$/.test(k)) { const u = s.aimAt(Number(k) - 1); if (u) api.current?.focus(center(u)) }
      else if (k === 't') { const u = s.aimAt(e.shiftKey ? -1 : 1, true); if (u) api.current?.focus(center(u)) }
      else if (k === 'l') setVision(v => !v)
      else if (k === 'o' && !flat) enterEyes()
      else if (k === 'enter' && !onBtn) s.confirm()
      else if (k === 'tab' && !onBtn && s.pending.length) { e.preventDefault(); s.cycle(e.shiftKey ? -1 : 1) }
      else if (k === 'n') s.cycle()
      else if (k === 'z') s.undo()
      else if (k === 'm') toggleMeasure()
      else if (k === 'h') s.hold()
      else if (k === 'e') s.endPhase()
      else if (k === 'c') st.setSettings({ compacto: !st.settings.compacto })
      else if (k === 'g') setPanel(p => (p === 'graficos' ? null : 'graficos'))
      else if (k === 'f') api.current?.fit()
      else if (k === 's') st.setSettings({ sound: !st.settings.sound })
      else if (k === 'v') api.current?.toggleTop()
      else if (k === 'q' || k === 'r') api.current?.rotate(k === 'q' ? 0.26 : -0.26, 0)
      else if (k === '+' || k === '-') api.current?.zoom(k === '+' ? 1.2 : 1 / 1.2, innerWidth / 2, innerHeight / 2)
      else return
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [s, watcher, sel, flat, s.version])
  const toggleMeasure = () => { s.measuring = !s.measuring; s.measure = null; s.select(s.selectedId) }
  const info = s.targetInfo()
  const showUnit = sel && (wide || unitOpen)
  return (
    <main className="battle" data-phase={g.phase} data-eyes={!!watcher} data-hud={flat ? 'carta' : 'noche'}>
      <BoardCanvas session={s} inset={inset} api={api} vision={vision && !watcher ? sight.field : null} sights={sight.report} eyes={watcher} marks={marks} onCamera={t && (() => t.notify('camara'))} />
      <i className="blink" key={watcher ?? 'mesa'} aria-hidden="true" />
      {watcher && <EyesHud s={s} id={watcher} api={api} report={sight.report} onExit={() => setEyes(null)} onTop={() => { setEyes(null); api.current?.toggleTop() }} />}
      <header className="topbar" ref={top}>
        <Score s={s} p={0} onOpen={() => setPanel(panel === 'marcador' ? null : 'marcador')} />
        <div className="round">
          <div className="round-line"><b>{g.phase === 'despliegue' ? 'Despliegue' : wide ? `Ronda ${Math.max(1, g.round)} de ${g.maxRounds}` : `Ronda ${Math.max(1, g.round)}/${g.maxRounds}`}</b>{g.round > 0 && <span className="tide" data-t={tide(g)}>{wide ? TIDE_NAME[tide(g)] : TIDE_NAME[tide(g)].replace('Marea ', '').replace(/^./, c => c.toUpperCase())}{g.round < g.maxRounds && g.scenario.tide[g.round] !== tide(g) && <> → {TIDE_NAME[g.scenario.tide[g.round]].replace('Marea ', '').toLowerCase()}</>}</span>}</div>
          {g.phase !== 'despliegue' && <ol className="phases">{PHASES.map(p => <li key={p.id} aria-current={p.id === g.phase ? 'step' : undefined}>{p.name}{(p as { eq?: string }).eq && <small> ({(p as { eq?: string }).eq})</small>}</li>)}</ol>}
        </div>
        <Score s={s} p={1} onOpen={() => setPanel(panel === 'marcador' ? null : 'marcador')} />
      </header>
      <div className="tools" role="toolbar" aria-label="Herramientas">
        <Tool icon="menu" label={t ? 'Salir del tutorial' : 'Salir al menú. La partida se guarda'} onClick={() => go('')} />
        <Tool id="medir" icon="regla" label="Medir (M)" on={s.measuring} onClick={toggleMeasure} />
        <Tool icon="encajar" label="Ver todo el tablero (F)" onClick={() => api.current?.fit()} />
        {st.settings.graphics !== 'carta' && <Tool icon="camara" label="Vista cenital (V)" onClick={() => api.current?.toggleTop()} />}
        <Tool id="vision" icon="ojo" label="Campo de visión (L)" on={vision} onClick={() => { if (!vision && !s.selectedId) s.say('Elige una unidad para ver su campo de visión'); setVision(!vision) }} />
        {!flat && <Tool id="ojos" icon="visor" label="Ojos de la unidad (O)" on={!!watcher} onClick={enterEyes} />}
        <Tool icon="registro" label="Registro de combate" on={panel === 'registro'} onClick={() => setPanel(panel === 'registro' ? null : 'registro')} />
        <Tool icon="grafica" label="Gráficos y diagnóstico (G)" on={panel === 'graficos'} onClick={() => setPanel(panel === 'graficos' ? null : 'graficos')} />
        <Tool icon={st.settings.sound ? 'audio' : 'mudo'} label="Sonido (S silencia)" on={panel === 'sonido'} onClick={() => setPanel(panel === 'sonido' ? null : 'sonido')} />
        <Tool icon="ayuda" label="Controles y tutorial (?)" on={panel === 'ayuda'} onClick={() => setPanel(panel === 'ayuda' ? null : 'ayuda')} />
      </div>
      <PhaseBanner s={s} />
      <div className="left-col">
      {wide && info && <ForecastBox s={s} info={info} />}
      {wide && !showUnit && s.tray.length > 0 && <DiceTray key={g.logN} s={s} />}
      {showUnit && <aside className="unit-panel" aria-label="Unidad seleccionada"><UnitPanel s={s} u={sel} report={vision ? sight.report : []} onPick={id => { const u = g.units.find(x => x.id === id); if (u) api.current?.focus(center(u), true) }} onEyes={flat || !onTable(sel) ? undefined : enterEyes} onClose={() => (wide ? s.select(g.phase === 'despliegue' ? s.selectedId : null) : setUnitOpen(false))} /></aside>}
      </div>
      {panel && <aside className="side-panel" aria-label={PANEL_NAME[panel]}><header><h2>{PANEL_NAME[panel]}</h2><button className="icon-btn" aria-label="Cerrar" onClick={() => setPanel(null)}><Icon n="cerrar" /></button></header>{panel === 'registro' ? <Log s={s} /> : panel === 'marcador' ? <Scoreboard s={s} /> : panel === 'graficos' ? <GraphicsPanel api={api} /> : panel === 'ayuda' ? <HelpPanel inTutorial={!!t} /> : <SoundPanel />}</aside>}
      <section className="dock" ref={dock}>
        {!wide && s.tray.length > 0 && !unitOpen && <DiceTray key={g.logN} s={s} />}
        {s.myTurn && s.ranked().length > 0 && <Targets s={s} onPick={u => api.current?.focus(center(u))} />}
        {s.myTurn && !s.ranked().length && !s.ghost?.pinned && <Roster s={s} onPick={u => { s.select(u.id); if (onTable(u)) api.current?.focus(center(u), true) }} />}
        <Dock s={s} wide={wide} unitOpen={unitOpen} onUnit={() => setUnitOpen(!unitOpen)} />
      </section>
      <Notice s={s} />
      {t && !panel && <Coach t={t} onHeight={setCoachH} />}
      {g.phase === 'fin' && <Result s={s} />}
    </main>
  )
}
const Tool = ({ id, icon, label, on, onClick }: { id?: string; icon: IconName; label: string; on?: boolean; onClick: () => void }) => <button className="icon-btn" data-tool={id} aria-label={label} title={label} aria-pressed={on} onClick={onClick}><Icon n={icon} /></button>

function Score({ s, p, onOpen }: { s: Session; p: PlayerId; onOpen: () => void }) {
  const g = s.state, pl = g.players[p], f = factionOf(g, p), on = g.active === p && g.phase !== 'fin'
  return (
    <button className={`score side-${p}`} data-active={on} onClick={onOpen} title="Ver marcador">
      <Glyph g={f.glyph} s={30} />
      <span className="score-name">{plain(pl.name)}{pl.name !== plain(pl.name) && <span className="eq">{pl.name.slice(plain(pl.name).length)}</span>}<small>{on ? (pl.ai ? 'Pensando' : 'Le toca') : pl.ai ? 'IA' : 'Espera'}</small></span>
      <span className="score-num"><b>{pl.vp}</b><small>PV<span className="eq">{word('PV').slice(2)}</span></small></span>
      <span className="score-num pm"><b>{pl.command}</b><small>PM<span className="eq">{word('PM').slice(2)}</span></small></span>
    </button>
  )
}
function UnitPanel({ s, u, report, onPick, onEyes, onClose }: { s: Session; u: Unit; report: SightLine[]; onPick: (id: string) => void; onEyes?: () => void; onClose: () => void }) {
  const g = s.state, d = defOf(g, u), counts: Record<string, number> = {}, fx = effectsOf(g, u)
  for (const f of u.figures) for (const w of f.weapons) counts[w] = (counts[w] ?? 0) + 1
  const hp = u.figures.reduce((n, f) => n + f.hp, 0), max = u.startCount * d.hp, broken = isBroken(g, u)
  const state = [u.reserve && `En reserva: entra en las rondas ${RESERVE_FROM} y ${RESERVE_LAST}`, u.arrived && 'Recién llegada: no puede cargar', broken && 'Quebrada', onTable(u) && isEngaged(g, u) && 'Trabada', u.still && 'Quieta', u.ran && 'Ha corrido', u.retreated && 'Retirada', u.alert && 'En alerta', u.charged && 'Ha cargado'].filter(Boolean) as string[]
  const mine = u.owner === g.active && s.myTurn && g.phase !== 'despliegue', st = useStore(), small = st.settings.compacto
  return (
    <>
      <header className={`side-${u.owner}`}><div><h2>{u.name}</h2><p>{factionOf(g, u.owner).name}{u.startCount > 1 && ` · ${u.figures.length} de ${u.startCount} figuras`}</p></div><button className="icon-btn" aria-label={small ? 'Desplegar la ficha (C)' : 'Plegar la ficha (C)'} title={small ? 'Desplegar la ficha (C)' : 'Plegar la ficha (C)'} aria-expanded={!small} onClick={() => st.setSettings({ compacto: !small })}><Icon n={small ? 'desplegar' : 'plegar'} /></button><button className="icon-btn" aria-label="Cerrar ficha" onClick={onClose}><Icon n="cerrar" /></button></header>
      <div className="unit-body">
        <div className="bars">
          <div><span>{word('Aguante')}</span><b>{hp} de {max}</b><div className="meter hp"><i style={{ width: `${(hp / max) * 100}%` }} /></div></div>
          <div><span>{word('Presión')}</span><b>{u.pressure} de {d.temple}</b><div className="pips" data-broken={broken}>{Array.from({ length: d.temple }, (_, i) => <i key={i} data-on={i < u.pressure} />)}</div></div>
        </div>
        {state.length > 0 && <p className="state">{state.join(' · ')}</p>}
        {!small && <><Stats d={{ ...d, move: d.move + (fx.move ?? 0), armor: d.armor + (fx.armor ?? 0) }} base={d} />
        <div className="row-actions">{onEyes && <button className="btn" onClick={onEyes}><Icon n="visor" />Ver con sus ojos</button>}<InspectButton f={factionOf(g, u.owner)} d={d} side={u.owner} /></div></>}
        <SightList s={s} report={report} onPick={onPick} />
        {mine && <Orders s={s} u={u} />}
        {!small && <><WeaponTable list={Object.keys(counts).map(id => weaponOf(g, u.owner, id))} counts={counts} />
        <Abilities d={d} /></>}
      </div>
    </>
  )
}
function Orders({ s, u }: { s: Session; u: Unit }) {
  const g = s.state, list = ordersFor(g, u.owner).filter(o => o.phases.includes(g.phase))
  return <div className="orders"><h3>{word('Órdenes')} <span>{g.players[u.owner].command} PM</span></h3>{list.map(o => { const why = orderBlock(g, u, o); return <button key={o.id} disabled={!!why} onClick={() => s.act({ t: 'order', unit: u.id, order: o.id })}><b>{o.name}</b><i>{o.cost} PM</i><span>{why && u.orderId !== o.id ? why : u.orderId === o.id ? 'Activa esta ronda' : o.desc}</span></button> })}</div>
}
function Dock({ s, wide, unitOpen, onUnit }: { s: Session; wide: boolean; unitOpen: boolean; onUnit: () => void }) {
  const g = s.state, u = s.acting, info = s.targetInfo(), left = s.pending.length
  if (g.phase === 'fin') return null
  const undo = s.humans > 0 && <button className="btn icon" data-act="deshacer" disabled={!s.canUndo} onClick={() => s.undo()} aria-label={s.canUndo ? `Deshacer ${s.undoLabel}` : 'Deshacer'} title={s.canUndo ? `Deshacer ${s.undoLabel} (Z)` : 'Deshacer (Z). Posible mientras no se hayan tirado dados'}><Icon n="deshacer" />{wide && 'Deshacer'}</button>
  const chip = s.selected && !wide && <button className="unit-chip" aria-expanded={unitOpen} onClick={onUnit}><span className={`dot side-${s.selected.owner}`} />{s.selected.name}<Icon n="abajo" s={18} /></button>
  if (!s.myTurn) return <div className="dock-bar"><p className="prompt">{s.humans === 0 ? 'Partida entre máquinas' : `${g.players[g.active].name} decide…`}</p>{s.humans > 0 && <button className="btn" disabled={s.hurried} title="Espacio" onClick={() => s.hurry()}><Icon n="rapido" />Acelerar</button>}{chip}{undo}</div>
  if (s.askEnd) return <div className="dock-bar ask" role="alertdialog" aria-label="Terminar fase"><p className="prompt"><Icon n="aviso" /> {left === 1 ? 'Queda 1 unidad' : `Quedan ${left} unidades`} sin actuar: {s.pending.slice(0, 3).map(x => x.name).join(', ')}{left > 3 ? '…' : '.'}</p><button className="btn" onClick={() => s.cancel()}>Seguir</button><button className="btn primary" onClick={() => s.endPhase(true)}>Terminar igualmente</button></div>
  const forms = u && u.figures.length > 1 && (g.phase === 'maniobra' || g.phase === 'despliegue') && (
    <div className="forms" role="radiogroup" aria-label="Formación">{(['grupo', 'linea', 'columna'] as const).map(f => <button key={f} role="radio" aria-checked={s.formation === f} title={`Formación en ${f === 'linea' ? 'línea' : f}`} aria-label={`Formación en ${f === 'linea' ? 'línea' : f}`} onClick={() => s.setFormation(f)}><Icon n={f} s={22} /></button>)}</div>)
  const gh = s.ghost?.ok ? s.ghost : null
  let text = '', go1: { label: string } | null = null
  if (g.phase === 'despliegue') { text = u ? `Coloca ${u.name} en tu zona. ${left === 1 ? 'Es la última.' : `Faltan ${left}.`}` : ''; if (gh?.pinned) go1 = { label: 'Desplegar aquí' } }
  else if (u?.reserve) { text = gh?.pinned ? `${u.name} entrará por aquí.` : `${u.name} está en reserva. Toca la franja marcada para que entre.${g.round === RESERVE_LAST ? ' Es su última ronda.' : ''}`; if (gh?.pinned) go1 = { label: 'Entrar aquí' } }
  else if (!u) text = s.selected ? (s.selected.owner === g.active ? 'Esta unidad ya no puede actuar en esta fase.' : 'Unidad enemiga. Elige una de las tuyas para actuar.') : left === 1 ? 'Te toca. Te queda una unidad, marcada en dorado.' : `Te toca. Elige una de tus ${left} unidades marcadas en dorado.`
  else if (g.phase === 'maniobra') { text = gh?.pinned ? '' : 'Toca un destino o arrastra la unidad. Línea continua, avanzar; discontinua, correr.'; if (gh?.pinned) go1 = { label: gh.plan!.runs ? 'Correr' : 'Avanzar' } }
  else if (!info) text = g.focus ? 'Le quedan armas por disparar. Elige otro objetivo o termina.' : g.phase === 'fuego' ? 'Toca un enemigo señalado para ver la previsión.' : isEngaged(g, u) ? 'Toca al enemigo con el que está trabada.' : 'Toca un enemigo para cargar. El porcentaje es la opción de llegar.'
  return (
    <>
      {!wide && info && u && <ForecastBox s={s} info={info} />}
      {gh?.pinned && gh.warnings.length > 0 && <ul className="warnings">{gh.warnings.map(w => <li key={w}><Icon n="aviso" s={16} />{w}</li>)}</ul>}
      {g.phase === 'maniobra' && gh?.pinned && gh.plan && <MoveFacts s={s} gh={gh} />}
      <div className="dock-bar">
        {chip}{text && <p className="prompt">{text}</p>}{forms}
        {go1 && <button className="btn primary" onClick={() => s.confirm()}>{go1.label}</button>}
        {info && <button className="btn primary" onClick={() => s.confirm()}>{info.kind === 'fuego' ? 'Disparar' : info.kind === 'carga' ? 'Cargar' : 'Luchar'}</button>}
        {u && g.phase !== 'despliegue' && !go1 && !info && <button className="btn" data-act="mantener" onClick={() => s.hold()} title="H">{u.reserve ? 'Esperar' : g.phase === 'maniobra' ? 'Mantener' : g.focus ? 'Terminar' : 'Pasar unidad'}</button>}
        {!u && g.phase !== 'despliegue' && <button className="btn primary" onClick={() => s.cycle()} title="N">Siguiente unidad</button>}
        {undo}
        {g.phase === 'despliegue' && u && <button className="btn" disabled={!!reserveBlock(g, u)} title={reserveBlock(g, u) ?? `Entra en la ronda ${RESERVE_FROM} o ${RESERVE_LAST}`} onClick={() => s.reserve()}>Reserva</button>}
        {g.phase === 'despliegue' ? <button className="btn" data-act="colocar" onClick={() => s.act({ t: 'autoDeploy' })}>Colocar todo</button> : <button className="btn" data-act="fin" onClick={() => s.endPhase()} title="E">Fin de fase</button>}
      </div>
    </>
  )
}
/** Consecuencias del movimiento, antes de confirmarlo: coste, blancos y quién podrá responder. */
function MoveFacts({ s, gh }: { s: Session; gh: NonNullable<Session['ghost']> }) {
  const th = gh.threats, name = (id: string) => s.state.units.find(u => u.id === id)?.name ?? '', best = th?.charge[0], n = th?.shoot.length ?? 0, all = n > 0 && th!.covered.length === n
  return (
    <ul className="facts" role="status" aria-label="Qué pasa si mueve aquí">
      <li><Icon n="regla" s={18} /><b>{gh.plan!.cost.toFixed(1)}″</b>{gh.plan!.runs ? 'corriendo' : 'avanzando'}</li>
      <li data-tone={gh.targets.length ? 'bien' : undefined} title={gh.targets.map(name).join(', ')}><Icon n="diana" s={18} /><b>{gh.targets.length}</b>{gh.targets.length === 1 ? 'objetivo a tiro' : 'objetivos a tiro'}</li>
      {th && <li data-tone={n ? (all ? 'medio' : 'mal') : 'bien'} title={th.shoot.map(name).join(', ')}><Icon n="ojo" s={18} />{n ? <><b>{n}</b>{n === 1 ? 'podrá dispararle' : 'podrán dispararle'}{all && ', a cubierto'}</> : 'Nadie podrá dispararle'}</li>}
      {best && <li data-tone={best.chance > 0.5 ? 'mal' : 'medio'} title={th!.charge.map(c => `${name(c.id)}: ${pct(c.chance)}`).join(', ')}><Icon n="aviso" s={18} /><b>{pct(best.chance)}</b>de que le carguen</li>}
    </ul>
  )
}
/** Objetivos de la unidad activa, del más rentable al menos. Sustituye a la tira de unidades mientras hay que elegir blanco. */
function Targets({ s, onPick }: { s: Session; onPick: (u: Unit) => void }) {
  return (
    <div className="targets" role="radiogroup" aria-label="Objetivos, del más rentable al menos">{s.ranked().slice(0, 9).map((t, i) => {
      const hp = t.unit.figures.reduce((n, f) => n + f.hp, 0), k = Math.min(1, t.dmg / hp)
      return <button key={t.unit.id} role="radio" aria-checked={t.unit.id === s.targetId} title={`Tecla ${i + 1}`} onClick={() => { const u = s.aimAt(i); if (u) onPick(u) }}><kbd>{i + 1}</kbd><b>{plain(t.unit.name)}</b><span>{t.chance !== undefined && <em>{pct(t.chance)} llegar</em>}{t.dmg < 1 ? 'menos de 1' : Math.round(t.dmg)} de daño</span><i style={{ width: `${k * 100}%` }} /></button>
    })}</div>
  )
}
const pct = (n: number) => `${Math.round(n * 100)} %`
function ForecastBox({ s, info }: { s: Session; info: TargetInfo }) {
  const { fc, unit: t } = info, single = t.figures.length === 1
  const range = (f: typeof fc) => (f.killsLow === f.killsHigh ? `${f.killsLow}` : `de ${f.killsLow} a ${f.killsHigh}`)
  return (
    <div className="forecast">
      <h3>Contra {t.name}</h3>
      <div className="fc-nums">
        {info.chance !== undefined && <p><b>{pct(info.chance)}</b>de llegar, a {info.need!.toFixed(1)}″</p>}
        <p><b>{fc.dmg.toFixed(1)}</b>de daño medio</p>
        {!single && <p><b>{range(fc)}</b>bajas probables</p>}
        <p><b>{pct(fc.wipe)}</b>de destruirla</p>
        {info.reply && <p><b>{info.reply.dmg.toFixed(1)}</b>de daño en respuesta</p>}
      </div>
      {info.kind === 'fuego' && <SplitFire s={s} t={t} />}
      <ul>{info.volley.groups.map((g, i) => <li key={i}><b>{g.count}× {g.weapon.name}</b> {g.auto ? 'impacta siempre' : `impacta a ${g.need}+`}, penetra a {g.penNeed}+{g.notes.length > 0 && <span> ({g.notes.join(', ')})</span>}</li>)}</ul>
      {ability(s.state, t, 'deflagra') && fc.wipe > 0.1 && <p className="fc-warn">Si cae, deflagra: d5 de daño a todo lo que haya a 6″.</p>}
    </div>
  )
}
/** Reparto de fuego: elige qué armas disparan ahora; el resto queda para otro objetivo. */
function SplitFire({ s, t }: { s: Session; t: Unit }) {
  const u = s.acting
  if (!u) return null
  const able = [...new Map(shootingVolley(s.state, u, t).groups.map(g => [g.weapon.id, g.weapon.name]))]
  if (able.length < 2) return null
  return <div className="split" role="group" aria-label="Armas que disparan">{able.map(([id, name]) => <button key={id} aria-pressed={!s.held.has(id)} onClick={() => s.toggleWeapon(id)}><Icon n={s.held.has(id) ? 'menos' : 'ok'} s={16} />{name}</button>)}</div>
}
function DiceTray({ s }: { s: Session }) {
  const [open, setOpen] = useState(true), name = (id: string) => s.state.units.find(u => u.id === id)!
  if (!open || (s.targetInfo() || s.ghost?.pinned || s.askEnd)) return null
  return (
    <div className="tray" role="status">
      <button className="icon-btn" aria-label="Cerrar dados" onClick={() => setOpen(false)}><Icon n="cerrar" s={18} /></button>
      {s.tray.map((e, i) => e.t === 'chargeRoll' ? <Charge key={i} e={e} title={`${name(e.unit).name} carga contra ${name(e.target).name}`} /> : <Volley key={i} e={e} a={name(e.unit)} t={name(e.target)} />)}
    </div>
  )
}
const Die = ({ v, ok, i, re }: { v: number; ok: boolean; i: number; re?: boolean }) => <i className="die" data-ok={ok} data-re={re} title={re ? 'Repetido' : undefined} style={{ animationDelay: `${Math.min(i * 18, 500)}ms` }}>{v}</i>
const Charge = ({ e, title }: { e: ChargeEvent; title: string }) => <section><h3>{title}</h3><div className="dice-row"><span>Carga</span><div><Die v={e.roll} ok={e.ok} i={0} /></div><b>{e.total}″ de {e.need.toFixed(1)}″: {e.ok ? 'llega' : 'no llega'}</b></div></section>
/** Una tirada: aciertos primero, con el resumen siempre a la vista. */
function DiceRow({ name, list }: { name: string; list: { v: number; ok: boolean; reroll?: boolean }[] }) {
  const ok = list.filter(h => h.ok).length, sorted = list.slice().sort((x, y) => Number(y.ok) - Number(x.ok) || y.v - x.v)
  return <div className="dice-row"><span>{name}</span><div>{sorted.slice(0, 40).map((h, i) => <Die key={i} v={h.v} ok={h.ok} re={h.reroll} i={i} />)}{list.length > 40 && <em>y {list.length - 40} más</em>}</div><b>{ok}<small> de {list.length}</small></b></div>
}
function Volley({ e, a, t }: { e: VolleyEvent; a: Unit; t: Unit }) {
  const sum = (f: (g: VolleyEvent['groups'][number]) => number) => e.groups.reduce((n, g) => n + f(g), 0), shots = sum(g => (g.auto ? g.pens.length : g.hits.length)), hits = sum(g => g.pens.length), pens = sum(g => g.pens.filter(p => p.ok).length)
  return (
    <section><h3><span className={`dot side-${a.owner}`} />{a.name} {e.kind === 'choque' ? 'golpea a' : e.kind === 'alerta' ? 'responde en alerta a' : 'dispara a'} {t.name}</h3>
      <ol className="funnel" aria-label="Resumen de la descarga">{([['Ataques', shots], ['Impactan', hits], ['Penetran', pens], ['Daño', e.damage]] as const).map(([n, v]) => <li key={n} data-zero={!v}><b>{v}</b>{n}</li>)}</ol>
      <p className="outcome" data-kill={e.kills > 0}>{e.destroyed ? `${t.name} queda destruida.` : e.damage ? `${e.damage} de daño${e.kills ? `, ${e.kills} ${e.kills === 1 ? 'baja' : 'bajas'}` : ''}.` : 'Sin daño.'}</p>
      {e.groups.map((g, i) => <div key={i} className="volley"><p>{g.count}× {g.weapon}</p>
        {!g.auto && <DiceRow name={`Impacto ${g.need}+`} list={g.hits} />}
        {g.pens.length > 0 && <DiceRow name={`Penetra ${g.penNeed}+`} list={g.pens} />}
      </div>)}
    </section>
  )
}
function Log({ s }: { s: Session }) {
  const end = useRef<HTMLDivElement>(null), log = s.state.log
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [log.length, s.state.logN])
  const rounds: [number, LogEntry[]][] = []
  for (const l of log) { if (rounds.at(-1)?.[0] !== l.round) rounds.push([l.round, []]); rounds.at(-1)![1].push(l) }
  return <div className="log">{rounds.map(([r, ls]) => <section key={r}><h3>{r === 0 ? 'Despliegue' : `Ronda ${r}`}</h3>{ls.map(l => <p key={l.n} data-tone={l.tone}><span className={`dot ${l.player === null ? '' : `side-${l.player}`}`} />{l.text}</p>)}</section>)}<div ref={end} /></div>
}
function Scoreboard({ s }: { s: Session }) {
  const g = s.state
  return (
    <div className="scoreboard">
      <TideTable tide={g.scenario.tide} now={g.round} />
      <h3>{word('Fuentes')}</h3>
      <ul>{g.fuentes.map(f => { const c = controller(g, f); return <li key={f.id}><span className={`dot ${c === null ? '' : `side-${c}`}`} />{f.name}<b>{f.value} PV</b><span>{c === null ? 'Sin dueño' : g.players[c].name}</span></li> })}</ul>
      <p className="hint">{g.scenario.desc}</p>
      {([0, 1] as const).map(p => <section key={p}><h3><span className={`dot side-${p}`} />{g.players[p].name}: {g.players[p].vp} PV</h3>
        {g.round > 0 && g.phase !== 'fin' && <p>Si la ronda acabase ahora sumaría {projectedScore(g, p)} PV.</p>}
        {g.players[p].mandates.map(m => { const d = MANDATES.find(x => x.id === m.id)!; return <p key={m.id}><b>{d.name}, {m.vp} de {MANDATE_CAP}.</b> {d.desc}</p> })}
      </section>)}
    </div>
  )
}
/** Tira de unidades propias: qué queda por actuar, de un vistazo. */
function Roster({ s, onPick }: { s: Session; onPick: (u: Unit) => void }) {
  const g = s.state, ready = new Set(s.pending.map(u => u.id)), own = g.units.filter(u => u.owner === g.active && u.figures.length)
  if (own.length < 2 || s.askEnd) return null
  return (
    <div className="roster-strip" role="group" aria-label="Tus unidades">{own.map(u => {
      const d = defOf(g, u), hp = u.figures.reduce((n, f) => n + f.hp, 0) / (u.startCount * d.hp), why = u.reserve ? 'en reserva' : isBroken(g, u) ? 'quebrada' : ready.has(u.id) ? 'lista' : 'ya no actúa'
      return <button key={u.id} data-ready={ready.has(u.id)} data-broken={isBroken(g, u)} aria-pressed={u.id === s.selectedId} title={`${u.name}: ${why}`} aria-label={`${u.name}, ${why}`} onClick={() => onPick(u)}><b>{initials(u.name)}</b><span>{u.reserve ? 'Res' : u.figures.length}</span><i style={{ width: `${hp * 100}%` }} /></button>
    })}</div>
  )
}
const initials = (n: string) => { const w = plain(n).replace(/[«»]/g, '').split(' ').filter(x => x.length > 2 || /\d/.test(x)); return w.slice(0, 3).map(x => (/^\d/.test(x) ? x : x[0].toUpperCase())).join('') }
/** Aviso breve al cambiar de fase o ronda; no bloquea la partida. */
function PhaseBanner({ s }: { s: Session }) {
  const g = s.state, key = `${g.round}-${g.phase}`, prev = useRef(key), [text, setText] = useState<[string, string] | null>(null)
  useEffect(() => {
    if (prev.current === key || g.phase === 'fin') return
    const newRound = prev.current.split('-')[0] !== String(g.round); prev.current = key
    const p = PHASES.find(x => x.id === g.phase); if (!p) return
    setText([newRound ? `Ronda ${g.round}` : p.name, newRound ? `${TIDE_NAME[tide(g)]}. Empieza ${g.players[g.initiative].name}` : p.hint])
    const t = setTimeout(() => setText(null), 1700); return () => clearTimeout(t)
  }, [key])
  return text && <div className="phase-banner" role="status" key={key}><b>{text[0]}</b><span>{text[1]}</span></div>
}
function SoundPanel() {
  const st = useStore(), v = st.settings
  return <div className="sound-panel"><button className="btn" aria-pressed={!v.sound} onClick={() => st.setSettings({ sound: !v.sound })}><Icon n={v.sound ? 'audio' : 'mudo'} />{v.sound ? 'Silenciar' : 'Activar sonido'}</button><label>Efectos<Slider label="Volumen de efectos" v={v.volume} set={volume => st.setSettings({ volume })} done={() => play('dice')} /></label><label>Música<Slider label="Volumen de la música" v={v.music} set={music => st.setSettings({ music })} /></label></div>
}
function Notice({ s }: { s: Session }) {
  const [shown, setShown] = useState<string | null>(null), n = s.notice
  useEffect(() => { if (!n) return; setShown(n.text); const t = setTimeout(() => setShown(null), 2600); return () => clearTimeout(t) }, [n?.n])
  return <div className="notice" role="alert" data-on={!!shown}>{shown}</div>
}
function Result({ s }: { s: Session }) {
  const g = s.state, [hide, setHide] = useState(false), w = g.winner
  if (hide) return <button className="btn primary result-back" onClick={() => setHide(false)}>Ver resultado</button>
  const wiped = g.log.some(l => l.text.includes('aniquilado'))
  return (
    <div className="result" role="dialog" aria-modal="true" aria-label="Resultado">
      <div className="result-card">
        <h2>{w === 'empate' || w === null ? 'Tablas' : `Victoria de ${g.players[w].name}`}</h2>
        <p>{wiped ? 'El rival se ha quedado sin unidades.' : w === 'empate' ? 'La marea no se decide por nadie.' : 'La marea vuelve, y encuentra dueño.'}</p>
        <table><thead><tr><th />{Array.from({ length: g.maxRounds }, (_, i) => <th key={i}>R{i + 1}</th>)}<th>Total</th></tr></thead><tbody>{([0, 1] as const).map(p => <tr key={p}><th><span className={`dot side-${p}`} />{g.players[p].name}</th>{Array.from({ length: g.maxRounds }, (_, i) => <td key={i}>{g.players[p].vpByRound[i] ?? '–'}</td>)}<td><b>{g.players[p].vp}</b></td></tr>)}</tbody></table>
        <div className="row-actions"><button className="btn" onClick={() => setHide(true)}>Ver el tablero</button><button className="btn" onClick={() => go('')}>Menú</button><button className="btn primary" onClick={() => go('jugar')}>Otra partida</button></div>
      </div>
    </div>
  )
}
