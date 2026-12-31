/** Rutas y colocación. Se mide desde la figura guía; el resto termina en formación a su alrededor. */
import { dist, polyDist } from './geometry'
import { ability, defOf, enemiesOf, ENGAGE, inZone, isColossus, leadFigure, onTable, tide } from './query'
import type { Formation, GameMap, GameState, Unit, Vec } from './types'

const CELL = 0.5
interface Grid { cols: number; rows: number; cost: Float32Array }
const gridCache = new WeakMap<GameMap, Map<string, Grid>>()

/** Multiplicador de coste por terreno (Infinity = infranqueable). Se guarda por mapa, perfil y marea. */
function terrainGrid(s: GameState, u: Unit): Grid {
  const colossus = isColossus(s, u), fly = !!ability(s, u, 'volador'), wet = !!ability(s, u, 'anfibio')
  const r = Math.min(defOf(s, u).radius, 1.6), t = tide(s)
  const key = `${colossus}|${fly}|${wet}|${r}|${t}`
  let m = gridCache.get(s.map)
  if (!m) gridCache.set(s.map, (m = new Map()))
  const hit = m.get(key)
  if (hit) return hit
  const cols = Math.round(s.map.w / CELL) + 1, rows = Math.round(s.map.h / CELL) + 1
  const cost = new Float32Array(cols * rows).fill(1)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = { x: i * CELL, y: j * CELL }
    let c = 1
    if (p.x < r || p.y < r || p.x > s.map.w - r || p.y > s.map.h - r) c = Infinity
    else if (!fly) for (const z of s.map.terrain) {
      const d = polyDist(p, z.poly)
      if (z.kind === 'roca' && d < r * 0.95) c = Infinity
      else if (z.kind === 'pecio') { if (colossus && d < r * 0.95) c = Infinity; else if (d === 0) c = Math.max(c, 1.5) }
      else if (z.kind === 'coral' && d === 0) c = Math.max(c, 1.5)
      else if (z.kind === 'espigon' && d === 0) c = Math.max(c, 2)
      else if (z.kind === 'canal' && d === 0 && !wet) c = Math.max(c, t === 0 ? 1 : t === 1 ? 2 : 3)
    }
    cost[j * cols + i] = c
  }
  const g = { cols, rows, cost }
  m.set(key, g)
  return g
}

export interface MoveField { grid: Grid; cost: Float32Array; start: Vec; dist: Float64Array; prev: Int32Array; limit: number }
const NB: [number, number, number][] = []
for (const [x, y] of [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] as const)
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    if ((x === 0 && sx < 0) || (y === 0 && sy < 0)) continue
    NB.push([x * sx, y * sy, Math.hypot(x, y) * CELL])
  }

