/**
 * Tutorial: lecciones cortas sobre una partida real. Cada acción pasa por el mismo motor que una partida normal;
 * aquí solo se decide qué toca ahora, qué se señala y cuándo se da por aprendido.
 */
import { applyAction, createGame, type Setup } from '../engine/game'
import { dist } from '../engine/geometry'
import { placeFormation } from '../engine/movement'
import { center, getUnit } from '../engine/query'
import type { Action, Faction, GameEvent, GameMap, GameState, Phase, Unit, Vec } from '../engine/types'
import { BUILTIN } from '../data/factions'
import { SCENARIOS } from '../data/maps'
import { play } from './audio'
import { Session } from './session'

const box = (x: number, y: number, w: number, h: number): Vec[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }]
const round = (x: number, y: number, rx: number, ry: number, n = 9): Vec[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = 0.9 + 0.1 * Math.sin(i * 2.4); return { x: x + Math.cos(a) * rx * k, y: y + Math.sin(a) * ry * k } })
export const TUTORIAL_MAP: GameMap = {
  id: 'tutorial', name: 'Campo de prácticas', w: 44, h: 30, deploy: 9,
  terrain: [{ id: 'coral', kind: 'coral', poly: round(14.2, 20, 4.1, 3.9) }, { id: 'coral2', kind: 'coral', poly: round(30.5, 22.5, 3, 2.7) }, { id: 'roca', kind: 'roca', poly: round(28.5, 8.3, 2.8, 4, 8) }, { id: 'espigon', kind: 'espigon', poly: box(18.4, 3, 1, 5) }],
}
/** Jugador: Capataz, Cuadrilla y Escuderos del Dique. Enfrente, dos grupos de Segadoras. */
export const BOSS = '0-0', CREW = '0-1', SHIELDS = '0-2', FOE = '1-0', FOE2 = '1-1'
/** x, y y, si acaso, la unidad con la que empieza trabada: se acerca desde la derecha hasta tocarla. */
type Place = Partial<Record<string, [number, number, string?]>>
function scene(phase: Phase, at: Place, edit: (s: GameState) => void = () => {}): GameState {
  const factions = Object.fromEntries(BUILTIN.filter(f => f.id === 'dique' || f.id === 'sal').map(f => [f.id, f])) as Record<string, Faction>
  const setup: Setup = {
    seed: 11, map: TUTORIAL_MAP, scenario: SCENARIOS[0], factions,
    players: [
      { name: 'Tú', ai: null, mandates: ['baluarte', 'caza'], army: { id: 't0', name: 'Aprendices', factionId: 'dique', doctrineId: 'avanzada', limit: 400, units: [{ unitId: 'capataz', size: 1 }, { unitId: 'cuadrilla', size: 10 }, { unitId: 'escuderos', size: 5, optionId: 'maza' }] } },
      { name: 'Instructora', ai: 'facil', mandates: ['sondeo', 'caza'], army: { id: 't1', name: 'Rival de prácticas', factionId: 'sal', doctrineId: 'filo', limit: 400, units: [{ unitId: 'segadoras', size: 10 }, { unitId: 'segadoras', size: 10 }] } },
    ],
  }
  const s = createGame(setup); s.log = []; s.active = s.initiative = 0
  for (const u of s.units) {
    const p = at[u.id]; if (!p) continue
    let spots: Vec[] | null = null
    for (let x = p[0]; !spots && x < p[0] + (p[2] ? 7 : 0.1); x += 0.1) spots = placeFormation(s, u, { x, y: p[1] }, 'grupo', { x: u.owner ? -1 : 1, y: 0 }, { chargeTarget: p[2] })
    if (!spots) throw new Error(`Lección mal colocada: ${u.id}`)
    u.figures.forEach((f, i) => { f.pos = { ...spots[i] } }); u.deployed = true
  }
  if (phase !== 'despliegue') { s.round = 1; s.phase = phase; s.players[0].command = 3; s.players[1].command = 2 }
  edit(s); return s
}
/** Busca una tirada que enseñe lo que toca. Es una partida del motor con otra semilla, no un resultado falso. */
function seeded(s: GameState, a: Action, good: (ev: GameEvent[], r: GameState) => boolean): GameState {
  for (let i = 1; i < 400; i++) { const t = { ...s, rng: i * 7919 }, r = applyAction(t, a); if (good(r.events, r.state)) return t }
  return s
}
const unitOf = (s: Session, id: string) => getUnit(s.state, id) as Unit
const near = (s: GameState, id: string): { pos: Vec; r: number }[] => { const u = getUnit(s, id); return u && u.figures.length && u.deployed ? [{ pos: center(u), r: Math.max(2.2, ...u.figures.map(f => dist(f.pos, center(u)) + 1)) }] : [] }

