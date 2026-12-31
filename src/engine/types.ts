/** Modelo de datos del motor. Sin dependencias de interfaz. Distancias en pulgadas. */
export interface Vec { x: number; y: number }
export type PlayerId = 0 | 1
export type Phase = 'despliegue' | 'maniobra' | 'fuego' | 'choque' | 'fin'
export type Formation = 'grupo' | 'linea' | 'columna'
/** Un número fijo o una expresión: "d5", "d10", "d5+2", "2d5+1". */
export type DiceExpr = number | string

export type WeaponTraitKey =
  | 'rafaga' | 'explosiva' | 'pesada' | 'asalto' | 'perforante' | 'demoledora'
  | 'abrasadora' | 'indirecta' | 'supresora' | 'acoplada' | 'drenante'
export interface WeaponTrait { key: WeaponTraitKey; value?: number }
export interface Weapon {
  id: string; name: string; kind: 'fuego' | 'choque'
  range: number; attacks: DiceExpr; aim: number; pen: number; dmg: DiceExpr
  traits: WeaponTrait[]
}

/** Modificadores acumulables. Los usan rasgos, doctrinas y órdenes. */
export interface Effects {
  aim?: number; meleeAim?: number; pen?: number; meleePen?: number; armor?: number
  move?: number; run?: number; charge?: number; meleeAttacks?: number; dmgReduction?: number
  rally?: number; enemyRally?: number; healTide?: number; focusAim?: number
  cover?: boolean; farCover?: boolean; rerollOnes?: boolean; runAndShoot?: boolean
}
export type Condition = 'siempre' | 'quieta' | 'corriendo' | 'marea' | 'enFuente' | 'cargando' | 'coloso'
export interface Passive { when: Condition; effects: Effects }

export type AbilityKey =
  | 'anfibio' | 'volador' | 'sigiloso' | 'emboscada' | 'inquebrantable' | 'regenera'
  | 'guia' | 'azote' | 'sereno' | 'medico' | 'embestida' | 'parapeto' | 'deflagra' | 'veloz'
export interface Ability { key: AbilityKey; value?: number }

export type UnitTag = 'lider' | 'infanteria' | 'montada' | 'coloso'
export interface LoadoutOption {
  id: string; name: string; points: number
  weapons: string[]
  /** Cuántas figuras de cada cinco la llevan; sin valor, toda la unidad. */
  perFive?: number
  /** true: sustituye el armamento base de esas figuras; si no, se añade. */
  replaces?: boolean
}
export interface UnitDef {
  id: string; name: string; tag: UnitTag; blurb: string
  move: number; armor: number; hp: number; temple: number; presence: number; radius: number
  weapons: string[]; abilities: Ability[]
  sizes: { count: number; points: number }[]
  options: LoadoutOption[]
}
export interface OrderDef {
  id: string; name: string; cost: number; desc: string
  phases: Phase[]; effects?: Effects
  clearPressure?: boolean; heal?: number; alert?: boolean
}
export interface Doctrine { id: string; name: string; desc: string; passives: Passive[] }
export interface Faction {
  id: string; name: string; motto: string; blurb: string; style: string
  glyph: 'muro' | 'vela' | 'coral' | 'ancla' | 'faro' | 'meridiano' | 'rosa'
  trait: { name: string; desc: string; passives: Passive[] }
  doctrines: Doctrine[]; orders: OrderDef[]
  weapons: Weapon[]; units: UnitDef[]
}

export interface ArmyEntry { unitId: string; size: number; optionId?: string }
export interface ArmyList {
  id: string; name: string; factionId: string; doctrineId: string; limit: number; units: ArmyEntry[]
}

export type TerrainKind = 'roca' | 'pecio' | 'coral' | 'espigon' | 'canal'
export interface Terrain { id: string; kind: TerrainKind; poly: Vec[] }
export interface Fuente { id: string; name: string; pos: Vec; value: number; nearSide: PlayerId | null }
export interface GameMap { id: string; name: string; w: number; h: number; deploy: number; terrain: Terrain[] }