/** Dijkstra desde la figura guía. `through` permite acercarse a una unidad concreta (cargas). */
export function moveField(s: GameState, u: Unit, limit: number, through?: string): MoveField {
  const grid = terrainGrid(s, u)
  const cost = grid.cost.slice()
  const r = defOf(s, u).radius, start = leadFigure(u).pos
  if (!ability(s, u, 'volador')) for (const e of enemiesOf(s, u.owner)) {
    const pad = defOf(s, e).radius + r + (e.id === through ? 0 : ENGAGE)
    for (const f of e.figures) {
      // Solo bloquea lo que no estuviera ya dentro, para poder retirarse.
      const reach = Math.min(pad, Math.max(dist(start, f.pos) - 0.05, 0))
      const n = Math.ceil(reach / CELL), ci = Math.round(f.pos.x / CELL), cj = Math.round(f.pos.y / CELL)
      for (let j = Math.max(0, cj - n); j <= Math.min(grid.rows - 1, cj + n); j++)
        for (let i = Math.max(0, ci - n); i <= Math.min(grid.cols - 1, ci + n); i++)
          if (Math.hypot(i * CELL - f.pos.x, j * CELL - f.pos.y) < reach) cost[j * grid.cols + i] = Infinity
    }
  }
  const d = new Float64Array(cost.length).fill(Infinity), prev = new Int32Array(cost.length).fill(-1)
  const heap: [number, number][] = []
  const push = (k: number, v: number) => {
    heap.push([k, v]); let i = heap.length - 1
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p }
  }
  const pop = () => {
    const top = heap[0], last = heap.pop()!
    if (heap.length) {
      heap[0] = last; let i = 0
      for (;;) {
        let m = i; const a = 2 * i + 1, b = a + 1
        if (a < heap.length && heap[a][0] < heap[m][0]) m = a
        if (b < heap.length && heap[b][0] < heap[m][0]) m = b
        if (m === i) break
        ;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m
      }
    }
    return top
  }
  const si = Math.round(start.x / CELL), sj = Math.round(start.y / CELL)
  for (let j = sj - 1; j <= sj + 1; j++) for (let i = si - 1; i <= si + 1; i++) {
    if (i < 0 || j < 0 || i >= grid.cols || j >= grid.rows) continue
    const k = j * grid.cols + i, h = Math.hypot(i * CELL - start.x, j * CELL - start.y)
    if (cost[k] !== Infinity) { d[k] = h * cost[k]; push(d[k], k) }
  }
  while (heap.length) {
    const [dk, k] = pop()
    if (dk > d[k]) continue
    const i = k % grid.cols, j = (k / grid.cols) | 0
    for (const [dx, dy, len] of NB) {
      const x = i + dx, y = j + dy
      if (x < 0 || y < 0 || x >= grid.cols || y >= grid.rows) continue
      const n = y * grid.cols + x
      if (cost[n] === Infinity) continue
      const nd = dk + (len * (cost[k] + cost[n])) / 2
      if (nd < d[n] - 1e-5 && nd <= limit + 0.6) { d[n] = nd; prev[n] = k; push(nd, n) }
    }
  }
  return { grid, cost, start, dist: d, prev, limit }
}
const cellOf = (f: MoveField, p: Vec) => {
  const i = Math.round(p.x / CELL), j = Math.round(p.y / CELL)
  return i < 0 || j < 0 || i >= f.grid.cols || j >= f.grid.rows ? -1 : j * f.grid.cols + i
}
function straightCost(f: MoveField, a: Vec, b: Vec): number {
  const L = dist(a, b)
  if (L < 1e-6) return 0
  const n = Math.max(1, Math.ceil(L / 0.25))
  let total = 0
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const k = cellOf(f, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    const c = k < 0 ? Infinity : f.cost[k]
    // Los primeros 0,5″ se permiten aunque la celda de salida quede justo en el borde.
    if (c === Infinity) { if (L * t < 0.5) { total += L / n; continue } return Infinity }
    total += (L / n) * c
  }
  return total
}
/** Coste exacto hasta un punto: línea recta si está libre; si no, ruta por la rejilla. */
export function costTo(f: MoveField, p: Vec): number {
  const k = cellOf(f, p)
  if (k < 0 || (f.cost[k] === Infinity && dist(p, f.start) > 0.5)) return Infinity
  return Math.min(straightCost(f, f.start, p), f.dist[k])
}
export function pathTo(f: MoveField, p: Vec): Vec[] {
  let k = cellOf(f, p)
  if (k < 0 || straightCost(f, f.start, p) <= f.dist[k] + 1e-4 || f.dist[k] === Infinity) return [f.start, p]
  const raw: Vec[] = [p]
  while ((k = f.prev[k]) >= 0) raw.push({ x: (k % f.grid.cols) * CELL, y: ((k / f.grid.cols) | 0) * CELL })
  raw.push(f.start); raw.reverse()
  // Suaviza: salta puntos intermedios mientras el tramo recto no sea más caro.
  const out = [raw[0]]
  let i = 0
  while (i < raw.length - 1) {
    let j = raw.length - 1
    for (; j > i + 1; j--) {
      let seg = 0
      for (let q = i; q < j; q++) seg += straightCost(f, raw[q], raw[q + 1])
      const direct = straightCost(f, raw[i], raw[j])
      if (direct !== Infinity && direct <= seg + 1e-3) break
    }
    out.push(raw[j]); i = j
  }
  return out
}
/** Puntos alcanzables, para dibujar el alcance y para la IA. */
export function reachable(f: MoveField, limit: number, step = 1): { p: Vec; cost: number }[] {
  const out: { p: Vec; cost: number }[] = []
  for (let j = 0; j < f.grid.rows; j += step) for (let i = 0; i < f.grid.cols; i += step) {
    const c = f.dist[j * f.grid.cols + i]
    if (c <= limit) out.push({ p: { x: i * CELL, y: j * CELL }, cost: c })
  }
  return out
}

