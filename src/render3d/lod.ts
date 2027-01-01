/** Reparto del nivel de detalle dentro de un presupuesto de triángulos. Sin Three.js: se prueba por separado. */
export type Lod = 0 | 1 | 2 | 3
export interface LodItem {
  id: string
  /** Figuras que se dibujan con ese modelo. */
  figures: number
  /** Píxeles que ocupa una pulgada a esa distancia. */
  px: number
  /** Dentro del encuadre. Lo que queda fuera solo proyecta sombra. */
  visible: boolean
  /** La unidad elegida o apuntada pierde detalle la última. */
  focus?: boolean
  /** Triángulos de una figura en cada nivel. */
  tris: readonly [number, number, number, number]
}
export interface LodRules { /** Nivel más fino permitido. */ min: Lod; /** Píxeles por pulgada desde los que se usa cada nivel. */ px: readonly [number, number, number] | readonly number[]; /** Triángulos para todas las miniaturas. */ budget: number }
export interface LodPlan { lods: Map<string, Lod>; triangles: number; /** Unidades que han bajado de nivel para no pasarse. */ trimmed: number }

/** Margen para volver a un nivel peor: evita que una unidad en la frontera parpadee entre dos mallas. */
const STICKY = 0.86
export function wantedLod(px: number, r: LodRules, prev?: Lod): Lod {
  let l: Lod = px > r.px[0] ? 0 : px > r.px[1] ? 1 : px > r.px[2] ? 2 : 3
  if (prev !== undefined && prev < l && prev < 3 && px > r.px[prev] * STICKY) l = prev
  return Math.max(l, r.min) as Lod
}
/** Asigna niveles y recorta primero lo más lejano. Ninguna unidad desaparece: el mínimo es el nivel 3. */
export function planLods(items: LodItem[], rules: LodRules, prev: Map<string, Lod> = new Map()): LodPlan {
  const lods = new Map<string, Lod>(); let total = 0
  for (const u of items) { const l = u.visible ? wantedLod(u.px, rules, prev.get(u.id)) : 3; lods.set(u.id, l); total += u.tris[l] * u.figures }
  const trimmed = new Set<string>()
  // Cada recorte ataca el nivel más fino que quede, y dentro de él, la unidad que menos píxeles ocupa.
  for (let l = rules.min; l < 3 && total > rules.budget; l++) {
    const at = items.filter(u => lods.get(u.id) === l).sort((a, b) => Number(!!a.focus) - Number(!!b.focus) || a.px - b.px)
    for (const u of at) { if (total <= rules.budget) break; const n = (l + 1) as Lod; total += (u.tris[n] - u.tris[l]) * u.figures; lods.set(u.id, n); trimmed.add(u.id) }
  }
  return { lods, triangles: total, trimmed: trimmed.size }
}
