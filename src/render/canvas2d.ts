/** Renderizador 2D: el tablero como carta náutica. */
import { center, controller, defOf, FUENTE_RANGE, isBroken, onTable, tide } from '../engine/query'
import { dist } from '../engine/geometry'
import type { GameEvent, GameMap, GameState, Vec } from '../engine/types'
import { paintVision } from './visionPaint'
import { isoSegments, relief } from './contours'
import { figurePos, makeMove, type MoveAnim } from './anim'
import type { BoardRenderer, BoardScene, Inset } from './types'

const C = {
  paper: '#dcebee', bed: '#cfdcae', bedLow: '#bfd3a4', line: 'rgba(58,84,52,.26)', ink: '#14303b', land: '#ecd9a0', landInk: '#7a5c22',
  hull: '#8a8f86', coral: '#a9c48a', water: ['#cfe0cf', '#a9d3e2', '#74b6d3'], side: ['#a8125f', '#114f94'], sideSoft: ['#f7dfeb', '#dbe8f7'],
  ok: '#0c6b52', bad: '#b3261e', white: '#fffef9', gold: '#e0a100',
}
const FONT = "'Sofia Sans Semi Condensed Variable', sans-serif"
const SERIF = "'Piazzolla Variable', serif"
interface Fx { t0: number; ms: number; kind: 'tiro' | 'golpe' | 'texto'; a: Vec; b: Vec; text?: string; side: number }

export class CanvasBoard implements BoardRenderer {
  private g: CanvasRenderingContext2D
  private w = 1; private h = 1; private dpr = 1
  private inset: Inset = { top: 0, bottom: 0, left: 0, right: 0 }
  private k = 10; private ox = 0; private oy = 0
  private rot = false
  private touched = false
  private scene: BoardScene | null = null
  private raf = 0
  private anims = new Map<string, MoveAnim>()
  private fx: Fx[] = []
  private relief: { map: GameMap; low: Path2D; high: Path2D; marks: { p: Vec; n: string }[] } | null = null
  private reachCache: { field: unknown; walk: Path2D; run: Path2D; area: Path2D } | null = null

