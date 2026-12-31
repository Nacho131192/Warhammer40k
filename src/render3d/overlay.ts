/** Capa táctica pintada sobre el suelo: alcance, fuentes, zonas, rutas y mediciones. Todo en pulgadas. */
import { center, controller, defOf, FUENTE_RANGE, onTable } from '../engine/query'
import { dist } from '../engine/geometry'
import { RESERVE_BAND } from '../engine/movement'
import { isoSegments } from '../render/contours'
import type { BoardScene } from '../render/types'
import { paintVision } from '../render/visionPaint'
import { SIDE } from './models'

const INK = '#0f2a35', WHITE = '#fffef6', BAD = '#e0342a'
export function paintOverlay(g: CanvasRenderingContext2D, k: number, sc: BoardScene, low = false) {
  const s = sc.state, m = s.map, px = 1 / 16
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, m.w, m.h)
  g.lineCap = 'round'; g.lineJoin = 'round'
  /** Trazo claro con contorno oscuro: se lee sobre cualquier suelo. */
  const line = (path: () => void, color: string, w: number, dash: number[] = [], halo = 'rgba(15,42,53,.55)') => {
    g.setLineDash(dash); g.beginPath(); path(); g.strokeStyle = halo; g.lineWidth = w + 0.09; g.stroke(); g.strokeStyle = color; g.lineWidth = w; g.stroke(); g.setLineDash([])
  }
  const circle = (x: number, y: number, r: number) => () => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7) }
  g.strokeStyle = 'rgba(255,254,246,.1)'; g.lineWidth = px; g.beginPath()
  for (let x = 6; x < m.w; x += 6) { g.moveTo(x, 0); g.lineTo(x, m.h) } for (let y = 6; y < m.h; y += 6) { g.moveTo(0, y); g.lineTo(m.w, y) } g.stroke()

  if (sc.vision) paintVision(g, sc.vision)
  const me = s.units.find(u => u.id === sc.selectedId)
  if (s.phase === 'despliegue') for (const p of [0, 1] as const) {
    const x = p ? m.w - m.deploy : 0, e = p ? x : m.deploy
    g.globalAlpha = p === s.active ? 0.34 : 0.15; g.fillStyle = SIDE[p]; g.fillRect(x, 0, m.deploy, m.h); g.globalAlpha = 1
    line(() => { g.moveTo(e, 0); g.lineTo(e, m.h) }, SIDE[p], 0.14, [0.8, 0.5], 'rgba(255,254,246,.7)')
  }
  if (me?.reserve && s.phase === 'maniobra') {
    const b = RESERVE_BAND, L = me.owner === 0 ? 0 : m.w / 2
    g.globalAlpha = 0.34; g.fillStyle = SIDE[me.owner]; g.fillRect(me.owner === 0 ? 0 : m.w - b, 0, b, m.h); g.fillRect(L, 0, m.w / 2, b); g.fillRect(L, m.h - b, m.w / 2, b); g.globalAlpha = 1
  }
  for (const f of s.fuentes) {
    const c = controller(s, f)
    g.beginPath(); circle(f.pos.x, f.pos.y, FUENTE_RANGE)(); g.fillStyle = c === null ? 'rgba(255,254,246,.16)' : SIDE[c]; g.globalAlpha = c === null ? 1 : 0.34; g.fill(); g.globalAlpha = 1
    line(circle(f.pos.x, f.pos.y, FUENTE_RANGE), c === null ? WHITE : SIDE[c], 0.13, [0.55, 0.38], c === null ? undefined : 'rgba(255,254,246,.75)')
  }
  if (sc.reach) {
    const { field, walk, run } = sc.reach, { cols, rows } = field.grid, get = (i: number, j: number) => field.dist[j * cols + i]
    // A ras de suelo el relleno deslumbra: quedan solo las líneas.
    g.fillStyle = 'rgba(255,254,246,.2)'
    if (!low) for (let j = 0; j < rows; j++) { let st = -1; for (let i = 0; i <= cols; i++) { const inn = i < cols && get(i, j) <= run; if (inn && st < 0) st = i; if (!inn && st >= 0) { g.fillRect(st * 0.5 - 0.25, j * 0.5 - 0.25, (i - st) * 0.5, 0.5); st = -1 } } }
    const iso = (l: number) => { const q = isoSegments(get, cols, rows, l, 0.5); return () => { for (const [a, b] of q) { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y) } } }
    if (run > walk) line(iso(run), '#ffd45c', 0.1); line(iso(walk), WHITE, 0.17)
  }
  const from = me ? (sc.ghost?.ok ? sc.ghost.to : onTable(me) ? center(me) : null) : null
  if (me && from) {
    for (const r of sc.ranges) line(circle(from.x, from.y, r), '#ff9d8a', 0.09, [1.1, 0.4, 0.15, 0.4])
    for (const t of sc.targets) { const u = s.units.find(x => x.id === t.id); if (!u || !onTable(u)) continue; const c = center(u), hot = t.id === sc.targetId; line(() => { g.moveTo(from.x, from.y); g.lineTo(c.x, c.y) }, BAD, hot ? 0.22 : 0.11, hot ? [] : [0.5, 0.5], 'rgba(255,254,246,.65)') }
    if (sc.ghost?.plan?.ok) { const path = sc.ghost.plan.path; line(() => path.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))), WHITE, 0.18, [0.6, 0.45]) }
  }
  // Marcas de estado bajo las peanas.
  for (const u of s.units) {
    if (!onTable(u)) continue
    const r = defOf(s, u).radius, sel = u.id === sc.selectedId, tar = u.id === sc.targetId, ready = sc.ready.has(u.id), hov = u.id === sc.hoverId
    if (!sel && !tar && !ready && !hov) continue
    g.beginPath(); for (const f of u.figures) circle(f.pos.x, f.pos.y, r + (sel || tar ? 0.3 : 0.13))(); g.fillStyle = INK; g.fill()
    g.beginPath(); for (const f of u.figures) circle(f.pos.x, f.pos.y, r + (sel || tar ? 0.24 : 0.08))(); g.fillStyle = tar ? BAD : sel ? WHITE : hov ? '#bfe9f5' : '#ffc83a'; g.fill()
  }
  if (sc.measure) {
    const { a, b } = sc.measure, L = dist(a, b), nx = -(b.y - a.y) / (L || 1), ny = (b.x - a.x) / (L || 1)
    line(() => { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); for (let i = 0; i <= L; i++) { const t = L ? i / L : 0, z = i % 6 ? 0.25 : 0.55, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; g.moveTo(x - nx * z, y - ny * z); g.lineTo(x + nx * z, y + ny * z) } }, WHITE, 0.12, [], INK)
  }
}