export interface Step {
  id: string; chapter: string; title: string; text: string
  /** Lo que se dice si tarda o se equivoca. */
  hint?: string
  /** Partida con la que empieza la lección. Sin ella, continúa la anterior. */
  start?: () => GameState
  select?: string
  /** Elemento de la interfaz que se señala. */
  focus?: string
  marks?: (s: GameState) => { pos: Vec; r: number }[]
  /** Motivo por el que una acción no toca ahora. */
  gate?: (a: Action, s: GameState) => string | null
  /** Sin esta función, el paso es de lectura y avanza con «Continuar». */
  done?: (t: Tutorial) => boolean
  /** Hace el paso por el jugador, con acciones legales. También lo usan las pruebas. */
  solve?: (t: Tutorial) => void
  /** Necesita el tablero 3D. */
  only3d?: boolean
}
const GOAL: Vec = { x: 15.4, y: 14 }, REEF: Vec = { x: 14, y: 20 }, ZONE: Vec = { x: 5, y: 12 }
const moving = (edit?: (s: GameState) => void) => scene('maniobra', { [BOSS]: [7, 10], [CREW]: [10, 14], [SHIELDS]: [9, 22], [FOE]: [33, 15.5], [FOE2]: [34, 6.6] }, edit)
const firing = () => scene('fuego', { [BOSS]: [13.5, 12], [CREW]: [16, 15], [SHIELDS]: [12, 22], [FOE]: [30, 14], [FOE2]: [30.5, 22.5] })
const charging = () => scene('choque', { [BOSS]: [12, 10], [CREW]: [12, 15], [SHIELDS]: [18, 20], [FOE]: [24.5, 20], [FOE2]: [36, 8] }, s => { getUnit(s, CREW)!.fought = true })
const fighting = () => scene('choque', { [BOSS]: [12, 10], [CREW]: [19, 14], [FOE2]: [20, 14, CREW], [SHIELDS]: [10, 22], [FOE]: [36, 20] }, s => { getUnit(s, FOE)!.fought = true })
const scoring = () => scene('choque', { [BOSS]: [8.8, 11.5], [CREW]: [21, 15], [SHIELDS]: [20.5, 24.5], [FOE]: [35, 18.5], [FOE2]: [36, 8] }, s => { for (const u of s.units) u.fought = true; getUnit(s, BOSS)!.fought = false })
const only = (t: Action['t'], unit: string, why: string) => (a: Action) => (a.t === t && (!('unit' in a) || a.unit === unit) ? null : why)

