import { describe, expect, it } from 'vitest'
import { Account, type KV } from '../src/account/account'
import type { AuthEvent, Backend } from '../src/account/backend'
import { type AccountData, emptyData, medals, merge, type MatchRecord, recordMatch, shareable, stats } from '../src/account/model'
import type { ArmyList } from '../src/engine/types'
import { scene, put } from './helpers'

const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString()
const match = (n: number, p: Partial<MatchRecord> = {}, d: Partial<MatchRecord['details']> = {}): MatchRecord => ({ id: `m${n}`, at: day(n), result: 'victoria', vp: 20, rivalVp: 10, faction: 'sal', army: 'A', ...p, details: { rival: 'dique', level: 'normal', scenario: 'fuentes', map: 'canal', points: 1000, rounds: 5, kills: 2, colossi: 0, lost: 1, wiped: false, ...d } })
const army = (id: string, f = 'sal'): ArmyList => ({ id, name: id, factionId: f, doctrineId: 'x', limit: 500, units: [] })
const memory = (): KV & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, get: k => m.get(k) ?? null, set: (k, v) => { m.set(k, v); return true }, del: k => { m.delete(k) } } }
function fake() {
  const db = new Map<string, AccountData>(); let auth: (e: AuthEvent) => void = () => {}; const ctl = { down: false, pushes: [] as AccountData[] }
  const b: Backend = {
    oauth: [], onAuth: f => { auth = f; return () => {} }, signIn: async () => {}, signUp: async () => false, signInWith: async () => {}, sendReset: async () => {}, setPassword: async () => {}, signOut: async () => auth({ user: null, recovery: false }), deleteAccount: async () => { db.clear(); auth({ user: null, recovery: false }) },
    pull: async id => { if (ctl.down) throw new Error('No hay conexión con el servidor.'); return structuredClone(db.get(id) ?? emptyData()) },
    push: async (id, d) => { ctl.pushes.push(d); db.set(id, merge(db.get(id) ?? emptyData(), structuredClone(d))) },
  }
  return { b, db, ctl, login: (id: string | null) => auth({ user: id ? { id, email: null } : null, recovery: false }) }
}
const wait = (ms = 15) => new Promise(r => setTimeout(r, ms))

