import type { GameMap, ScenarioDef, Terrain, TerrainKind, Vec } from '../engine/types'

/** [tipo, x, y, ancho, alto, giro en grados, lados]. En fracción del tablero; medidas en pulgadas. */
type Piece = [TerrainKind, number, number, number, number, number, number?]
function shape(p: Piece, W: number, H: number, k: number): Vec[] {
  const [, x, y, w, h, deg, sides] = p
  const cx = x * W, cy = y * H, a = (deg * Math.PI) / 180
  const pts: Vec[] = sides
    ? Array.from({ length: sides }, (_, i) => {
        const t = (i / sides) * Math.PI * 2, wob = 0.86 + 0.14 * Math.sin(i * 2.4 + x * 17)
        return { x: (Math.cos(t) * w * wob) / 2, y: (Math.sin(t) * h * wob) / 2 }
      })
    : [{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }]
  return pts.map(q => ({ x: cx + (q.x * Math.cos(a) - q.y * Math.sin(a)) * k, y: cy + (q.x * Math.sin(a) + q.y * Math.cos(a)) * k }))
}
interface MapDef { id: string; name: string; desc: string; half: Piece[]; whole?: Piece[] }
export const MAP_DEFS: MapDef[] = [
  { id: 'arrecife', name: 'Arrecife Quebrado', desc: 'Mucha cobertura y pasos estrechos. Bueno para la infantería.',
    half: [['pecio', 0.33, 0.27, 9, 5, 18], ['roca', 0.42, 0.62, 5, 4.5, 0, 8], ['coral', 0.27, 0.6, 7, 6, 0, 9], ['coral', 0.45, 0.1, 7, 4.5, 0, 9], ['espigon', 0.3, 0.86, 7, 1, -12], ['espigon', 0.12, 0.42, 1, 6, 0], ['coral', 0.13, 0.15, 5, 5, 0, 8]],
    whole: [['canal', 0.5, 0.5, 5, 60, 24]] },
  { id: 'cascos', name: 'Cementerio de Cascos', desc: 'Pecios enormes que cortan la visión. Rodear es obligatorio.',
    half: [['pecio', 0.3, 0.2, 12, 4.5, -8], ['pecio', 0.4, 0.55, 5, 9, 14], ['espigon', 0.24, 0.5, 1, 7, 0], ['pecio', 0.3, 0.84, 9, 4, 6], ['coral', 0.48, 0.24, 5, 5, 0, 8], ['roca', 0.13, 0.7, 3.5, 3.5, 0, 7]],
    whole: [['canal', 0.5, 0.04, 34, 5, 0], ['canal', 0.5, 0.96, 34, 5, 0]] },
  { id: 'canal', name: 'Gran Canal', desc: 'Dos brazos de agua parten el campo. La marea manda.',
    half: [['canal', 0.4, 0.5, 5.5, 60, -14], ['roca', 0.29, 0.25, 4.5, 4, 0, 8], ['coral', 0.28, 0.74, 7, 6, 0, 9], ['pecio', 0.5, 0.18, 7, 5, 0], ['espigon', 0.18, 0.5, 1, 8, 0], ['espigon', 0.33, 0.5, 1, 6, -14]] },
]
export type BoardSize = 'chico' | 'grande'
export const BOARD: Record<BoardSize, { w: number; h: number; deploy: number; k: number }> = {
  chico: { w: 44, h: 30, deploy: 9, k: 0.78 },
  grande: { w: 60, h: 42, deploy: 12, k: 1 },
}
export const boardFor = (points: number): BoardSize => (points <= 500 ? 'chico' : 'grande')
function clip(poly: Vec[], W: number, H: number): Vec[] {
  const cut = (pts: Vec[], ins: (p: Vec) => boolean, at: (a: Vec, b: Vec) => Vec) => {
    const out: Vec[] = []
    pts.forEach((b, i) => {
      const a = pts[(i + pts.length - 1) % pts.length]
      if (ins(b)) { if (!ins(a)) out.push(at(a, b)); out.push(b) } else if (ins(a)) out.push(at(a, b))
    })
    return out
  }
  const xAt = (x: number) => (a: Vec, b: Vec) => ({ x, y: a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) })
  const yAt = (y: number) => (a: Vec, b: Vec) => ({ y, x: a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y) })
  let p = cut(poly, q => q.x >= 0, xAt(0))
  p = cut(p, q => q.x <= W, xAt(W)); p = cut(p, q => q.y >= 0, yAt(0)); return cut(p, q => q.y <= H, yAt(H))
}
export function buildMap(id: string, size: BoardSize): GameMap {
  const d = MAP_DEFS.find(m => m.id === id) ?? MAP_DEFS[0], b = BOARD[size]
  const terrain: Terrain[] = []
  const add = (p: Piece, tag: string) => {
    const poly = shape(p, b.w, b.h, b.k)
    terrain.push({ id: tag, kind: p[0], poly: clip(poly, b.w, b.h) })
    return poly
  }
  d.whole?.forEach((p, i) => add(p, `w${i}`))
  d.half.forEach((p, i) => {
    const poly = add(p, `a${i}`)
    // Simetría de rotación de 180°: ningún bando parte con ventaja.
    terrain.push({ id: `b${i}`, kind: p[0], poly: clip(poly.map(q => ({ x: b.w - q.x, y: b.h - q.y })), b.w, b.h) })
  })
  return { id: d.id, name: d.name, w: b.w, h: b.h, deploy: b.deploy, terrain }
}

export const SCENARIOS: ScenarioDef[] = [
  { id: 'fuentes', name: 'Cinco Fuentes', desc: '2 PV por fuente y ronda; 2 más para quien controle la mayoría.', tide: [0, 0, 1, 2, 1], moreBonus: 2, raidBonus: 0,
    fuentes: [{ name: 'Fuente del Norte', x: 0.5, y: 0.17, value: 2 }, { name: 'Fuente del Sur', x: 0.5, y: 0.83, value: 2 }, { name: 'Fuente Madre', x: 0.5, y: 0.5, value: 2 }, { name: 'Pozo de Poniente', x: 0.2, y: 0.32, value: 2 }, { name: 'Pozo de Levante', x: 0.8, y: 0.68, value: 2 }] },
  { id: 'madre', name: 'La Fuente Madre', desc: 'El centro vale 5 PV por ronda; los flancos, 2. Todo pasa por el medio.', tide: [0, 1, 2, 1, 0], moreBonus: 0, raidBonus: 0,
    fuentes: [{ name: 'Fuente Madre', x: 0.5, y: 0.5, value: 5 }, { name: 'Pozo de Poniente', x: 0.24, y: 0.78, value: 2 }, { name: 'Pozo de Levante', x: 0.76, y: 0.22, value: 2 }] },
  { id: 'rompeolas', name: 'Rompeolas', desc: 'Cuatro pozos de 2 PV. Los del lado enemigo valen 3 más.', tide: [1, 0, 1, 2, 2], moreBonus: 1, raidBonus: 3,
    fuentes: [{ name: 'Pozo Alto', x: 0.27, y: 0.4, value: 2 }, { name: 'Pozo Bajo', x: 0.38, y: 0.8, value: 2 }, { name: 'Boya Baja', x: 0.73, y: 0.6, value: 2 }, { name: 'Boya Alta', x: 0.62, y: 0.2, value: 2 }] },
]
