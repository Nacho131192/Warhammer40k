/** Perfil, estadísticas y fusión de datos. Funciones puras: ni red ni navegador. */
import type { ArmyList, GameState, PlayerId } from '../engine/types'

export type Result = 'victoria' | 'derrota' | 'empate' | 'local'
export interface MatchRecord {
  id: string; at: string; result: Result; vp: number; rivalVp: number; faction: string; army: string
  details: { rival: string; level: string | null; scenario: string; map: string; points: number; rounds: number; kills: number; colossi: number; lost: number; wiped: boolean }
}
export interface Profile { username: string; avatar: string; favorite: string | null; settings: Record<string, unknown>; updatedAt: string }
export interface CloudArmy { id: string; data: ArmyList | null; deleted: boolean; updatedAt: string }
export interface AccountData { profile: Profile; matches: MatchRecord[]; armies: CloudArmy[] }
export const EPOCH = '1970-01-01T00:00:00.000Z'
export const emptyData = (): AccountData => ({ profile: { username: 'Invitado', avatar: 'rosa-laton', favorite: null, settings: {}, updatedAt: EPOCH }, matches: [], armies: [] })

export const validName = (n: string) => { const s = n.trim(); return s.length >= 3 && s.length <= 24 }
/** Resume una partida terminada desde el lado de la persona. Entre dos personas no cuenta como victoria ni derrota. */
export function recordMatch(s: GameState, id: string, at: string): MatchRecord | null {
  if (s.phase !== 'fin') return null
  const humans = ([0, 1] as PlayerId[]).filter(p => !s.players[p].ai)
  if (!humans.length) return null
  const me = humans[0], foe = (1 - me) as PlayerId, dead = (p: PlayerId) => s.units.filter(u => u.owner === p && !u.figures.length)
  const colossus = (defId: string) => s.factions[s.players[foe].factionId].units.find(d => d.id === defId)?.tag === 'coloso'
  return {
    id, at, vp: s.players[me].vp, rivalVp: s.players[foe].vp, faction: s.players[me].factionId, army: (s.players[me].army?.name ?? '').replace(/ \(≈ [^)]*\)/g, '').slice(0, 80),
    result: humans.length === 2 ? 'local' : s.winner === 'empate' || s.winner === null ? 'empate' : s.winner === me ? 'victoria' : 'derrota',
    details: { rival: s.players[foe].factionId, level: s.players[foe].ai, scenario: s.scenario.id, map: s.map.id, points: s.players[me].army?.points ?? 0, rounds: s.round, kills: dead(foe).length, colossi: dead(foe).filter(u => colossus(u.defId)).length, lost: dead(me).length, wiped: s.units.filter(u => u.owner === foe).every(u => !u.figures.length) },
  }
}

export interface Stats { played: number; wins: number; losses: number; draws: number; rate: number; vp: number; streak: number; best: number; topFaction: string | null; topArmy: string | null; local: number }
const most = (xs: string[]) => { const n = new Map<string, number>(); xs.filter(Boolean).forEach(x => n.set(x, (n.get(x) ?? 0) + 1)); return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null }
export const byDate = (m: MatchRecord[]) => m.slice().sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
export function stats(all: MatchRecord[]): Stats {
  const m = byDate(all).filter(x => x.result !== 'local'), n = (r: Result) => m.filter(x => x.result === r).length
  let run = 0, best = 0
  for (const x of m) { run = x.result === 'victoria' ? run + 1 : 0; best = Math.max(best, run) }
  return { played: m.length, wins: n('victoria'), losses: n('derrota'), draws: n('empate'), rate: m.length ? n('victoria') / m.length : 0, vp: m.reduce((a, x) => a + x.vp, 0), streak: run, best, topFaction: most(all.map(x => x.faction)), topArmy: most(all.map(x => x.army)), local: all.length - m.length }
}