export const STEPS: Step[] = [
  { id: 'hola', chapter: 'Bienvenida', title: 'Una batalla en diez minutos', start: () => moving(), focus: '.round',
    text: 'Mandas a la Compañía del Dique. Gana quien suma más puntos de victoria (PV) en cinco rondas. Cada ronda tiene tres fases, arriba en el centro: Maniobra, Fuego y Choque. En cada una, los bandos activan una unidad por turnos.' },
  { id: 'camara', chapter: 'Bienvenida', title: 'Mira a tu alrededor', text: 'Mueve la cámara: arrastra el suelo para desplazarte y usa la rueda, o dos dedos, para acercarte. Con el botón derecho, o girando dos dedos, das la vuelta a la mesa.', hint: 'También valen las flechas del teclado, + y −. Con F vuelves a ver todo el tablero.',
    done: t => t.flags.has('camara'), solve: t => t.notify('camara') },
  { id: 'elegir', chapter: 'Bienvenida', title: 'Elige una unidad', text: 'Toca la Cuadrilla de Remachadores. A su alrededor aparece hasta dónde llega: la línea continua es avanzar; la discontinua, correr.', hint: 'Es el grupo de diez figuras marcado con un aro. También puedes tocarla en la tira de abajo.',
    marks: s => near(s, CREW), done: t => t.session.selectedId === CREW, solve: t => t.session.select(CREW) },

  { id: 'desplegar', chapter: 'Despliegue', title: 'Coloca tus tropas', start: () => scene('despliegue', { [FOE]: [38, 11], [FOE2]: [38, 20] }), select: CREW, marks: () => [{ pos: ZONE, r: 3.4 }],
    text: 'Antes de empezar, cada bando despliega en su franja. Toca dentro del círculo para ver cómo queda la Cuadrilla y pulsa «Desplegar aquí».', hint: 'La unidad entera tiene que caber en la franja de color. Un segundo toque en el mismo sitio también confirma.',
    gate: a => (a.t === 'deploy' && a.unit === CREW ? null : 'Coloca primero la Cuadrilla de Remachadores'), done: t => unitOf(t.session, CREW).deployed,
    solve: t => { t.session.select(CREW); t.session.preview(ZONE, true); t.session.confirm() } },
  { id: 'resto', chapter: 'Despliegue', title: 'El resto, de una vez', text: 'Pulsa «Colocar todo» para que el juego reparta las unidades que faltan. En una partida puedes dejar hasta la mitad en reserva: entran en las rondas 2 y 3 por tus bordes, y ese turno no cargan.', hint: 'El botón está abajo, en la barra de acciones.', focus: '[data-act=colocar]',
    gate: a => (a.t === 'autoDeploy' || a.t === 'deploy' ? null : 'Termina de desplegar'), done: t => t.session.state.units.filter(u => u.owner === 0).every(u => u.deployed), solve: t => t.session.act({ t: 'autoDeploy' }) },

  { id: 'medir', chapter: 'Maniobra', title: 'Mide antes de mover', start: () => moving(), select: CREW, focus: '[data-tool=medir]', marks: s => near(s, FOE),
    text: 'Todo se mide en pulgadas (″) y medir es gratis. Pulsa la regla y arrastra desde tu Cuadrilla hasta las Segadoras.', hint: 'También con la tecla M. Arrastra de una unidad a la otra; la distancia aparece sobre la línea.',
    done: t => { const m = t.session.measure; return !!m && dist(m.a, m.b) > 8 }, solve: t => { t.session.measuring = true; t.session.setMeasure({ a: center(unitOf(t.session, CREW)), b: center(unitOf(t.session, FOE)) }) } },
  { id: 'mover', chapter: 'Maniobra', title: 'Avanza', select: CREW, marks: () => [{ pos: GOAL, r: 1.8 }], start: () => moving(),
    text: 'Toca el círculo para ver la silueta de la unidad en su destino. Abajo sale cuánto se mueve, a quién podrá disparar y quién podrá dispararle a ella. Si te convence, pulsa «Avanzar».', hint: 'Avanzar llega a 6″. Si corres, llegas a 10″, pero esa ronda no disparas ni cargas.',
    gate: (a, s) => (a.t !== 'move' || a.unit !== CREW ? 'Mueve la Cuadrilla de Remachadores' : dist(a.to, GOAL) > 2.6 ? 'Lleva la Cuadrilla hasta el círculo' : a.t === 'move' && dist(a.to, center(getUnit(s, CREW)!)) < 1 ? 'Más cerca del círculo' : null),
    done: t => unitOf(t.session, CREW).moved, solve: t => { t.session.select(CREW); t.session.preview(GOAL, true); t.session.confirm() } },
  { id: 'deshacer', chapter: 'Maniobra', title: 'Equivócate sin miedo', text: 'Pulsa «Deshacer». Puedes volver atrás tantas veces como quieras mientras no se hayan tirado dados.', hint: 'Está en la barra de abajo. También con la tecla Z.', focus: '[data-act=deshacer]',
    gate: () => 'Ahora prueba a deshacer', done: t => !unitOf(t.session, CREW).moved, solve: t => t.session.undo() },
  { id: 'cobertura', chapter: 'Maniobra', title: 'Ponte a cubierto', select: CREW, marks: () => [{ pos: REEF, r: 1.8 }], start: () => scene('maniobra', { [BOSS]: [7, 10], [CREW]: [10.2, 19.6], [SHIELDS]: [8, 25.5], [FOE]: [33, 15.5], [FOE2]: [34, 6.6] }),
    text: 'El coral da cobertura: a quien está dentro o detrás le disparan con −1 a impactar, aunque cuesta más cruzarlo. Lleva la Cuadrilla al coral.', hint: 'Toca el círculo marcado dentro del coral y confirma.',
    gate: a => (a.t !== 'move' || a.unit !== CREW ? 'Mueve la Cuadrilla de Remachadores' : dist(a.to, REEF) > 2.6 ? 'Llévala hasta el coral marcado' : null), done: t => unitOf(t.session, CREW).moved, solve: t => { t.session.select(CREW); t.session.preview(REEF, true); t.session.confirm() } },
  { id: 'mantener', chapter: 'Maniobra', title: 'Quedarse también es mover', select: SHIELDS, marks: s => near(s, SHIELDS), start: () => moving(), focus: '[data-act=mantener]',
    text: 'Elige a los Escuderos y pulsa «Mantener». Quien no se mueve activa ventajas: el Dique gana +1 de blindaje y los Escuderos cuentan como a cubierto.', hint: 'Toca a los Escuderos, el grupo de cinco con escudos grandes, y luego el botón «Mantener» (tecla H).',
    gate: only('hold', SHIELDS, 'Esta vez, que los Escuderos mantengan la posición'), done: t => unitOf(t.session, SHIELDS).still, solve: t => { t.session.select(SHIELDS); t.session.hold() } },

  { id: 'vision', chapter: 'Línea de visión', title: '¿Qué ve tu unidad?', select: CREW, start: () => moving(), focus: '[data-tool=vision]', marks: s => near(s, FOE2),
    text: 'Pulsa el ojo para pintar lo que ve la Cuadrilla. Verde, despejado; naranja, a cubierto; oscuro, oculto. La roca tapa del todo a las Segadoras de detrás: no se les puede disparar.', hint: 'También con la tecla L.', done: t => t.flags.has('vision'), solve: t => t.notify('vision') },
  { id: 'ojos', chapter: 'Línea de visión', title: 'Ponte en su lugar', select: CREW, only3d: true, focus: '[data-tool=ojos]', text: 'Pulsa el visor para mirar desde los ojos de la unidad. La retícula da la distancia y marca a cada enemigo como despejado, a cubierto u oculto.', hint: 'También con la tecla O. Arrastra para girar la cabeza.', done: t => t.flags.has('ojos'), solve: t => t.notify('ojos') },
  { id: 'volver', chapter: 'Línea de visión', title: 'Vuelve a la mesa', only3d: true, focus: '.eyes-exit', text: 'Mira a tu alrededor y, cuando quieras, pulsa «Vista táctica».', hint: 'También con Esc.', done: t => t.flags.has('mesa'), solve: t => t.notify('mesa') },

  { id: 'orden', chapter: 'Fuego', title: 'Da una orden', select: CREW, start: firing, focus: '.orders',
    text: 'Ganas puntos de mando (PM) cada ronda y los gastas en órdenes. En la ficha de la Cuadrilla, da «Segunda lectura» por 1 PM: repetirá los unos al impactar.', hint: 'En el móvil, toca primero el nombre de la unidad para abrir su ficha. Cada unidad recibe una orden por ronda como mucho.',
    gate: a => (a.t === 'order' && a.unit === CREW ? null : 'Da primero una orden a la Cuadrilla'), done: t => !!unitOf(t.session, CREW).orderId, solve: t => t.session.act({ t: 'order', unit: CREW, order: 'lectura' }) },
  { id: 'comparar', chapter: 'Fuego', title: 'Compara objetivos', select: CREW, marks: s => near(s, FOE2), focus: '.targets',
    text: 'Abajo tienes los objetivos, del más rentable al menos. Elige las Segadoras 2, que están en el coral, y mira la previsión: la cobertura les sube la tirada para impactar.', hint: 'Toca la unidad en el tablero o en la lista. Con las teclas 1 y 2 también cambias de objetivo.',
    gate: () => 'Todavía no dispares: elige las Segadoras 2 y mira la previsión', done: t => t.session.targetId === FOE2, solve: t => { t.session.targetId = FOE2; t.session.select(CREW) } },
  { id: 'disparar', chapter: 'Fuego', title: 'Dispara', select: CREW, marks: s => near(s, FOE),
    text: 'Las otras están al descubierto: mejor blanco. Elígelas y pulsa «Disparar».', hint: 'Toca las Segadoras 1 y confirma con el botón, con Intro o con un segundo toque.',
    gate: a => (a.t === 'shoot' && a.unit === CREW && a.target === FOE ? null : 'Dispara a las que están al descubierto, las Segadoras 1'), done: t => t.events.some(e => e.t === 'volley' && e.target === FOE), solve: t => { t.session.targetId = FOE; t.session.select(CREW); t.session.targetId = FOE; t.session.confirm() } },
  { id: 'dados', chapter: 'Fuego', title: 'Lee los dados', focus: '.tray',
    text: 'Cada ataque tira un dado de diez para impactar y otro para penetrar el blindaje. El 1 siempre falla y el 10 siempre acierta. Ser impactada da presión: si iguala el temple de la unidad, queda quebrada y deja de controlar fuentes.' },

  { id: 'cargar', chapter: 'Choque', title: '¡A la carga!', select: SHIELDS, start: () => seeded(charging(), { t: 'charge', unit: SHIELDS, target: FOE }, (ev, r) => ev.some(e => e.t === 'chargeRoll' && e.ok) && !!getUnit(r, SHIELDS)!.figures.length && !!getUnit(r, FOE)!.figures.length), marks: s => near(s, FOE),
    text: 'Una carga llega si 3 más un dado de diez iguala la distancia. El porcentaje sobre el enemigo es tu opción de llegar. Elige las Segadoras y pulsa «Cargar».', hint: 'Si la carga falla, la unidad no se mueve. No se puede cargar después de correr.',
    gate: a => (a.t === 'charge' && a.unit === SHIELDS && a.target === FOE ? null : 'Carga con los Escuderos contra las Segadoras marcadas'), done: t => t.events.some(e => e.t === 'chargeRoll' && e.ok), solve: t => { t.session.select(SHIELDS); t.session.targetId = FOE; t.session.confirm() } },
  { id: 'luchar', chapter: 'Choque', title: 'Cuerpo a cuerpo', select: CREW, start: fighting, marks: s => near(s, FOE2),
    text: 'La Cuadrilla ya está en contacto. Golpea primero quien se activa y luego responde el rival, si no ha luchado en esta fase. Elige a las Segadoras y pulsa «Luchar».', hint: 'La previsión enseña también el daño que recibirás en respuesta.',
    gate: a => (a.t === 'fight' && a.unit === CREW ? null : 'Lucha con la Cuadrilla'), done: t => t.events.some(e => e.t === 'volley' && e.kind === 'choque'), solve: t => { t.session.select(CREW); t.session.targetId = FOE2; t.session.confirm() } },

  { id: 'puntuar', chapter: 'Victoria', title: 'Las fuentes dan la victoria', start: scoring, focus: '[data-act=fin]', marks: s => s.fuentes.filter(f => f.pos.x < 24).map(f => ({ pos: f.pos, r: 3 })),
    text: 'Controla una fuente quien suma más presencia a 3″ de ella. Ahora tienes tres. Pulsa «Fin de fase» para cerrar la ronda y cobrar los PV.', hint: 'Si quedan unidades sin actuar, el juego avisa. Confirma con «Terminar igualmente».',
    gate: a => (a.t === 'endPhase' ? null : 'Cierra la ronda con «Fin de fase»'), done: t => t.events.some(e => e.t === 'score' && e.player === 0), solve: t => t.session.endPhase(true) },
  { id: 'marcador', chapter: 'Victoria', title: 'Tu marcador', focus: '.score.side-0', text: 'Sumas 2 PV por fuente, 2 más por tener la mayoría y lo que den tus dos encargos secretos. Toca el marcador cuando quieras ver el detalle y cuánto sumarías si la ronda acabase ya.' },
  { id: 'marea', chapter: 'Victoria', title: 'Vigila la marea', focus: '.tide', text: 'La marea sube y baja según el escenario. Con pleamar, los canales frenan el triple y quien empieza dentro recibe presión. La flecha avisa de lo que viene en la ronda siguiente.' },
  { id: 'fin', chapter: 'Victoria', title: 'Ya sabes jugar', text: 'Pulsa el signo de interrogación en cualquier partida para ver los controles o repetir una lección. Las reglas completas están en el menú. ¿Jugamos una de verdad?' },
]
export const CHAPTERS = [...new Set(STEPS.map(s => s.chapter))]

