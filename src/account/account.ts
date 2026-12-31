/** Estado de la cuenta. Todo funciona sin conexión; la nube es una copia que se fusiona cuando puede. */
import { BUILTIN } from '../data/factions'
import type { ArmyList, GameState } from '../engine/types'
import type { Backend, User } from './backend'
import { type AccountData, emptyData, EPOCH, type MatchRecord, merge, type Profile, recordMatch, shareable } from './model'

export interface KV { get(k: string): string | null; set(k: string, v: string): boolean; del(k: string): void }
export type Sync = 'invitado' | 'guardado' | 'sincronizando' | 'sin-conexion'
const PUBLIC = BUILTIN.map(f => f.id), KEY = (scope: string) => `bajamar.cuenta.${scope}`

export class Account {
  user: User | null = null
  data: AccountData = emptyData()
  sync: Sync = 'invitado'
  error = ''
  recovery = false
  version = 0
  private subs = new Set<() => void>()
  private timer: ReturnType<typeof setTimeout> | null = null
  private running: Promise<void> | null = null
  private changing: Promise<void> = Promise.resolve()
  /** Aviso para quien guarda las listas y los ajustes: han cambiado desde fuera. */
  onReplace: (d: AccountData) => void = () => {}

  constructor(private kv: KV, readonly backend: Backend | null, private now = () => new Date().toISOString(), private delay = 1500) {
    this.data = this.load('invitado')
    backend?.onAuth(e => { this.recovery ||= e.recovery; this.changing = this.changing.then(() => this.enter(e.user)).catch(() => {}) })
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = () => this.version
  private bump() { this.version++; this.subs.forEach(f => f()) }
  private get scope() { return this.user?.id ?? 'invitado' }
  private load(scope: string): AccountData {
    const base = emptyData()
    try {
      const d = JSON.parse(this.kv.get(KEY(scope)) ?? 'null') as AccountData | null
      return d && Array.isArray(d.matches) && Array.isArray(d.armies) && d.profile ? { profile: { ...base.profile, ...d.profile }, matches: d.matches, armies: d.armies } : base
    } catch { return base }
  }
  private save() { return this.kv.set(KEY(this.scope), JSON.stringify(this.data)) }

  /** Cambia de persona. Los datos de cada cuenta van aparte: en un equipo compartido no se mezclan. */
  private async enter(user: User | null) {
    if (user?.id === this.user?.id) { if (user) this.user = user; this.bump(); return }
    if (this.timer) clearTimeout(this.timer)
    this.user = user; this.error = ''; this.data = this.load(this.scope); this.sync = user ? 'sincronizando' : 'invitado'
    this.onReplace(this.data); this.bump()
    if (user) await this.syncNow()
  }
  get guest(): AccountData { return this.load('invitado') }
  get guestHasData() { const g = this.guest; return !!this.user && (g.matches.length > 0 || g.armies.some(a => !a.deleted)) }
  /** Pasa a la cuenta lo jugado como invitado y vacía ese hueco. */
  adoptGuest() {
    if (!this.user) return
    const g = this.guest
    this.data = merge(this.data, { ...g, profile: this.data.profile })
    if (!this.save()) { this.error = 'El navegador no deja guardar. No se ha movido nada.'; return this.bump() }
    this.kv.del(KEY('invitado')); this.onReplace(this.data); this.touch()
  }
  private touch() { this.save(); this.bump(); if (this.user) { if (this.timer) clearTimeout(this.timer); this.timer = setTimeout(() => void this.syncNow(), this.delay) } }

  setProfile(p: Partial<Omit<Profile, 'updatedAt'>>) { this.data = { ...this.data, profile: { ...this.data.profile, ...p, updatedAt: this.now() } }; this.touch() }
  setArmy(a: ArmyList) { this.putArmy({ id: a.id, data: a, deleted: false, updatedAt: this.now() }) }
  dropArmy(id: string) { this.putArmy({ id, data: null, deleted: true, updatedAt: this.now() }) }
  private putArmy(x: AccountData['armies'][number]) { this.data = { ...this.data, armies: [...this.data.armies.filter(a => a.id !== x.id), x] }; this.touch() }
  get armies(): ArmyList[] { return this.data.armies.flatMap(a => (a.data && !a.deleted ? [a.data] : [])) }
  addMatch(s: GameState, id: string): MatchRecord | null {
    const m = recordMatch(s, id, this.now())
    if (!m || this.data.matches.some(x => x.id === id)) return null
    this.data = { ...this.data, matches: [...this.data.matches, m] }; this.touch()
    return m
  }

  /** Baja, fusiona y sube. Si algo cambia mientras tanto, repite. */
  syncNow(): Promise<void> { return (this.running ??= this.doSync().finally(() => { this.running = null })) }
  private async doSync() {
    const u = this.user, b = this.backend
    if (!u || !b) return
    this.sync = 'sincronizando'; this.bump()
    try {
      const cloud = await b.pull(u.id)
      if (this.user?.id !== u.id) return
      const before = JSON.stringify(this.data)
      // Un perfil local sin tocar no pisa nunca al de la nube.
      const mine = this.data.profile.updatedAt === EPOCH ? { ...this.data, profile: cloud.profile } : this.data
      this.data = merge(mine, cloud); this.save()
      if (JSON.stringify(this.data) !== before) this.onReplace(this.data)
      await b.push(u.id, shareable(this.data, PUBLIC), cloud)
      if (this.user?.id !== u.id) return
      this.sync = 'guardado'; this.error = ''
    } catch (e) {
      if (this.user?.id !== u.id) return
      this.sync = 'sin-conexion'; this.error = e instanceof Error ? e.message : 'No se pudo sincronizar.'
    }
    this.bump()
  }
  async signOut() { if (this.sync !== 'guardado') await this.syncNow(); await this.backend?.signOut() }
  async deleteAccount() { const id = this.user?.id; await this.backend?.deleteAccount(); if (id) this.kv.del(KEY(id)) }
  endRecovery() { this.recovery = false; this.bump() }
}
