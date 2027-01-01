/** Contrato entre la interfaz y el dibujo del tablero. Un renderizador 3D solo tiene que cumplir esto. */
import type { GameEvent, GameState, TerrainKind, Vec } from '../engine/types'
import type { MoveField } from '../engine/movement'
import type { SightLine, VisionField } from '../engine/vision'
import type { Ghost } from '../app/session'

export interface BoardScene {
  state: GameState
  selectedId: string | null; targetId: string | null; hoverId: string | null
  /** Unidades que pueden actuar ahora (se resaltan). */
  ready: Set<string>
  targets: { id: string; label: string }[]
  reach: { field: MoveField; walk: number; run: number } | null
  ranges: number[]
  ghost: Ghost | null
  measure: { a: Vec; b: Vec } | null
  motion: boolean
  /** Esquema de color de cada bando. La carta 2D lo ignora. */
  livery?: [string, string]
  vision?: VisionField | null
  /** Puntos que señala el tutorial. */
  marks?: { pos: Vec; r: number }[]
  /** Enemigos vistos desde la unidad activa en el visor. */
  sights?: SightLine[]
}
export interface EyesInfo { fov: number; /** Grados desde el norte. */ heading: number; /** Pulgadas hasta lo que hay en la retícula. */ dist: number | null; unit: string | null; /** Obstáculo que hay delante, si lo hay. */ terrain: TerrainKind | null }
/** Márgenes en píxeles que ocupa la interfaz alrededor del tablero. */
export interface Inset { top: number; bottom: number; left: number; right: number }
/** Estado del motor gráfico para el panel de diagnóstico. */
export interface BoardStats {
  quality: string; /** Fotogramas dibujados por segundo; en reposo se limita a unos 30. */ fps: number; idle: boolean; /** Milisegundos de GPU por fotograma; null si el navegador no los mide. */ gpuMs: number | null; /** Milisegundos de CPU por fotograma. */ cpuMs: number; calls: number
  /** Triángulos de todas las pasadas, sombras incluidas. */ triangles: number
  /** Triángulos de las miniaturas y su tope. */ units: number; budget: number; /** Unidades con menos detalle para no pasarse. */ trimmed: number
  /** Figuras en cada nivel, del ultra al lejano. */ lods: [number, number, number, number]
  /** Mallas ultra en memoria y descargas en curso. */ ultra: number; streaming: number
  meshMB: number; textureMB: number; capMB: number
  /** Resolución interna, de 0,55 a 1. */ scale: number; dpr: number; width: number; height: number
}
export interface BoardRenderer {
  readonly is3d: boolean
  resize(w: number, h: number, dpr: number, inset: Inset): void
  setScene(s: BoardScene): void
  play(ev: GameEvent[], before: GameState, after: GameState): void
  toBoard(px: number, py: number): Vec
  toScreen(p: Vec): Vec
  /** Unidad bajo el puntero según lo dibujado, o null para que decida la sesión. */
  pick(px: number, py: number, slop?: number): string | null
  scale(): number
  pan(dx: number, dy: number): void
  zoom(factor: number, px: number, py: number): void
  /** Giro e inclinación en radianes. La vista 2D lo ignora. */
  rotate(dx: number, dy: number): void
  toggleTop(): void
  /** Lleva la vista a un punto solo si está fuera del hueco libre, salvo con `force`. */
  focus(p: Vec, force?: boolean): void
  fit(): void
  /** Cámara a la altura de los ojos de una unidad; null vuelve a la táctica. La carta 2D lo ignora. */
  setEyes(id: string | null): void
  look(dx: number, dy: number): void
  eyesInfo(): EyesInfo | null
  /** null en la carta 2D. */
  stats(): BoardStats | null
  destroy(): void
}
