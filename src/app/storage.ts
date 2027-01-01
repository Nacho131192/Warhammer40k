import type { ArmyList, Faction, GameState, ScenarioDef } from '../engine/types'
import { BUILTIN } from '../data/factions'
import { setEquivalents, withEquivalents } from '../data/equivalencias'
import { SCENARIOS } from '../data/maps'
import { packToJson, parsePack, type Pack } from '../engine/pack'

export type Graphics = 'auto' | 'carta' | 'bajo' | 'medio' | 'alto' | 'ultra' | 'maximo' | 'ilimitado'
export interface Settings { speed: 'lenta' | 'normal' | 'rapida'; sound: boolean; volume: number; music: number; confirmEnd: boolean; motion: boolean; textScale: number; graphics: Graphics; liveries: Record<string, string>; equivalencias: boolean; /** Ficha de unidad plegada a lo esencial. */ compacto: boolean; vibracion: boolean; /** Último paso del tutorial alcanzado. */ leccion: number; /** Tutorial terminado alguna vez. */ aprendido: boolean }
export const DEFAULTS: Settings = {
  speed: 'normal', sound: true, volume: 0.6, music: 0.4, confirmEnd: true, textScale: 1, graphics: 'auto', liveries: {}, equivalencias: true, compacto: false, vibracion: true, leccion: 0, aprendido: false,
  motion: typeof matchMedia === 'undefined' || !matchMedia('(prefers-reduced-motion: reduce)').matches,
}
/** Automático: medio en móviles y tabletas, alto en escritorio con holgura. */
export function graphicsTier(g: Graphics): Exclude<Graphics, 'auto'> {
  if (g !== 'auto') return g
  const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency ?? 4
  return touch ? (cores >= 6 ? 'medio' : 'bajo') : cores >= 8 ? 'alto' : 'medio'
}
/** Escalón inferior al que se baja si el equipo no aguanta el actual. */
export const lowerTier = (g: Exclude<Graphics, 'auto'>): Exclude<Graphics, 'auto'> => (['carta', 'carta', 'bajo', 'medio', 'alto', 'ultra', 'maximo'] as const)[['carta', 'bajo', 'medio', 'alto', 'ultra', 'maximo', 'ilimitado'].indexOf(g)]
const K = { settings: 'bajamar.ajustes', armies: 'bajamar.ejercitos', factions: 'bajamar.facciones', packs: 'bajamar.paquetes', game: 'bajamar.partida' }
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
  /** Copia de trabajo: la guarda y la sincroniza la cuenta (src/account). */
  armies: ArmyList[] = []
  onArmy: (a: ArmyList | null, id: string) => void = () => {}
  onSettings: (s: Settings) => void = () => {}
  /** Datos privados: viven en este navegador y nunca salen de él. */
  packs: Pack[] = []
  version = 0
  private subs = new Set<Listener>()
  constructor() {
    setEquivalents(this.settings.equivalencias)
    // Se revalida al cargar: el almacenamiento puede venir de otra versión. Las facciones sueltas antiguas se convierten.
    const saved = read<unknown>(K.packs, null), old = read<unknown>(K.factions, [])
    for (const p of Array.isArray(saved) ? saved.map(x => ({ formato: 'bajamar-paquete', ...x })) : Array.isArray(old) ? old : []) {
      const r = parsePack(JSON.stringify(p), this.taken())
      if (r.pack) this.packs.push(r.pack)
    }
  }
  subscribe = (f: Listener) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = () => this.version
  private bump() { this.version++; this.subs.forEach(f => f()) }
  get factions(): Faction[] { return [...BUILTIN.map(withEquivalents), ...this.packs.flatMap(p => p.factions)] }
  get scenarios(): ScenarioDef[] { return [...SCENARIOS, ...this.packs.flatMap(p => p.scenarios)] }
  /** Identificadores ocupados, sin contar el paquete que se va a sustituir. */
  private taken(except?: string) {
    const rest = this.packs.filter(p => p.id !== except)
    return { factions: [...BUILTIN, ...rest.flatMap(p => p.factions)].map(f => f.id), scenarios: [...SCENARIOS, ...rest.flatMap(p => p.scenarios)].map(x => x.id) }
  }
  faction(id: string) { return this.factions.find(f => f.id === id) }
  setSettings(p: Partial<Settings>) { this.settings = { ...this.settings, ...p }; setEquivalents(this.settings.equivalencias); write(K.settings, this.settings); this.onSettings(this.settings); this.bump() }
  /** Listas guardadas por versiones sin perfil. */
  legacyArmies(): ArmyList[] { const a = read<ArmyList[]>(K.armies, []); return Array.isArray(a) ? a.filter(x => x && typeof x.id === 'string' && Array.isArray(x.units)) : [] }
  /** La cuenta ha cambiado o ha llegado algo de la nube. Solo se aceptan ajustes conocidos y del mismo tipo. */
  replaceFromAccount(armies: ArmyList[], settings: Record<string, unknown>) {
    this.armies = armies
    const ok = Object.entries(settings).filter(([k, v]) => k in DEFAULTS && typeof v === typeof DEFAULTS[k as keyof Settings] && v !== null)
    if (ok.length) { this.settings = { ...this.settings, ...Object.fromEntries(ok) }; setEquivalents(this.settings.equivalencias); write(K.settings, this.settings) }
    this.bump()
  }
  saveArmy(a: ArmyList): boolean {
    const i = this.armies.findIndex(x => x.id === a.id)
    this.armies = i < 0 ? [...this.armies, a] : this.armies.map(x => (x.id === a.id ? a : x))
    this.onArmy(a, a.id); this.bump(); return true
  }
  deleteArmy(id: string) { this.armies = this.armies.filter(a => a.id !== id); this.onArmy(null, id); this.bump() }
  /** Importa o actualiza un paquete. `saved` es false si solo dura esta sesión. */
  importPack(raw: string): { pack?: Pack; saved: boolean; errors: string[] } {
    let id: string | undefined
    try { id = (JSON.parse(raw) as { id?: string } | null)?.id } catch { /* parsePack explica el error */ }
    const r = parsePack(raw, this.taken(id))
    if (!r.pack) return { saved: false, errors: r.errors }
    const p = r.pack, i = this.packs.findIndex(x => x.id === p.id)
    this.packs = i < 0 ? [...this.packs, p] : this.packs.map(x => (x.id === p.id ? p : x))
    const saved = write(K.packs, this.packs); this.bump()
    return { pack: p, saved, errors: [] }
  }
  exportPack(id: string) { const p = this.packs.find(x => x.id === id); return p ? packToJson(p) : '' }
  deletePack(id: string) { this.packs = this.packs.filter(p => p.id !== id); write(K.packs, this.packs); this.bump() }
  saveGame(s: GameState | null) { if (s) write(K.game, s); else try { localStorage.removeItem(K.game) } catch { /* sin almacenamiento */ } }
  loadGame(): GameState | null {
    const g = read<GameState | null>(K.game, null)
    return g && g.version === 2 && Array.isArray(g.units) && g.phase !== 'fin' ? g : null
  }
}
export const store = new Store()
