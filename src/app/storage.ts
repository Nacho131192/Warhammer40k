import type { ArmyList, Faction, GameState } from '../engine/types'
import { BUILTIN } from '../data/factions'
import { parseFaction } from '../engine/custom'

export type Graphics = 'auto' | 'carta' | 'bajo' | 'medio' | 'alto'
export interface Settings { speed: 'lenta' | 'normal' | 'rapida'; sound: boolean; volume: number; confirmEnd: boolean; motion: boolean; textScale: number; graphics: Graphics }
export const DEFAULTS: Settings = {
  speed: 'normal', sound: true, volume: 0.5, confirmEnd: true, textScale: 1, graphics: 'auto',
  motion: typeof matchMedia === 'undefined' || !matchMedia('(prefers-reduced-motion: reduce)').matches,
}
/** Automático: medio en móviles y tabletas, alto en escritorio con holgura. */
export function graphicsTier(g: Graphics): Exclude<Graphics, 'auto'> {
  if (g !== 'auto') return g
  const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency ?? 4
  return touch ? (cores >= 6 ? 'medio' : 'bajo') : cores >= 8 ? 'alto' : 'medio'
}
const K = { settings: 'bajamar.ajustes', armies: 'bajamar.ejercitos', factions: 'bajamar.facciones', game: 'bajamar.partida' }
function read<T>(k: string, fallback: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
/** Devuelve false si el navegador no deja guardar (modo privado, sin espacio). */
function write(k: string, v: unknown): boolean {
  try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false }
}
type Listener = () => void
class Store {
  settings: Settings = { ...DEFAULTS, ...read<Partial<Settings>>(K.settings, {}) }
  armies: ArmyList[] = read<ArmyList[]>(K.armies, [])
  custom: Faction[] = []
  version = 0
  private subs = new Set<Listener>()
  constructor() {
    const raw = read<unknown[]>(K.factions, [])
    // Se revalida al cargar: el almacenamiento puede venir de otra versión.
    for (const f of Array.isArray(raw) ? raw : []) { const r = parseFaction(JSON.stringify(f), BUILTIN.map(b => b.id)); if (r.faction) this.custom.push(r.faction) }
    if (!Array.isArray(this.armies)) this.armies = []
  }
  subscribe = (f: Listener) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = () => this.version
  private bump() { this.version++; this.subs.forEach(f => f()) }
  get factions(): Faction[] { return [...BUILTIN, ...this.custom] }
  faction(id: string) { return this.factions.find(f => f.id === id) }
  setSettings(p: Partial<Settings>) { this.settings = { ...this.settings, ...p }; write(K.settings, this.settings); this.bump() }
  saveArmy(a: ArmyList): boolean {
    const i = this.armies.findIndex(x => x.id === a.id)
    this.armies = i < 0 ? [...this.armies, a] : this.armies.map(x => (x.id === a.id ? a : x))
    const ok = write(K.armies, this.armies); this.bump(); return ok
  }
  deleteArmy(id: string) { this.armies = this.armies.filter(a => a.id !== id); write(K.armies, this.armies); this.bump() }
  addFaction(f: Faction): boolean { this.custom = [...this.custom.filter(x => x.id !== f.id), f]; const ok = write(K.factions, this.custom); this.bump(); return ok }
  deleteFaction(id: string) { this.custom = this.custom.filter(f => f.id !== id); write(K.factions, this.custom); this.bump() }
  saveGame(s: GameState | null) { if (s) write(K.game, s); else try { localStorage.removeItem(K.game) } catch { /* sin almacenamiento */ } }
  loadGame(): GameState | null {
    const g = read<GameState | null>(K.game, null)
    return g && g.version === 2 && Array.isArray(g.units) && g.phase !== 'fin' ? g : null
  }
}
export const store = new Store()