export class Tutorial {
  readonly session: Session
  i = 0; passed = false; hinting = false; flags = new Set<string>(); events: GameEvent[] = []; flat = false; version = 0
  /** Se llama al alcanzar un paso, para recordar el avance. */
  onStep: (i: number) => void = () => {}
  private subs = new Set<() => void>(); private timers: ReturnType<typeof setTimeout>[] = []; private busy = false
  constructor(from = 0, private delay = 1100) {
    this.session = new Session(scene('maniobra', { [BOSS]: [7, 10], [CREW]: [10, 14], [SHIELDS]: [9, 22], [FOE]: [33, 15.5], [FOE2]: [34, 6.6] }))
    const s = this.session; s.persist = false
    // La rival de prácticas cede el turno: el ritmo lo marca quien aprende.
    s.brain = g => (g.phase === 'despliegue' ? { t: 'autoDeploy' } : { t: 'endPhase' })
    s.gate = a => this.check(a)
    s.onFx(ev => { this.events.push(...ev) }); s.subscribe(() => this.look())
    this.begin(Math.max(0, Math.min(STEPS.length - 1, from)))
  }
  get step() { return STEPS[this.i] }
  get reading() { return !this.step.done }
  get last() { return this.i === STEPS.length - 1 }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = () => this.version
  private bump() { this.version++; this.subs.forEach(f => f()) }
  private check(a: Action): string | null {
    if (this.passed) return 'Un momento: viene el siguiente paso'
    if (this.reading) return 'Lee este paso y pulsa «Continuar»'
    const why = this.step.gate ? this.step.gate(a, this.session.state) : 'Ahora no hace falta: sigue el paso del tutorial'
    if (why) { this.hinting = true; this.bump() }
    return why
  }
  /** Empieza un paso. Si no trae partida propia y se llega de un salto, recupera la de la lección. */
  begin(i: number, jumped = true) {
    this.timers.forEach(clearTimeout); this.timers = []
    while (STEPS[i]?.only3d && this.flat) i++
    this.i = Math.min(i, STEPS.length - 1); this.passed = this.hinting = false; this.flags.clear(); this.events = []; this.busy = true
    const st = this.step
    if (st.start) this.session.load(st.start(), st.select ?? null)
    else if (jumped) this.rebuild()
    else if (st.select) this.session.select(st.select)
    this.busy = false; this.onStep(this.i); this.bump()
    if (st.hint) this.timers.push(setTimeout(() => { if (!this.passed) { this.hinting = true; this.bump() } }, 16_000))
  }
  /** Rehace los pasos anteriores de la lección con acciones legales hasta llegar al actual. */
  private rebuild() {
    let k = this.i; while (k > 0 && !STEPS[k].start) k--
    const goal = this.i; if (STEPS[k].start) this.session.load(STEPS[k].start!(), STEPS[k].select ?? null)
    for (; k < goal; k++) { this.i = k; STEPS[k].solve?.(this) }
    this.i = goal; this.flags.clear(); this.events = []; if (this.step.select) this.session.select(this.step.select)
  }
  /** La interfaz avisa de lo que el motor no ve: cámara, visión y vista subjetiva. */
  notify(flag: string) { if (this.flags.has(flag)) return; this.flags.add(flag); this.look() }
  private look() {
    if (this.busy || this.passed || !this.step.done?.(this)) return
    this.passed = true; play('step'); this.bump(); this.timers.push(setTimeout(() => this.next(), this.events.some(e => e.t === 'volley') ? this.delay + 1600 : this.delay))
  }
  next() { if (!this.last) this.begin(this.i + 1, false) }
  back() { if (this.i) this.begin(this.i - 1) }
  /** Salta el paso: lo resuelve el juego si hace falta para el siguiente. */
  skip() { if (this.passed || this.last) return; const n = this.i + 1; this.begin(n) }
  restart() { this.begin(this.i) }
  chapter(name: string) { this.begin(STEPS.findIndex(s => s.chapter === name)) }
  hint() { this.hinting = true; this.bump() }
  stop() { this.timers.forEach(clearTimeout); this.timers = []; this.session.stop() }
}