/* ---------- Colocación ---------- */
/** Franja de entrada de las reservas: 6″ desde el borde propio o los laterales, sin pasar del centro. */
export const RESERVE_BAND = 6
function nearOwnEdge(s: GameState, u: Unit, p: Vec, r: number): boolean {
  const depth = u.owner === 0 ? p.x : s.map.w - p.x
  const band = Math.max(RESERVE_BAND, 2 * r + 0.5)
  return depth + r <= band || (depth <= s.map.w / 2 && (p.y + r <= band || p.y - r >= s.map.h - band))
}
export interface PlaceOpts { zone?: boolean; infiltrate?: boolean; edge?: boolean; chargeTarget?: string }
export function spotOk(s: GameState, u: Unit, p: Vec, placed: Vec[], o: PlaceOpts = {}): boolean {
  const d = defOf(s, u), r = d.radius
  if (p.x < r - 1e-6 || p.y < r - 1e-6 || p.x > s.map.w - r + 1e-6 || p.y > s.map.h - r + 1e-6) return false
  if (o.zone && !o.infiltrate && !inZone(s, u.owner, p.x, r)) return false
  if (o.edge && !nearOwnEdge(s, u, p, r)) return false
  for (const q of placed) if (dist(p, q) < 2 * r - 1e-6) return false
  for (const z of s.map.terrain) {
    if (z.kind === 'roca' && polyDist(p, z.poly) < r * 0.9) return false
    if (z.kind === 'pecio' && d.tag === 'coloso' && polyDist(p, z.poly) < r * 0.9) return false
  }
  for (const v of s.units) {
    if (v.id === u.id || !onTable(v)) continue
    const need = r + defOf(s, v).radius
    const gap = v.owner === u.owner || v.id === o.chargeTarget ? 0 : o.infiltrate || o.edge ? 9 : ENGAGE + 0.01
    for (const f of v.figures) if (dist(p, f.pos) < need + gap - 1e-6) return false
  }
  return true
}
const COHERENCY = 2
/** Devuelve posiciones para toda la unidad con la guía en `at`, o null si no cabe. */
export function placeFormation(s: GameState, u: Unit, at: Vec, formation: Formation, facing: Vec, o: PlaceOpts = {}): Vec[] | null {
  if (!spotOk(s, u, at, [], o)) return null
  const r = defOf(s, u).radius, n = u.figures.length, gap = 2 * r + 0.15
  const out: Vec[] = [at]
  if (n === 1) return out
  const L = Math.hypot(facing.x, facing.y) || 1
  const fx = facing.x / L, fy = facing.y / L
  const target = o.chargeTarget ? s.units.find(v => v.id === o.chargeTarget) : undefined
  const cand: { p: Vec; w: number }[] = []
  const span = Math.min(n, 12)
  for (let a = -span; a <= span; a++) for (let b = -span; b <= span; b++) {
    if (!a && !b) continue
    const off = a & 1 ? 0.5 : 0
    const f = -a * gap * 0.88, l = (b + off) * gap
    const p = { x: at.x + fx * f - fy * l, y: at.y + fy * f + fx * l }
    let w: number
    if (target) w = Math.min(...target.figures.map(g => dist(g.pos, p))) + dist(p, at) * 0.15
    else if (formation === 'linea') w = Math.abs(l) + Math.abs(f) * 4
    else if (formation === 'columna') w = Math.abs(f) + Math.abs(l) * 4
    else w = Math.hypot(f, l)
    cand.push({ p, w })
  }
  cand.sort((x, y) => x.w - y.w)
  const used = new Set<number>()
  while (out.length < n) {
    let found = -1
    for (let i = 0; i < cand.length; i++) {
      if (used.has(i)) continue
      const p = cand[i].p
      if (!out.some(q => dist(p, q) - 2 * r <= COHERENCY)) continue
      if (!spotOk(s, u, p, out, o)) { used.add(i); continue }
      found = i; break
    }
    if (found < 0) return null
    used.add(found); out.push(cand[found].p)
  }
  return out
}
/** Asigna cada figura a la plaza más cercana para que nadie cruce la formación sin motivo. */
export function assignSpots(u: Unit, spots: Vec[]): void {
  const lead = leadFigure(u)
  lead.pos = { ...spots[0] }
  const free = spots.slice(1)
  for (const f of u.figures) {
    if (f === lead) continue
    let bi = 0
    for (let i = 1; i < free.length; i++) if (dist(f.pos, free[i]) < dist(f.pos, free[bi])) bi = i
    f.pos = { ...free.splice(bi, 1)[0] }
  }
}