export type MandateId = 'caza' | 'capitan' | 'sondeo' | 'baluarte' | 'incursion' | 'colosos'
export interface Mandate { id: MandateId; name: string; desc: string }
export interface ScenarioDef {
  id: string; name: string; desc: string; tide: number[]; moreBonus: number
  fuentes: { name: string; x: number; y: number; value: number }[]
  /** PV extra por controlar una fuente del lado enemigo. */
  raidBonus: number
}

export interface Figure { id: number; pos: Vec; hp: number; weapons: string[] }
export interface Unit {
  id: string; owner: PlayerId; defId: string; name: string
  figures: Figure[]; startCount: number; pressure: number; deployed: boolean
  moved: boolean; ran: boolean; still: boolean; retreated: boolean
  fired: boolean; charged: boolean; fought: boolean; shotAt: boolean
  alert: boolean; orderId: string | null; effects: Effects
  /** Fuera de la mesa, a la espera de entrar. */
  reserve: boolean
  /** Ha entrado desde la reserva esta ronda: no puede cargar. */
  arrived: boolean
  /** Armas ya disparadas en esta activación (reparto de fuego). */
  spent: string[]
}
export interface PlayerState {
  name: string; ai: null | 'facil' | 'normal' | 'dificil'
  factionId: string; doctrineId: string; vp: number; command: number
  mandates: { id: MandateId; vp: number }[]
  /** Lista usada; solo informativo. */
  army?: { name: string; points: number }
  killsThisRound: number; colossiThisRound: number; vpByRound: number[]
}
export interface LogEntry { n: number; round: number; phase: Phase; player: PlayerId | null; text: string; tone: 'info' | 'dado' | 'baja' | 'pv' | 'orden' }
export interface GameState {
  version: 2
  factions: Record<string, Faction>
  map: GameMap; scenario: ScenarioDef; fuentes: Fuente[]
  rng: number; round: number; maxRounds: number; phase: Phase; active: PlayerId; initiative: PlayerId
  units: Unit[]; players: [PlayerState, PlayerState]
  passed: [boolean, boolean]
  /** Unidad que ha disparado parte de sus armas y aún conserva la activación. */
  focus: string | null
  log: LogEntry[]; logN: number; winner: PlayerId | 'empate' | null
}

export type Action =
  | { t: 'deploy'; unit: string; at: Vec; formation: Formation }
  | { t: 'autoDeploy'; one?: boolean }
  | { t: 'reserve'; unit: string }
  | { t: 'order'; unit: string; order: string }
  | { t: 'move'; unit: string; to: Vec; formation: Formation }
  | { t: 'hold'; unit: string }
  /** `weapons` limita la descarga a esas armas; las demás pueden disparar a otro objetivo. */
  | { t: 'shoot'; unit: string; target: string; weapons?: string[] }
  | { t: 'charge'; unit: string; target: string }
  | { t: 'fight'; unit: string; target: string }
  | { t: 'endPhase' }

export interface GroupResult {
  weapon: string; count: number; need: number; penNeed: number; auto: boolean
  hits: { v: number; ok: boolean; reroll?: boolean }[]
  pens: { v: number; ok: boolean }[]
  dmg: number[]
}
export type GameEvent =
  | { t: 'move'; unit: string; path: Vec[] }
  | { t: 'arrive'; unit: string }
  | { t: 'volley'; unit: string; target: string; kind: 'fuego' | 'choque' | 'alerta'; groups: GroupResult[]; damage: number; kills: number; destroyed: boolean }
  | { t: 'chargeRoll'; unit: string; target: string; roll: number; total: number; need: number; ok: boolean }
  | { t: 'order'; unit: string; order: string }
  | { t: 'round'; round: number; tide: number }
  | { t: 'phase'; phase: Phase }
  | { t: 'score'; player: PlayerId; vp: number }
  | { t: 'end' }