export interface Medal { id: string; name: string; desc: string; goal: number; have: number; at: string | null }
/** Las medallas se calculan del historial: no hay nada que sincronizar ni que pueda contradecirlo. */
export function medals(all: MatchRecord[]): Medal[] {
  const m = byDate(all), won = (x: MatchRecord) => x.result === 'victoria', own = ['dique', 'sal', 'coro', 'flota', 'faro', 'meridiano']
  const count = (id: string, name: string, desc: string, goal: number, value: (x: MatchRecord, soFar: MatchRecord[]) => number): Medal => {
    let have = 0, at: string | null = null
    m.forEach((x, i) => { have += value(x, m.slice(0, i)); if (!at && have >= goal) at = x.at })
    return { id, name, desc, goal, have: Math.min(goal, have), at }
  }
  let run = 0
  return [
    count('bautismo', 'Bautismo de barro', 'Termina tu primera partida.', 1, () => 1),
    count('primera', 'Primera fuente', 'Gana una partida contra la máquina.', 1, x => +won(x)),
    count('veterana', 'Pie de mar', 'Gana 10 partidas.', 10, x => +won(x)),
    count('racha', 'Viento en popa', 'Gana 3 partidas seguidas.', 1, x => { if (x.result === 'local') return 0; run = won(x) ? run + 1 : 0; return +(run === 3) }),
    count('dificil', 'Contra la corriente', 'Gana a la IA difícil.', 1, x => +(won(x) && x.details.level === 'dificil')),
    count('desguace', 'Desguace', 'Destruye 10 colosos.', 10, x => x.details.colossi),
    count('arrasar', 'Tierra quemada', 'Aniquila al ejército rival.', 1, x => +(won(x) && x.details.wiped)),
    count('intacta', 'Todos a bordo', 'Gana sin perder ninguna unidad.', 1, x => +(won(x) && x.details.lost === 0)),
    count('justa', 'Por una brazada', 'Gana por 2 PV o menos.', 1, x => +(won(x) && !x.details.wiped && x.vp - x.rivalVp <= 2)),
    count('cuatro', 'Cuatro mareas', 'Gana con cuatro potencias distintas.', 4, (x, soFar) => +(won(x) && own.includes(x.faction) && !soFar.some(y => won(y) && y.faction === x.faction))),
    count('caudal', 'Caudal', 'Suma 500 puntos de victoria.', 500, x => (x.result === 'local' ? 0 : x.vp)),
  ]
}

/** Une dos copias: partidas por identificador; perfil y listas, la versión más reciente. */
export function merge(a: AccountData, b: AccountData): AccountData {
  const newer = <T extends { updatedAt: string }>(x: T, y: T) => (Date.parse(y.updatedAt) > Date.parse(x.updatedAt) ? y : x)
  const matches = new Map(a.matches.map(m => [m.id, m])); for (const m of b.matches) if (!matches.has(m.id)) matches.set(m.id, m)
  const armies = new Map(a.armies.map(x => [x.id, x])); for (const x of b.armies) { const y = armies.get(x.id); armies.set(x.id, y ? newer(y, x) : x) }
  return { profile: newer(a.profile, b.profile), matches: byDate([...matches.values()]), armies: [...armies.values()] }
}
/** Lo que puede salir del equipo: nada que nombre facciones de paquetes privados. */
export function shareable(d: AccountData, publicFactions: string[]): AccountData {
  const ok = (id: string | null) => !!id && publicFactions.includes(id)
  const liveries = d.profile.settings.liveries
  return {
    profile: { ...d.profile, favorite: ok(d.profile.favorite) ? d.profile.favorite : null, settings: { ...d.profile.settings, ...(liveries && typeof liveries === 'object' ? { liveries: Object.fromEntries(Object.entries(liveries).filter(([k]) => ok(k))) } : {}) } },
    armies: d.armies.filter(a => a.deleted || ok(a.data?.factionId ?? null)),
    matches: d.matches.map(m => ({ ...m, faction: ok(m.faction) ? m.faction : 'privada', army: ok(m.faction) ? m.army : '', details: { ...m.details, rival: ok(m.details.rival) ? m.details.rival : 'privada', scenario: m.details.scenario } })),
  }
}