  readonly is3d = false
  private canvas = document.createElement('canvas')
  constructor(box: HTMLElement) {
    box.append(this.canvas)
    this.g = this.canvas.getContext('2d')!
    void document.fonts?.ready.then(() => this.dirty())
  }
  destroy() { cancelAnimationFrame(this.raf); this.raf = 0; this.scene = null; this.canvas.remove() }
  resize(w: number, h: number, dpr: number, inset: Inset) {
    const o = this.inset
    const changed = w !== this.w || h !== this.h || inset.top !== o.top || inset.bottom !== o.bottom || inset.left !== o.left || inset.right !== o.right
    this.w = w; this.h = h; this.dpr = dpr; this.inset = inset
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr)
    if (changed && !this.touched) this.fit()
    else this.clamp()
    this.dirty()
  }
  setScene(s: BoardScene) {
    const first = !this.scene || this.scene.state.map !== s.state.map
    this.scene = s
    if (first) this.fit()
    this.dirty()
  }
  private dirty() { if (!this.raf) this.raf = requestAnimationFrame(this.frame) }

  /* ---------- Cámara ---------- */
  private get bw() { const m = this.scene!.state.map; return this.rot ? m.h : m.w }
  private get bh() { const m = this.scene!.state.map; return this.rot ? m.w : m.h }
  fit() {
    if (!this.scene) return
    const H = Math.max(60, this.h - this.inset.top - this.inset.bottom), W = Math.max(60, this.w - this.inset.left - this.inset.right)
    this.rot = W / H < 1
    const pad = this.w < 700 ? 12 : 26
    this.k = Math.min((W - pad * 2) / this.bw, (H - pad * 2) / this.bh)
    this.ox = this.inset.left + (W - this.bw * this.k) / 2; this.oy = this.inset.top + (H - this.bh * this.k) / 2
    this.touched = false; this.dirty()
  }
  /** Tablero → pantalla. En vertical el tablero gira 90° y el bando 1 queda abajo. */
  private px(p: Vec): Vec {
    return this.rot ? { x: this.ox + p.y * this.k, y: this.oy + (this.scene!.state.map.w - p.x) * this.k } : { x: this.ox + p.x * this.k, y: this.oy + p.y * this.k }
  }
  toBoard(x: number, y: number): Vec {
    const a = (x - this.ox) / this.k, b = (y - this.oy) / this.k
    return this.rot ? { x: (this.scene?.state.map.w ?? 0) - b, y: a } : { x: a, y: b }
  }
  toScreen(p: Vec): Vec { return this.px(p) }
  pick(): string | null { return null }
  rotate() { /* la carta 2D no gira */ }
  setEyes() { /* solo en 3D */ }
  look() { /* solo en 3D */ }
  eyesInfo() { return null }
  stats() { return null }
  toggleTop() { this.fit() }
  focus(p: Vec, force = false) {
    const q = this.px(p), i = this.inset, x0 = i.left + 40, x1 = this.w - i.right - 40, y0 = i.top + 40, y1 = this.h - i.bottom - 40
    if (!force && q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1) return
    this.pan((x0 + x1) / 2 - q.x, (y0 + y1) / 2 - q.y)
  }
  scale() { return this.k }
  pan(dx: number, dy: number) { this.ox += dx; this.oy += dy; this.touched = true; this.clamp(); this.dirty() }
  zoom(f: number, x: number, y: number) {
    const k = Math.max(5, Math.min(70, this.k * f)), r = k / this.k
    this.ox = x - (x - this.ox) * r; this.oy = y - (y - this.oy) * r; this.k = k
    this.touched = true; this.clamp(); this.dirty()
  }
  private clamp() {
    if (!this.scene) return
    const m = 90
    this.ox = Math.max(m - this.bw * this.k, Math.min(this.w - m, this.ox))
    this.oy = Math.max(m - this.bh * this.k, Math.min(this.h - m, this.oy))
  }
  /** Aplica la transformación tablero→pantalla para trazar en pulgadas. */
  private boardSpace() {
    const g = this.g, d = this.dpr, k = this.k * d
    if (this.rot) g.setTransform(0, -k, k, 0, this.ox * d, (this.oy + this.bh * this.k) * d)
    else g.setTransform(k, 0, 0, k, this.ox * d, this.oy * d)
  }
  private screenSpace() { this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0) }

  /* ---------- Animación ---------- */
  play(ev: GameEvent[], before: GameState, after: GameState) {
    if (!this.scene?.motion) return
    const now = performance.now()
    let at = now
    for (const e of ev) {
      if (e.t === 'move' || e.t === 'chargeRoll') {
        const mv = makeMove(e, before, after, at)
        if (!mv) continue
        this.anims.set(e.unit, mv)
        at += 380
      } else if (e.t === 'volley') {
        const a = before.units.find(x => x.id === e.unit)!, src = after.units.find(x => x.id === e.unit)!, b = before.units.find(x => x.id === e.target)!, dst = after.units.find(x => x.id === e.target)!
        const pa = src.figures.length ? center(src) : center(a), pb = dst.figures.length ? center(dst) : center(b)
        this.fx.push({ t0: at, ms: 520, kind: e.kind === 'choque' ? 'golpe' : 'tiro', a: pa, b: pb, side: a.owner })
        const txt = e.destroyed ? 'Destruida' : e.kills ? `−${e.damage} (${e.kills} ${e.kills === 1 ? 'baja' : 'bajas'})` : e.damage ? `−${e.damage}` : 'Sin daño'
        this.fx.push({ t0: at + 300, ms: 1500, kind: 'texto', a: pb, b: pb, text: txt, side: a.owner })
        at += 650
      }
    }
    this.dirty()
  }
  /* ---------- Dibujo ---------- */
  private frame = () => {
    this.raf = 0
    const sc = this.scene
    if (!sc) return
    const now = performance.now(), g = this.g, s = sc.state
    this.screenSpace()
    g.fillStyle = C.paper; g.fillRect(0, 0, this.w, this.h)
    this.boardSpace()
    this.drawBed(s)
    this.drawTerrain(s)
    if (s.phase === 'despliegue') this.drawZones(s)
    this.drawFuentes(s)
    if (sc.vision) { this.g.save(); this.g.beginPath(); this.g.rect(0, 0, s.map.w, s.map.h); this.g.clip(); paintVision(this.g, sc.vision); this.g.restore() }
    if (sc.reach) this.drawReach(sc)
    this.drawRanges(sc)
    this.drawUnits(sc, now)
    if (sc.ghost) this.drawGhost(sc)
    for (const m of sc.marks ?? []) { const q = this.px(m.pos), g = this.g; for (const [c, w] of [['#14303b', 6], ['#e0a100', 3]] as const) { g.beginPath(); g.arc(q.x, q.y, m.r * this.k, 0, 7); g.strokeStyle = c; g.lineWidth = w; g.stroke() } }
    const th = sc.ghost?.pinned ? sc.ghost.threats : undefined
    if (th) for (const u of sc.state.units) { const c = th.charge.find(x => x.id === u.id); if ((c || th.shoot.includes(u.id)) && onTable(u)) { const q = this.px(center(u)); this.chip(q.x, q.y + 26, c ? `Carga ${Math.round(c.chance * 100)} %` : 'Le verá', '#3b1512', '#ffb3a8', 11) } }
    this.drawTargets(sc)
    if (sc.measure) this.drawMeasure(sc.measure)
    this.drawFx(now)
    this.drawFrame(s)
    for (const [k, a] of this.anims) if (now > a.t0 + a.ms) this.anims.delete(k)
    this.fx = this.fx.filter(f => now < f.t0 + f.ms)
    if (this.anims.size || this.fx.length) this.dirty()
  }
  private poly(p: Vec[]) { const g = this.g; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath() }

  private drawBed(s: GameState) {
    const g = this.g, m = s.map
    if (this.relief?.map !== m) {
      const cell = 0.8, cols = Math.ceil(m.w / cell) + 1, rows = Math.ceil(m.h / cell) + 1, seed = m.id.length * 13 + m.w
      const v = new Float32Array(cols * rows)
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) v[j * cols + i] = relief(i * cell / 13, j * cell / 13, seed)
      const mk = (ls: number[]) => { const p = new Path2D(); for (const l of ls) for (const [a, b] of isoSegments((i, j) => v[j * cols + i], cols, rows, l, cell)) { p.moveTo(a.x, a.y); p.lineTo(b.x, b.y) } return p }
      const marks: { p: Vec; n: string }[] = []
      for (let y = 4; y < m.h - 1; y += 6.5) for (let x = 3 + ((y * 7) % 5); x < m.w - 2; x += 8.5) marks.push({ p: { x, y }, n: String(Math.round(relief(x / 13, y / 13, seed) * 42)) })
      this.relief = { map: m, low: mk([0.3, 0.36, 0.42, 0.54, 0.6, 0.66, 0.72]), high: mk([0.48]), marks }
    }
    g.fillStyle = C.bed; g.fillRect(0, 0, m.w, m.h)
    g.save(); g.beginPath(); g.rect(0, 0, m.w, m.h); g.clip()
    g.strokeStyle = C.line; g.lineWidth = 0.7 / this.k; g.stroke(this.relief.low)
    g.lineWidth = 1.5 / this.k; g.stroke(this.relief.high)
    g.strokeStyle = 'rgba(20,48,59,.1)'; g.lineWidth = 1 / this.k; g.beginPath()
    for (let x = 6; x < m.w; x += 6) { g.moveTo(x, 0); g.lineTo(x, m.h) }
    for (let y = 6; y < m.h; y += 6) { g.moveTo(0, y); g.lineTo(m.w, y) }
    g.stroke(); g.restore()
    if (this.k > 9) {
      this.screenSpace(); g.fillStyle = 'rgba(20,48,59,.34)'; g.font = `italic ${Math.min(13, this.k * 0.75)}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'
      for (const q of this.relief.marks) { const p = this.px(q.p); g.fillText(q.n, p.x, p.y) }
      this.boardSpace()
    }
  }
  private drawTerrain(s: GameState) {
    const g = this.g, lv = tide(s), px = 1 / this.k
    const order = { canal: 0, coral: 1, espigon: 2, pecio: 3, roca: 4 }
    for (const t of s.map.terrain.slice().sort((a, b) => order[a.kind] - order[b.kind])) {
      const xs = t.poly.map(p => p.x), ys = t.poly.map(p => p.y)
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      this.poly(t.poly)
      g.save()
      if (t.kind === 'canal') {
        g.fillStyle = C.water[lv]; g.fill(); g.strokeStyle = '#3c7f9c'; g.lineWidth = 1.4 * px
        if (lv === 0) g.setLineDash([5 * px, 4 * px])
        g.stroke(); g.setLineDash([]); g.clip()
        if (lv > 0) {
          g.strokeStyle = lv === 2 ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.55)'; g.lineWidth = 1.2 * px; g.beginPath()
          for (let y = y0; y < y1; y += lv === 2 ? 1.3 : 2.4) for (let x = x0 + ((y * 3) % 2); x < x1; x += 3) { g.moveTo(x, y); g.quadraticCurveTo(x + 0.4, y - 0.35, x + 0.8, y); g.quadraticCurveTo(x + 1.2, y + 0.35, x + 1.6, y) }
          g.stroke()
        }
      } else if (t.kind === 'coral') {
        g.fillStyle = C.coral; g.fill(); g.strokeStyle = '#4d7a3d'; g.lineWidth = 1.5 * px; g.setLineDash([1.5 * px, 3.5 * px]); g.lineCap = 'round'; g.stroke(); g.setLineDash([]); g.clip()
        g.strokeStyle = 'rgba(48,88,38,.75)'; g.lineWidth = 1.3 * px; g.beginPath()
        for (let y = y0 + 0.5; y < y1; y += 1.3) for (let x = x0 + (Math.round(y / 1.3) % 2 ? 0.3 : 1); x < x1; x += 1.5) { g.moveTo(x - 0.25, y); g.lineTo(x + 0.25, y); g.moveTo(x, y - 0.25); g.lineTo(x, y + 0.25) }
        g.stroke()
      } else if (t.kind === 'espigon') {
        g.fillStyle = '#6d7268'; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 1.5 * px; g.stroke()
        const a = t.poly[0], b = t.poly[1], c = t.poly[2], long = dist(a, b) > dist(b, c)
        const p = long ? { x: (a.x + t.poly[3].x) / 2, y: (a.y + t.poly[3].y) / 2 } : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        const q = long ? { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 } : { x: (c.x + t.poly[3].x) / 2, y: (c.y + t.poly[3].y) / 2 }
        g.strokeStyle = C.land; g.lineWidth = 0.28; g.lineCap = 'butt'; g.setLineDash([0.5, 0.45]); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke()
      } else if (t.kind === 'pecio') {
        g.fillStyle = C.hull; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2 * px; g.stroke(); g.clip()
        const [a, b, c, d] = t.poly, w = dist(a, b), h = dist(b, c), long = w >= h
        const P = (u: number, v: number) => ({ x: a.x + (b.x - a.x) * u + (d.x - a.x) * v, y: a.y + (b.y - a.y) * u + (d.y - a.y) * v })
        g.strokeStyle = 'rgba(20,48,59,.5)'; g.lineWidth = 1.2 * px; g.beginPath()
        const n = Math.round(Math.max(w, h) / 1.1)
        for (let i = 1; i < n; i++) { const p = long ? P(i / n, 0.12) : P(0.12, i / n), q = long ? P(i / n, 0.88) : P(0.88, i / n); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y) }
        const p = long ? P(0, 0.5) : P(0.5, 0), q = long ? P(1, 0.5) : P(0.5, 1); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke()
      } else {
        g.fillStyle = C.land; g.fill(); g.strokeStyle = C.landInk; g.lineWidth = 2 * px; g.stroke()
        const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
        g.lineWidth = 1 * px
        for (const k of [0.7, 0.42]) { this.poly(t.poly.map(p => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k }))); g.stroke() }
      }
      g.restore()
    }
  }
  private drawZones(s: GameState) {
    const g = this.g, m = s.map
    for (const p of [0, 1]) {
      const x = p ? m.w - m.deploy : 0
      g.globalAlpha = p === s.active ? 0.2 : 0.09; g.fillStyle = C.side[p]; g.fillRect(x, 0, m.deploy, m.h); g.globalAlpha = 1
      g.strokeStyle = C.side[p]; g.lineWidth = 2 / this.k; g.setLineDash([8 / this.k, 5 / this.k]); g.beginPath(); const e = p ? x : m.deploy; g.moveTo(e, 0); g.lineTo(e, m.h); g.stroke(); g.setLineDash([])
    }
  }
  private drawFuentes(s: GameState) {
    const g = this.g
    for (const f of s.fuentes) {
      const c = controller(s, f), col = c === null ? C.ink : C.side[c]
      g.beginPath(); g.arc(f.pos.x, f.pos.y, FUENTE_RANGE, 0, 7); g.globalAlpha = c === null ? 0.1 : 0.2; g.fillStyle = c === null ? C.white : C.side[c]; g.fill(); g.globalAlpha = 1
      g.strokeStyle = col; g.lineWidth = 1.8 / this.k; g.setLineDash([6 / this.k, 4 / this.k]); g.stroke(); g.setLineDash([])
      this.screenSpace()
      const p = this.px(f.pos), r = Math.max(10, Math.min(20, this.k * 0.95))
      g.beginPath()
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, q = i % 4 === 0 ? r * 1.45 : i % 2 === 0 ? r * 1.12 : r * 0.92; g.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q) }
      g.closePath(); g.fillStyle = c === null ? C.white : C.side[c]; g.fill(); g.strokeStyle = c === null ? C.ink : C.white; g.lineWidth = 1.5; g.stroke()
      g.fillStyle = c === null ? C.ink : C.white; g.font = `700 ${r * 1.15}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(f.value), p.x, p.y + r * 0.06)
      this.boardSpace()
    }
  }
  private drawReach(sc: BoardScene) {
    const g = this.g, { field, walk, run } = sc.reach!
    if (this.reachCache?.field !== field) {
      const { cols, rows } = field.grid, get = (i: number, j: number) => field.dist[j * cols + i]
      const iso = (l: number) => { const p = new Path2D(); for (const [a, b] of isoSegments(get, cols, rows, l, 0.5)) { p.moveTo(a.x, a.y); p.lineTo(b.x, b.y) } return p }
      const area = new Path2D()
      for (let j = 0; j < rows; j++) { let st = -1; for (let i = 0; i <= cols; i++) { const inn = i < cols && get(i, j) <= run; if (inn && st < 0) st = i; if (!inn && st >= 0) { area.rect(st * 0.5 - 0.25, j * 0.5 - 0.25, (i - st) * 0.5, 0.5); st = -1 } } }
      this.reachCache = { field, walk: iso(walk), run: iso(run), area }
    }
    const rc = this.reachCache
    g.fillStyle = 'rgba(255,254,249,.38)'; g.fill(rc.area)
    g.lineCap = 'round'; g.strokeStyle = C.ink
    if (run > walk) { g.lineWidth = 1.6 / this.k; g.globalAlpha = 0.75; g.setLineDash([5 / this.k, 5 / this.k]); g.stroke(rc.run); g.setLineDash([]); g.globalAlpha = 1 }
    g.lineWidth = 2.4 / this.k; g.stroke(rc.walk)
  }
  private drawRanges(sc: BoardScene) {
    const u = sc.state.units.find(x => x.id === sc.selectedId)
    if (!u || !sc.ranges.length) return
    const g = this.g, c = sc.ghost?.ok ? sc.ghost.to : onTable(u) ? center(u) : null
    if (!c) return
    g.save(); g.beginPath(); g.rect(0, 0, sc.state.map.w, sc.state.map.h); g.clip()
    for (const r of sc.ranges) {
      g.beginPath(); g.arc(c.x, c.y, r, 0, 7); g.strokeStyle = C.bad; g.globalAlpha = 0.75; g.lineWidth = 1.5 / this.k; g.setLineDash([10 / this.k, 4 / this.k, 2 / this.k, 4 / this.k]); g.stroke()
    }
    g.restore(); g.setLineDash([]); g.globalAlpha = 1
    this.screenSpace(); g.font = `600 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (const r of sc.ranges) { const p = this.px({ x: c.x + (u.owner ? -r : r), y: c.y }); if (p.x > 14 && p.x < this.w - 14 && p.y > 0 && p.y < this.h) this.chip(p.x, p.y, `${r}″`, C.white, C.bad) }
    this.boardSpace()
  }
  private chip(x: number, y: number, text: string, bg: string, fg: string, size = 12) {
    const g = this.g
    g.font = `650 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    const w = g.measureText(text).width + 12, h = size + 8
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 4); g.fillStyle = bg; g.fill(); g.strokeStyle = fg; g.lineWidth = 1; g.stroke()
    g.fillStyle = fg; g.fillText(text, x, y + 0.5)
  }

  private token(p: Vec, r: number, side: number, tag: string, o: { hp?: number; max?: number; dim?: boolean; special?: boolean; ghost?: boolean; ok?: boolean }) {
    const g = this.g, c = this.px(p), R = r * this.k
    g.save()
    if (o.ghost) g.globalAlpha = 0.72
    g.beginPath(); g.arc(c.x, c.y, R, 0, 7)
    if (!o.ghost && R > 5) { g.shadowColor = 'rgba(20,48,59,.35)'; g.shadowBlur = R * 0.3; g.shadowOffsetY = R * 0.12 }
    const col = o.ghost && o.ok === false ? C.bad : C.side[side]
    g.fillStyle = side === 0 ? col : C.white; g.fill()
    g.shadowColor = 'transparent'
    // El bando también se distingue por la forma del relleno, no solo por el color.
    g.lineWidth = side === 0 ? Math.max(1, R * 0.1) : Math.max(1.5, R * 0.24); g.strokeStyle = side === 0 ? C.white : col
    g.beginPath(); g.arc(c.x, c.y, R - g.lineWidth / 2, 0, 7); g.stroke()
    if (o.ghost) { g.setLineDash([4, 3]); g.lineWidth = 1.5; g.strokeStyle = C.ink; g.beginPath(); g.arc(c.x, c.y, R + 1, 0, 7); g.stroke(); g.setLineDash([]) }
    const ink = side === 0 ? C.white : col
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = Math.max(1, R * 0.15); g.lineCap = 'round'; g.lineJoin = 'round'
    const q = R * 0.42, at = (x: number, y: number): [number, number] => [c.x + x * q, c.y + y * q]
    g.beginPath()
    if (tag === 'lider') { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, z = i % 2 ? 0.48 : 1.15; g.lineTo(...at(Math.cos(a) * z, Math.sin(a) * z)) } g.closePath(); g.fill() }
    else if (tag === 'coloso') { g.moveTo(...at(-1, 0.75)); g.lineTo(...at(-1, -0.2)); g.lineTo(...at(-0.45, -0.9)); g.lineTo(...at(0.45, -0.9)); g.lineTo(...at(1, -0.2)); g.lineTo(...at(1, 0.75)); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(...at(-1, 0.1)); g.lineTo(...at(1, 0.1)); g.stroke() }
    else if (tag === 'montada') { g.moveTo(...at(-1, 0.6)); g.lineTo(...at(0.1, -0.9)); g.lineTo(...at(0.1, 0.6)); g.closePath(); g.moveTo(...at(-1, 1)); g.lineTo(...at(1, 1)); g.stroke() }
    else if (o.special) { g.moveTo(...at(-0.7, 0.7)); g.lineTo(...at(0.7, -0.7)); g.moveTo(...at(-0.7, -0.7)); g.lineTo(...at(0.7, 0.7)); g.stroke() }
    else { g.arc(c.x, c.y, Math.max(1, q * 0.55), 0, 7); g.fill() }
    if (o.max && o.max > 1 && o.hp !== undefined && o.hp < o.max && R > 4) {
      g.beginPath(); g.arc(c.x, c.y, R + 2.5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * o.hp) / o.max); g.strokeStyle = C.gold; g.lineWidth = Math.max(2, R * 0.16); g.stroke()
    }
    if (o.dim) { g.globalAlpha = 0.42; g.beginPath(); g.arc(c.x, c.y, R + 0.5, 0, 7); g.fillStyle = C.bed; g.fill() }
    g.restore()
  }
  private drawUnits(sc: BoardScene, now: number) {
    const g = this.g, s = sc.state
    this.screenSpace()
    const labels: (() => void)[] = []
    for (const u of s.units) {
      if (!onTable(u)) continue
      const d = defOf(s, u), sel = u.id === sc.selectedId, tar = u.id === sc.targetId, hov = u.id === sc.hoverId, ready = sc.ready.has(u.id)
      const pos = u.figures.map((_, i) => figurePos(this.anims.get(u.id), u, i, now))
      if (sel || tar || hov || ready) {
        g.beginPath()
        const pad = sel || tar ? 6 : 3.5
        for (const p of pos) { const c = this.px(p); g.moveTo(c.x + d.radius * this.k + pad, c.y); g.arc(c.x, c.y, d.radius * this.k + pad, 0, 7) }
        g.fillStyle = tar ? C.bad : sel ? C.ink : hov ? 'rgba(20,48,59,.55)' : C.gold; g.fill()
        if (sel || tar) { g.beginPath(); for (const p of pos) { const c = this.px(p); g.moveTo(c.x + d.radius * this.k + pad - 2.5, c.y); g.arc(c.x, c.y, d.radius * this.k + pad - 2.5, 0, 7) } g.fillStyle = C.white; g.fill() }
      }
      const acted = s.phase === 'maniobra' ? u.moved : s.phase === 'fuego' ? u.fired : s.phase === 'choque' ? u.fought : false
      const base = d.weapons.join()
      u.figures.forEach((f, i) => this.token(pos[i], d.radius, u.owner, d.tag, { hp: f.hp, max: d.hp, dim: acted && !sel, special: f.weapons.join() !== base }))
      const top = pos.map(p => this.px(p)).reduce((a, p) => (p.y < a.y ? p : a)), cx = pos.reduce((n, p) => n + this.px(p).x, 0) / pos.length, y = top.y - d.radius * this.k - 13
      if ((sel && !sc.ghost) || tar || (hov && !sel)) labels.push(() => this.chip(cx, y - 2, `${u.name}${u.startCount > 1 ? ` · ${u.figures.length}` : ''}`, C.ink, C.white, 13))
      const st: [string, string][] = []
      if (u.pressure > 0) st.push([isBroken(s, u) ? 'Quebrada' : `P${u.pressure}`, isBroken(s, u) ? C.bad : '#8a5a00'])
      if (u.alert) st.push(['Alerta', C.ok])
      if (u.orderId && !u.alert) st.push(['Orden', C.ok])
      const low = pos.map(p => this.px(p)).reduce((a, p) => (p.y > a.y ? p : a)).y + d.radius * this.k + 11
      if (st.length && this.k > 6.5) labels.push(() => { let x = cx - (st.length - 1) * 24; for (const [t, col] of st) { this.chip(x, low, t, C.white, col, 11); x += 48 } })
    }
    labels.forEach(f => f())
    this.boardSpace()
  }
  private drawGhost(sc: BoardScene) {
    const gh = sc.ghost!, g = this.g, u = sc.state.units.find(x => x.id === sc.selectedId)
    if (!u) return
    const d = defOf(sc.state, u)
    if (gh.plan?.ok) {
      g.strokeStyle = C.ink; g.lineWidth = 2.5 / this.k; g.lineJoin = 'round'; g.setLineDash([7 / this.k, 5 / this.k]); g.beginPath(); gh.plan.path.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); g.setLineDash([])
    }
    this.screenSpace()
    if (gh.ok) gh.spots.forEach(p => this.token(p, d.radius, u.owner, d.tag, { ghost: true, ok: true }))
    else this.token(gh.to, d.radius, u.owner, d.tag, { ghost: true, ok: false })
    const p = this.px(gh.to), y = Math.max(20 + this.inset.top, p.y - (d.radius + (u.figures.length > 1 ? 2.4 : 0.6)) * this.k - 12)
    const x = Math.max(80, Math.min(this.w - 80, p.x))
    if (gh.plan?.ok) this.chip(x, y, `${gh.plan.cost.toFixed(1)}″ · ${gh.plan.runs ? 'corre' : 'avanza'}`, C.ink, C.white, 13)
    else if (!gh.ok) this.chip(x, y, gh.reason ?? 'No se puede', C.bad, C.white, 13)
    this.boardSpace()
  }
  private drawTargets(sc: BoardScene) {
    const g = this.g, s = sc.state, me = s.units.find(x => x.id === sc.selectedId)
    if (!me) return
    const from = sc.ghost?.ok ? sc.ghost.to : onTable(me) ? center(me) : null
    if (!from) return
    this.screenSpace()
    for (const t of sc.targets) {
      const u = s.units.find(x => x.id === t.id)
      if (!u || !onTable(u)) continue
      const a = this.px(from), b = this.px(center(u)), hot = t.id === sc.targetId
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.strokeStyle = C.white; g.lineWidth = hot ? 5 : 3; g.globalAlpha = 0.8; g.stroke()
      g.strokeStyle = C.bad; g.lineWidth = hot ? 2.6 : 1.3; if (!hot) g.setLineDash([5, 5]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1
      if (t.label) this.chip(b.x, b.y, t.label, hot ? C.bad : C.white, hot ? C.white : C.bad, 13)
    }
    this.boardSpace()
  }
  private drawMeasure({ a, b }: { a: Vec; b: Vec }) {
    const g = this.g
    this.screenSpace()
    const p = this.px(a), q = this.px(b), L = dist(a, b)
    g.strokeStyle = C.white; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke()
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke()
    const nx = -(q.y - p.y) / (L * this.k || 1), ny = (q.x - p.x) / (L * this.k || 1)
    g.beginPath(); for (let i = 0; i <= L; i++) { const t = L ? i / L : 0, z = i % 6 === 0 ? 8 : 4, x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t; g.moveTo(x - nx * z, y - ny * z); g.lineTo(x + nx * z, y + ny * z) } g.lineWidth = 1.4; g.stroke()
    this.chip((p.x + q.x) / 2, (p.y + q.y) / 2 - 18, `${L.toFixed(1)}″`, C.ink, C.white, 15)
    this.boardSpace()
  }
  private drawFx(now: number) {
    const g = this.g
    this.screenSpace()
    for (const f of this.fx) {
      const t = (now - f.t0) / f.ms
      if (t < 0 || t > 1) continue
      const a = this.px(f.a), b = this.px(f.b)
      if (f.kind === 'texto') { g.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3; this.chip(b.x, b.y - 26 - (1 - (1 - t) ** 3) * 22, f.text!, C.bad, C.white, 15); g.globalAlpha = 1 }
      else if (f.kind === 'tiro') {
        for (let i = 0; i < 4; i++) { const p = t * 1.7 - i * 0.18; if (p < 0 || p > 1) continue; const q = Math.max(0, p - 0.12), off = (i - 1.5) * 5; g.strokeStyle = C.white; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q + off); g.lineTo(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p + off); g.stroke(); g.strokeStyle = C.side[f.side]; g.lineWidth = 2.5; g.stroke() }
      } else { const r = 10 + t * 34; g.globalAlpha = 1 - t; g.strokeStyle = C.side[f.side]; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 6; i++) { const an = i * 1.047 + 0.3; g.moveTo(b.x + Math.cos(an) * r * 0.6, b.y + Math.sin(an) * r * 0.6); g.lineTo(b.x + Math.cos(an) * r, b.y + Math.sin(an) * r) } g.stroke(); g.globalAlpha = 1 }
    }
    this.boardSpace()
  }
  /** Marco graduado de carta: cada tramo mide 6″. */
  private drawFrame(s: GameState) {
    const g = this.g, m = s.map, t = 6 / this.k
    g.strokeStyle = C.ink; g.lineWidth = 1.2 / this.k; g.strokeRect(0, 0, m.w, m.h); g.strokeRect(-t, -t, m.w + 2 * t, m.h + 2 * t)
    g.fillStyle = C.ink
    for (let x = 0; x < m.w; x += 12) { const w = Math.min(6, m.w - x); g.fillRect(x, -t, w, t); g.fillRect(x, m.h, w, t) }
    for (let y = 0; y < m.h; y += 12) { const h = Math.min(6, m.h - y); g.fillRect(-t, y, t, h); g.fillRect(m.w, y, t, h) }
  }
}