describe('estadísticas y medallas', () => {
  it('cuenta resultados, racha y porcentaje; las partidas entre personas van aparte', () => {
    const s = stats([match(4), match(1), match(2, { result: 'derrota' }), match(3), match(5, { result: 'local', faction: 'coro' }), match(6, { result: 'empate', faction: 'coro' })])
    expect(s).toMatchObject({ played: 5, wins: 3, losses: 1, draws: 1, rate: 0.6, vp: 100, streak: 0, best: 2, topFaction: 'sal', local: 1 })
    expect(stats([]).rate).toBe(0)
  })
  it('las medallas llevan la fecha en que se ganaron', () => {
    const ms = medals([match(1), match(2), match(3, { faction: 'coro' }, { colossi: 12, lost: 0 }), match(4, { vp: 11 })]), get = (id: string) => ms.find(m => m.id === id)!
    expect(get('racha').at).toBe(day(3)); expect(get('desguace')).toMatchObject({ have: 10, at: day(3) }); expect(get('intacta').at).toBe(day(3)); expect(get('justa').at).toBe(day(4)); expect(get('cuatro')).toMatchObject({ have: 2, at: null })
  })
  it('resume una partida real y descarta las que juega sola la máquina', () => {
    const s = scene({ f: 'dique', units: [{ unitId: 'capataz', size: 1 }] }, { f: 'flota', units: [{ unitId: 'corbeta', size: 1 }] }); put(s, '0-0', 5, 5); s.units[1].figures = []
    s.players[1].ai = 'dificil'; expect(recordMatch(s, 'x', day(1))).toBeNull()
    s.phase = 'fin'; s.winner = 0
    expect(recordMatch(s, 'x', day(1))).toMatchObject({ result: 'victoria', details: { kills: 1, colossi: 1, lost: 0, wiped: true, level: 'dificil' } })
    s.players[0].ai = 'normal'; expect(recordMatch(s, 'x', day(1))).toBeNull()
    s.players[0].ai = s.players[1].ai = null; expect(recordMatch(s, 'x', day(1))?.result).toBe('local')
  })
})
describe('fusión y privacidad', () => {
  it('no duplica partidas, gana la lista más reciente y los borrados se propagan', () => {
    const a = emptyData(), b = emptyData(); a.matches = [match(1), match(2)]; b.matches = [match(2), match(3)]
    a.armies = [{ id: 'l', data: army('l'), deleted: false, updatedAt: day(1) }]; b.armies = [{ id: 'l', data: null, deleted: true, updatedAt: day(2) }]
    for (const m of [merge(a, b), merge(b, a)]) { expect(m.matches.map(x => x.id)).toEqual(['m1', 'm2', 'm3']); expect(m.armies[0].deleted).toBe(true) }
  })
  it('nada de un paquete privado sale del equipo', () => {
    const d = emptyData(); d.profile.favorite = 'secreta'; d.profile.settings = { liveries: { secreta: 'x', sal: 'luto' } }
    d.armies = [{ id: 'p', data: army('p', 'secreta'), deleted: false, updatedAt: day(1) }, { id: 'q', data: army('q'), deleted: false, updatedAt: day(1) }]; d.matches = [match(1, { faction: 'secreta', army: 'Lista secreta' }, { rival: 'secreta' })]
    expect(JSON.stringify(shareable(d, ['sal']))).not.toContain('secreta')
  })
})
describe('cuenta', () => {
  it('sin servidor funciona como invitado y recuerda los datos', () => {
    const kv = memory(), a = new Account(kv, null); a.setProfile({ username: 'Nerea' }); a.setArmy(army('uno'))
    const b = new Account(kv, null); expect(b.data.profile.username).toBe('Nerea'); expect(b.armies).toHaveLength(1); b.dropArmy('uno'); expect(new Account(kv, null).armies).toHaveLength(0)
  })
  it('migra lo del invitado solo cuando se pide, y llega a otro dispositivo', async () => {
    const f = fake(), kv = memory(), a = new Account(kv, f.b, undefined, 1); a.setArmy(army('mia')); f.login('u1'); await wait()
    expect(a.armies).toHaveLength(0); expect(a.guestHasData).toBe(true)
    a.adoptGuest(); await wait(30); expect(a.guestHasData).toBe(false); expect(a.sync).toBe('guardado')
    const other = new Account(memory(), f.b, undefined, 1); f.login('u1'); await wait(30); expect(other.armies.map(x => x.id)).toEqual(['mia'])
  })
  it('dos cuentas en el mismo equipo no se mezclan', async () => {
    const f = fake(), a = new Account(memory(), f.b, undefined, 1); f.login('u1'); await wait(); a.setArmy(army('de-u1')); await wait(30); f.login('u2'); await wait(30)
    expect(a.armies).toHaveLength(0); expect(JSON.stringify(f.db.get('u2') ?? '')).not.toContain('de-u1'); f.login('u1'); await wait(30); expect(a.armies).toHaveLength(1)
  })
  it('sin conexión conserva lo jugado y lo sube al volver', async () => {
    const f = fake(), a = new Account(memory(), f.b, undefined, 1); f.ctl.down = true; f.login('u1'); await wait(); a.setArmy(army('x')); await wait(30)
    expect(a.sync).toBe('sin-conexion'); expect(a.armies).toHaveLength(1); f.ctl.down = false; await a.syncNow(); expect(f.db.get('u1')!.armies).toHaveLength(1)
  })
  it('un dispositivo nuevo no pisa el perfil de la nube', async () => {
    const f = fake(), d = emptyData(); d.profile = { ...d.profile, username: 'Capitana', updatedAt: day(3) }; f.db.set('u1', d)
    const a = new Account(memory(), f.b, undefined, 1); f.login('u1'); await wait(30); expect(a.data.profile.username).toBe('Capitana'); expect(f.db.get('u1')!.profile.username).toBe('Capitana')
  })
})
