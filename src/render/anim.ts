/** Interpolación de movimientos, compartida por los renderizadores 2D y 3D. */
import { dist } from '../engine/geometry'
import { center } from '../engine/query'
import type { GameEvent, GameState, Unit, Vec } from '../engine/types'

export interface MoveAnim { path: Vec[]; len: number[]; from: Vec[]; t0: number; ms: number }
export function makeMove(e: Extract<GameEvent, { t: 'move' | 'chargeRoll' }>, before: GameState, after: GameState, t0: number): MoveAnim | null {
  const u = before.units.find(x => x.id === e.unit), v = after.units.find(x => x.id === e.unit)
  if (!u || !v || (e.t === 'chargeRoll' && !e.ok)) return null
  const path = e.t === 'move' ? e.path : [center(u), v.figures.length ? center(v) : center(u)]
  const len = [0]
  for (let i = 1; i < path.length; i++) len.push(len[i - 1] + dist(path[i - 1], path[i]))
  const from: Vec[] = []
  for (const f of u.figures) from[f.id] = f.pos
  return { path, len, from, t0, ms: Math.min(1100, 300 + len[len.length - 1] * 55) }
}
export const progress = (a: MoveAnim, now: number) => Math.max(0, Math.min(1, (now - a.t0) / a.ms))
export function figurePos(a: MoveAnim | undefined, u: Unit, i: number, now: number): Vec {
  const f = u.figures[i]
  if (!a || !a.from[f.id]) return f.pos
  const t = progress(a, now), e = 1 - (1 - t) ** 3, want = e * a.len[a.len.length - 1]
  let s = 1
  while (s < a.len.length - 1 && a.len[s] < want) s++
  const p = a.path[s - 1], q = a.path[s], r = Math.min(1, (want - a.len[s - 1]) / (a.len[s] - a.len[s - 1] || 1))
  const A = a.path[0], B = a.path[a.path.length - 1], o = a.from[f.id]
  return {
    x: p.x + (q.x - p.x) * r + (o.x - A.x) * (1 - e) + (f.pos.x - B.x) * e,
    y: p.y + (q.y - p.y) * r + (o.y - A.y) * (1 - e) + (f.pos.y - B.y) * e,
  }
}
