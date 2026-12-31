/** Renderizador 3D. Cumple el mismo contrato que la carta 2D; no conoce ninguna regla. */
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ability, center, controller, defOf, factionOf, isBroken, onTable, tide } from '../engine/query'
import { dist } from '../engine/geometry'
import type { GameEvent, GameMap, GameState, Unit, Vec } from '../engine/types'
import { figurePos, makeMove, progress, type MoveAnim } from '../render/anim'
import type { BoardRenderer, BoardScene, Inset } from '../render/types'
import { kitMaterial } from './kit'
import { modelFor, SIDE } from './models'
import { paintOverlay } from './overlay'
import { groundGeometry, groundY, sceneryGeometry, slabGeometry, WATER_Y, waterGeometry } from './terrain'

export type Quality = 'bajo' | 'medio' | 'alto'
const TIERS = {
  bajo: { dpr: 1, shadow: 0, detail: 0.6, tex: 12, env: false, post: false, bits: 120 },
  medio: { dpr: 1.5, shadow: 1536, detail: 1, tex: 18, env: true, post: false, bits: 240 },
  alto: { dpr: 2, shadow: 3072, detail: 1.25, tex: 28, env: true, post: true, bits: 420 },
} as const
const FONT = "'Sofia Sans Semi Condensed Variable', sans-serif"
interface Dying { geo: THREE.BufferGeometry; pos: Vec; y: number; yaw: number; t0: number; r: number; side: number }
interface Bit { p: THREE.Vector3; v: THREE.Vector3; t0: number; ms: number; size: number; color: THREE.Color; g: number; stretch: number }
interface Pop { at: Vec; y: number; text: string; t0: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), T = new THREE.Vector3(), COL = new THREE.Color()

export class Board3D implements BoardRenderer {
  readonly is3d = true
  private gl: THREE.WebGLRenderer
  private hud: HTMLCanvasElement; private h2: CanvasRenderingContext2D
  private world = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(32, 1, 1, 400)
  private composer: EffectComposer | null = null; private bloom: UnrealBloomPass | null = null
  private sun = new THREE.DirectionalLight('#ffe6bd', 3.1)
  private mat: THREE.MeshStandardMaterial; private ghostMat: THREE.MeshStandardMaterial
  private pools = new Map<THREE.BufferGeometry, THREE.InstancedMesh>()
  private bases: THREE.InstancedMesh; private rims: THREE.InstancedMesh; private bits: THREE.InstancedMesh; private lamps: THREE.InstancedMesh
  private static_: THREE.Object3D[] = []
  private water: THREE.Mesh | null = null; private time = { value: 0 }
  private layer: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; g: CanvasRenderingContext2D } | null = null
  private scene: BoardScene | null = null; private map: GameMap | null = null
  private w = 1; private h = 1; private dpr = 1; private res = 1; private inset: Inset = { top: 0, bottom: 0, left: 0, right: 0 }
  private target = new THREE.Vector3(); private az = 0; private pol = 0.8; private d = 90; private touched = false; private top = false
  private moves = new Map<string, MoveAnim>(); private yaw = new Map<string, number>(); private dying: Dying[] = []; private live: Bit[] = []; private pops: Pop[] = []; private kick = new Map<string, number>()
  private raf = 0; private dirty = true; private last = 0; private slow = 0; private dead = false
  private ray = new THREE.Raycaster(); private flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private opt: (typeof TIERS)[Quality]

  constructor(private box: HTMLElement, quality: Quality) {
    this.opt = TIERS[quality]
    this.gl = new THREE.WebGLRenderer({ antialias: !this.opt.post, powerPreference: 'high-performance' })
    this.gl.toneMapping = THREE.NeutralToneMapping; this.gl.toneMappingExposure = 1.02
    this.gl.shadowMap.enabled = this.opt.shadow > 0; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.shadowMap.autoUpdate = false
    this.gl.info.autoReset = false
    this.hud = document.createElement('canvas'); this.hud.className = 'board-hud'; this.h2 = this.hud.getContext('2d')!
    box.append(this.gl.domElement, this.hud)
    this.gl.domElement.addEventListener('webglcontextlost', this.lost)
    const sky = '#bdd3d8'
    this.world.background = new THREE.Color(sky); this.world.fog = new THREE.Fog(sky, 130, 330)
    this.world.add(new THREE.HemisphereLight('#d5e8f2', '#8b8660', this.opt.env ? 0.75 : 1.9), this.sun, this.sun.target)
    if (this.opt.env) this.world.environment = this.skyLight()
    this.world.environmentIntensity = 0.75
    if (this.opt.shadow) { this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(this.opt.shadow); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.035; this.sun.shadow.radius = 2.5 }
    this.mat = kitMaterial(); this.ghostMat = kitMaterial({ transparent: true, opacity: 0.6, depthWrite: false, emissive: '#5a6a6a' })
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, cast = false) => { const x = new THREE.InstancedMesh(g, m, n); x.count = 0; x.frustumCulled = false; x.castShadow = cast; x.receiveShadow = cast; x.setColorAt(0, COL.set('#fff')); this.world.add(x); return x }
    this.bases = inst(new THREE.CylinderGeometry(0.93, 1, 1, 28), new THREE.MeshStandardMaterial({ color: '#2b3230', roughness: 0.85 }), 400, true)
    // La marca de bando va en el canto: anillo liso (Poniente) o partido (Levante), además del color.
    this.rims = inst(new THREE.TorusGeometry(0.95, 0.07, 6, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.45, emissive: '#fff', emissiveIntensity: 0.06 }), 400)
    this.bits = inst(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), this.opt.bits)
    this.lamps = inst(new THREE.SphereGeometry(0.3, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: '#fff', emissiveIntensity: 0.1 }), 12)
    if (this.opt.post) {
      this.composer = new EffectComposer(this.gl, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
      this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.5, 1.05)
      this.composer.addPass(new RenderPass(this.world, this.cam)); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass())
    }
    this.raf = requestAnimationFrame(this.frame)
  }
  private lost = (e: Event) => { e.preventDefault(); this.box.dispatchEvent(new CustomEvent('gl-lost', { bubbles: true })) }
  /** Cielo de atardecer sencillo como luz ambiente. */
  private skyLight() {
    const sc = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), c: number[] = [], p = g.attributes.position, up = new THREE.Color('#7fb0d6'), mid = new THREE.Color('#fff0d6'), low = new THREE.Color('#6e6a4c')
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; COL.copy(mid).lerp(y > 0 ? up : low, Math.min(1, Math.abs(y) * 2)); c.push(COL.r, COL.g, COL.b) }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })))
    const sun = new THREE.Mesh(new THREE.SphereGeometry(6), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 11, 7) })); sun.position.set(-26, 26, 20); sc.add(sun)
    const gen = new THREE.PMREMGenerator(this.gl), t = gen.fromScene(sc, 0.03).texture; gen.dispose(); g.dispose(); return t
  }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); this.clearWorld()
    this.gl.domElement.removeEventListener('webglcontextlost', this.lost)
    for (const m of [...this.pools.values(), this.bases, this.rims, this.bits, this.lamps]) m.dispose()
    this.mat.dispose(); this.ghostMat.dispose(); this.world.environment?.dispose(); this.composer?.dispose(); this.bloom?.dispose(); this.gl.dispose(); this.gl.forceContextLoss()
    this.gl.domElement.remove(); this.hud.remove()
  }

  /* ---------- Mundo ---------- */
  private clearWorld() {
    for (const o of this.static_) { this.world.remove(o); if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (o.material !== this.mat) (o.material as THREE.Material).dispose() } }
    this.static_ = []; this.water = null; this.layer?.tex.dispose(); this.layer = null
  }
  private buildWorld(s: GameState) {
    this.clearWorld(); const m = s.map; this.map = m
    const add = (g: THREE.BufferGeometry, mat: THREE.Material, cast: boolean) => { const x = new THREE.Mesh(g, mat); x.castShadow = cast; x.receiveShadow = true; this.world.add(x); this.static_.push(x); return x }
    const ground = groundGeometry(m)
    add(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, ...(this.opt.env ? { bumpMap: grain(), bumpScale: 1.6 } : {}) }), false)
    add(slabGeometry(m), this.mat, false); add(sceneryGeometry(m, s.fuentes, this.opt.detail), this.mat, true)
    const cv = document.createElement('canvas'), k = this.opt.tex; cv.width = m.w * k; cv.height = m.h * k
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, this.gl.capabilities.getMaxAnisotropy())
    this.layer = { cv, tex, g: cv.getContext('2d')! }
    const lay = add(ground.clone().translate(0, 0.035, 0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false); lay.receiveShadow = false; lay.renderOrder = 2
    const w = waterGeometry(m)
    if (w) { this.water = add(w, this.waterMat(0.8), false); this.water.position.y = WATER_Y[tide(s)]; this.water.renderOrder = 1 }
    const sea = add(new THREE.RingGeometry(1, 330, 48).rotateX(-Math.PI / 2), this.waterMat(1), false); sea.position.y = -2.05
    const R = Math.hypot(m.w, m.h) / 2 + 2; this.sun.position.set(-R * 0.62, R * 0.95, R * 0.55); const c = this.sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = R * 3; c.updateProjectionMatrix()
  }
  private waterMat(opacity: number) {
    const m = new THREE.MeshStandardMaterial({ color: opacity < 1 ? '#3f8fa6' : '#5b9db0', roughness: 0.16, metalness: 0.05, transparent: opacity < 1, opacity })
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = this.time
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uT;')
        .replace('#include <normal_fragment_maps>', 'vec2 q = vW.xz; vec2 n2 = vec2(cos(q.x*1.7 + uT*1.1 + sin(q.y*1.3))*.5 + cos(q.x*3.9 - q.y*2.3 + uT*1.7)*.35, cos(q.y*1.9 - uT*.9 + sin(q.x*1.1))*.5 + cos(q.y*4.3 + q.x*1.9 + uT*1.5)*.35) * .16; normal = normalize(normal + (viewMatrix * vec4(n2.x, 0., n2.y, 0.)).xyz);')
    }
    return m
  }

  /* ---------- Cámara ---------- */
  resize(w: number, h: number, dpr: number, inset: Inset) {
    const o = this.inset, changed = w !== this.w || h !== this.h || inset.top !== o.top || inset.bottom !== o.bottom || inset.left !== o.left || inset.right !== o.right
    this.w = Math.max(1, w); this.h = Math.max(1, h); this.dpr = dpr; this.inset = inset; this.applySize()
    if (changed && !this.touched) this.fit(); this.invalidate()
  }
  private applySize() {
    const r = Math.min(this.dpr, this.opt.dpr) * this.res
    this.gl.setPixelRatio(r); this.gl.setSize(this.w, this.h); this.composer?.setPixelRatio(r); this.composer?.setSize(this.w, this.h)
    const d = Math.min(this.dpr, 2); this.hud.width = this.w * d; this.hud.height = this.h * d; this.hud.style.width = `${this.w}px`; this.hud.style.height = `${this.h}px`
    this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix()
  }
  private invalidate() { this.dirty = true }
  private place() {
    const s = Math.sin(this.pol)
    this.cam.position.set(this.target.x + this.d * s * Math.sin(this.az), this.target.y + this.d * Math.cos(this.pol), this.target.z + this.d * s * Math.cos(this.az))
    // Cerca del cenit el vector «arriba» habitual degenera.
    this.cam.up.set(-Math.sin(this.az) * Math.cos(this.pol), Math.sin(this.pol), -Math.cos(this.az) * Math.cos(this.pol)); this.cam.lookAt(this.target); this.cam.updateMatrixWorld()
  }
  private get free() { const i = this.inset; return { x: i.left, y: i.top, w: Math.max(60, this.w - i.left - i.right), h: Math.max(60, this.h - i.top - i.bottom) } }
  fit() {
    if (!this.map) return
    const f = this.free, tall = f.w / f.h < 1, m = this.map
    this.az = tall ? -Math.PI / 2 : 0; this.pol = this.top ? 0.02 : tall ? 0.6 : 0.78; this.touched = false
    const box = () => { this.place(); const xs: number[] = [], ys: number[] = []; for (const x of [0, m.w]) for (const y of [0, m.h]) for (const z of [0, 1.5]) { const p = this.toScreen({ x, y }, z); xs.push(p.x); ys.push(p.y) } return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } }
    this.target.set(0, 0, 0); let lo = 20, hi = 320
    for (let i = 0; i < 18; i++) { this.d = (lo + hi) / 2; const b = box(); if (b.x1 - b.x0 > f.w - 16 || b.y1 - b.y0 > f.h - 16) lo = this.d; else hi = this.d }
    this.d = hi
    for (let i = 0; i < 6; i++) { const b = box(), c = this.toBoard((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), g = this.toBoard(f.x + f.w / 2, f.y + f.h / 2); this.target.x += c.x - g.x; this.target.z += c.y - g.y }
    this.place(); this.invalidate()
  }
  toggleTop() { this.top = !this.top; this.fit() }
  toScreen(p: Vec, y = 0): Vec { T.set(p.x - (this.map?.w ?? 0) / 2, y, p.y - (this.map?.h ?? 0) / 2).project(this.cam); return { x: (T.x * 0.5 + 0.5) * this.w, y: (0.5 - T.y * 0.5) * this.h } }
  private aim(px: number, py: number) { this.ray.setFromCamera(new THREE.Vector2((px / this.w) * 2 - 1, 1 - (py / this.h) * 2), this.cam); return this.ray.ray }
  toBoard(px: number, py: number): Vec {
    const hit = this.aim(px, py).intersectPlane(this.flat, new THREE.Vector3()) ?? new THREE.Vector3(1e4, 0, 1e4)
    return { x: hit.x + (this.map?.w ?? 0) / 2, y: hit.z + (this.map?.h ?? 0) / 2 }
  }
  scale() { const f = this.free, a = this.toBoard(f.x + f.w / 2 - 10, f.y + f.h / 2), b = this.toBoard(f.x + f.w / 2 + 10, f.y + f.h / 2); return 20 / Math.max(0.05, dist(a, b)) }
  /** Localiza la figura bajo el puntero contando su altura. */
  pick(px: number, py: number, slop = 0): string | null {
    const s = this.scene?.state; if (!s) return null
    const r = this.aim(px, py), a = new THREE.Vector3(), b = new THREE.Vector3(), on = new THREE.Vector3(), seg = new THREE.Vector3(); let best: string | null = null, bd = Infinity
    for (const u of s.units) { if (!onTable(u)) continue; const d = defOf(s, u), hgt = this.height(s, u); for (const f of u.figures) { const y = groundY(s.map, f.pos); a.set(f.pos.x - s.map.w / 2, y, f.pos.y - s.map.h / 2); b.copy(a).setY(y + hgt); if (r.distanceSqToSegment(a, b, on, seg) <= (d.radius * 0.85 + slop) ** 2) { const z = on.distanceTo(r.origin); if (z < bd) { bd = z; best = u.id } } } }
    return best
  }
  private height(s: GameState, u: Unit) { return modelFor(factionOf(s, u.owner), defOf(s, u), u.owner, false, this.opt.detail).boundingBox!.max.y * 0.85 }
  pan(dx: number, dy: number) { const c = this.toBoard(this.w / 2, this.h / 2), n = this.toBoard(this.w / 2 - dx, this.h / 2 - dy); this.target.x += n.x - c.x; this.target.z += n.y - c.y; this.moved() }
  zoom(f: number, px: number, py: number) { const a = this.toBoard(px, py); this.d = Math.max(14, Math.min(260, this.d / f)); this.place(); const b = this.toBoard(px, py); this.target.x += a.x - b.x; this.target.z += a.y - b.y; this.moved() }
  rotate(dx: number, dy: number) { this.top = false; this.az -= dx; this.pol = Math.max(0.05, Math.min(1.3, this.pol - dy)); this.moved() }
  private moved() { const m = this.map; if (m) { this.target.x = THREE.MathUtils.clamp(this.target.x, -m.w / 2, m.w / 2); this.target.z = THREE.MathUtils.clamp(this.target.z, -m.h / 2, m.h / 2) } this.touched = true; this.place(); this.invalidate() }

  /* ---------- Escena ---------- */
  setScene(s: BoardScene) {
    const fresh = this.map !== s.state.map; this.scene = s
    if (fresh) { this.buildWorld(s.state); this.yaw.clear(); this.fit() }
    if (this.layer) { paintOverlay(this.layer.g, this.opt.tex, s); this.layer.tex.needsUpdate = true }
    this.gl.shadowMap.needsUpdate = true; this.invalidate()
  }
  play(ev: GameEvent[], before: GameState, after: GameState) {
    let at = performance.now(); const motion = this.scene?.motion
    const unit = (s: GameState, id: string) => s.units.find(u => u.id === id)!
    const face = (id: string, a: Vec, b: Vec) => { if (dist(a, b) > 0.2) this.yaw.set(id, -Math.atan2(b.y - a.y, b.x - a.x)) }
    for (const e of ev) {
      if (e.t === 'move' || e.t === 'chargeRoll') {
        const mv = makeMove(e, before, after, at); if (!mv) continue
        face(e.unit, mv.path[mv.path.length - 2], mv.path[mv.path.length - 1]); if (motion) { this.moves.set(e.unit, mv); at += mv.ms * 0.8 }
      } else if (e.t === 'volley') {
        const a0 = unit(before, e.unit), a1 = unit(after, e.unit), b0 = unit(before, e.target), b1 = unit(after, e.target), A = a1.figures.length ? a1 : a0, pa = center(A), pb = center(b1.figures.length ? b1 : b0)
        face(e.unit, pa, pb); if (e.kind === 'choque') face(e.target, pb, pa)
        if (!motion) continue
        this.kick.set(e.unit, at)
        const m = after.map, V = (p: Vec, y: number) => new THREE.Vector3(p.x - m.w / 2, y + groundY(m, p), p.y - m.h / 2), hits = e.groups.reduce((n, g) => n + (g.auto ? g.pens.length : g.hits.length), 0), ya = this.height(after, a0) * 0.62, yb = this.height(after, b0) * 0.5
        const shots = Math.min(this.opt.bits / 20, Math.max(3, hits)), col = new THREE.Color(e.kind === 'choque' ? '#fff3c4' : '#ffb84a')
        for (let i = 0; i < shots; i++) {
          const f = A.figures[i % A.figures.length], g = b0.figures[i % b0.figures.length], p = V(f.pos, ya), q = V(g.pos, yb), t0 = at + i * (e.kind === 'choque' ? 25 : 38)
          if (e.kind !== 'choque') { const ms = Math.max(110, p.distanceTo(q) * 9); this.spawn({ p, v: q.clone().sub(p).divideScalar(ms / 1000), t0, ms, size: 0.07, color: col, g: 0, stretch: 7 }); this.spawn({ p: p.clone(), v: new THREE.Vector3(), t0, ms: 90, size: 0.26, color: new THREE.Color('#fff0b0'), g: 0, stretch: 1 }) }
          const land = t0 + (e.kind === 'choque' ? 120 : Math.max(110, p.distanceTo(q) * 9))
          for (let j = 0; j < 3; j++) this.spawn({ p: q.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5), t0: land, ms: 420, size: 0.05 + Math.random() * 0.06, color: j ? col : new THREE.Color('#e9e2c8'), g: 12, stretch: 1 })
        }
        const land = at + 420; const alive = new Set(b1.figures.map(f => f.id)), d = defOf(before, b0)
        // Quien cae sigue en pie hasta que llega el impacto.
        if (e.kills) for (const f of b0.figures) if (!alive.has(f.id) && !this.dying.some(x => x.pos === f.pos)) this.dying.push({ geo: this.geo(before, b0, f.weapons), pos: f.pos, y: groundY(m, f.pos), yaw: this.yawOf(b0), t0: land + Math.random() * 200, r: d.radius, side: b0.owner })
        this.pops.push({ at: pb, y: this.height(after, b0) + 0.8, text: e.destroyed ? 'Destruida' : e.kills ? `−${e.damage} (${e.kills} ${e.kills === 1 ? 'baja' : 'bajas'})` : e.damage ? `−${e.damage}` : 'Sin daño', t0: land }); at += 750
      }
    }
    this.invalidate()
  }
  private spawn(b: Bit) { if (this.live.length < this.opt.bits) this.live.push(b) }
  private yawOf(u: Unit) { return this.yaw.get(u.id) ?? (u.owner === 0 ? 0 : Math.PI) }
  private geo(s: GameState, u: Unit, weapons: string[]) { const d = defOf(s, u); return modelFor(factionOf(s, u.owner), d, u.owner, weapons.join() !== d.weapons.join(), this.opt.detail) }
  private pool(g: THREE.BufferGeometry): THREE.InstancedMesh {
    let p = this.pools.get(g)
    if (!p) { p = new THREE.InstancedMesh(g, this.mat, 72); p.castShadow = p.receiveShadow = true; p.frustumCulled = false; p.count = 0; this.world.add(p); this.pools.set(g, p) }
    return p
  }
  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, yaw: number, scale: number | THREE.Vector3, color: THREE.ColorRepresentation, tilt = 0) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    M.compose(T.set(x, y, z), Q.setFromEuler(E.set(0, yaw, tilt, 'YXZ')), typeof scale === 'number' ? S.setScalar(scale) : scale)
    mesh.setMatrixAt(mesh.count, M); mesh.setColorAt(mesh.count, COL.set(color)); mesh.count++
  }
  private frame = (now: number) => {
    if (this.dead) return
    this.raf = requestAnimationFrame(this.frame)
    const sc = this.scene, busy = this.moves.size > 0 || this.live.length > 0 || this.dying.length > 0 || this.pops.length > 0
    if (!sc) return
    const ambient = sc.motion && this.opt.env
    if (!this.dirty && !busy && (!ambient || now - this.last < 32)) return
    this.adapt(now - this.last, busy); this.last = now; this.dirty = false; this.time.value = now / 1000
    const s = sc.state, m = s.map, ox = m.w / 2, oz = m.h / 2
    if (this.water) { const y = WATER_Y[tide(s)], c = this.water.position.y; this.water.position.y = sc.motion && Math.abs(y - c) > 0.002 ? c + (y - c) * 0.05 : y; if (Math.abs(y - c) > 0.002) this.dirty = true }
    for (const p of this.pools.values()) p.count = 0
    this.bases.count = this.rims.count = this.bits.count = this.lamps.count = 0
    const labels: { u: Unit; at: Vec; y: number }[] = []
    for (const u of s.units) {
      if (!onTable(u)) continue
      const d = defOf(s, u), mv = this.moves.get(u.id), t = mv ? progress(mv, now) : 1, going = mv && t > 0 && t < 1, acted = s.phase === 'maniobra' ? u.moved : s.phase === 'fuego' ? u.fired : s.phase === 'choque' ? u.fought : false
      const tone = acted && u.id !== sc.selectedId ? '#8b9296' : '#ffffff', k = this.kick.get(u.id), rec = k && now > k && now < k + 260 ? Math.sin(((now - k) / 260) * Math.PI) : 0, yaw = this.yawOf(u), fly = !!ability(s, u, 'volador'); let mx = 0, my = 0
      u.figures.forEach((f, i) => {
        const p = figurePos(mv, u, i, now), y = groundY(m, p), ph = i * 1.7 + (f.id % 3), x = p.x - ox, z = p.y - oz; mx += p.x; my += p.y
        const hop = going ? Math.abs(Math.sin(now / 95 + ph)) * (d.tag === 'coloso' ? 0.12 : 0.16) : fly && sc.motion ? Math.sin(now / 700 + ph) * 0.1 : 0, turn = yaw + (u.figures.length > 1 ? Math.sin(ph * 2.3) * 0.14 : 0)
        this.put(this.pool(this.geo(s, u, f.weapons)), x - Math.cos(yaw) * rec * 0.14, y + 0.1 + hop, z + Math.sin(yaw) * rec * 0.14, turn, 1, tone, (going ? Math.sin(now / 95 + ph) * 0.05 : 0) + rec * 0.07)
        this.put(this.bases, x, y + 0.05, z, 0, new THREE.Vector3(d.radius, 0.1, d.radius), '#ffffff'); this.put(this.rims, x, y + 0.085, z, 0, new THREE.Vector3(d.radius, 0.8, d.radius), acted ? COL.set(SIDE[u.owner]).multiplyScalar(0.6).getHex() : SIDE[u.owner])
      })
      labels.push({ u, at: { x: mx / u.figures.length, y: my / u.figures.length }, y: this.height(s, u) })
    }
    this.dying = this.dying.filter(x => now < x.t0 + 1100)
    for (const x of this.dying) { const t = Math.max(0, (now - x.t0) / 1100), f = Math.min(1, t * 2.4); this.put(this.pool(x.geo), x.pos.x - ox, x.y + 0.1 - Math.max(0, t - 0.55) * 2.4, x.pos.y - oz, x.yaw, 1, t > 0 ? '#9a8f88' : '#ffffff', f * f * 1.45); if (t < 0.55) this.put(this.rims, x.pos.x - ox, x.y + 0.085, x.pos.y - oz, 0, new THREE.Vector3(x.r, 0.8, x.r), SIDE[x.side]) }
    const gh = sc.ghost, me = s.units.find(u => u.id === sc.selectedId)
    this.ghosts(gh && me ? (gh.ok ? gh.spots : [gh.to]) : [], me, gh?.ok ?? false, s)
    this.live = this.live.filter(b => now < b.t0 + b.ms)
    for (const b of this.live) { if (now < b.t0) continue; const t = (now - b.t0) / 1000, k = 1 - (now - b.t0) / b.ms, x = b.p.x + b.v.x * t, y = Math.max(0.03, b.p.y + b.v.y * t - b.g * t * t * 0.5), z = b.p.z + b.v.z * t, sz = b.size * (b.stretch > 1 ? 1 : 0.3 + 0.7 * k); this.put(this.bits, x, y, z, -Math.atan2(b.v.z, b.v.x), new THREE.Vector3(sz * b.stretch, sz, sz), b.color) }
    for (const f of s.fuentes) { const c = controller(s, f); this.put(this.lamps, f.pos.x - ox, groundY(m, f.pos) + 2.95, f.pos.y - oz, 0, 1, c === null ? '#fff6d8' : SIDE[c]) }
    for (const p of [...this.pools.values(), this.bases, this.rims, this.bits, this.lamps]) { p.instanceMatrix.needsUpdate = true; if (p.instanceColor) p.instanceColor.needsUpdate = true }
    for (const [k, a] of this.moves) if (now > a.t0 + a.ms) { this.moves.delete(k); this.dirty = true }
    this.pops = this.pops.filter(p => now < p.t0 + 1700)
    if (busy) this.gl.shadowMap.needsUpdate = true
    this.gl.info.reset()
    this.composer ? this.composer.render() : this.gl.render(this.world, this.cam)
    this.drawHud(sc, labels, now)
  }
  /** Baja la resolución interna si el equipo no llega; así la partida sigue fluida. */
  private adapt(ms: number, busy: boolean) {
    if (!busy || ms > 400) return
    this.slow = ms > 38 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
    if (this.slow > 24 && this.res > 0.6) { this.res = Math.max(0.6, this.res - 0.2); this.slow = 0; this.applySize() }
  }
  private ghostMesh: THREE.InstancedMesh | null = null
  private ghosts(spots: Vec[], u: Unit | undefined, ok: boolean, s: GameState) {
    const g = u && spots.length ? this.geo(s, u, defOf(s, u).weapons) : null
    if (this.ghostMesh && this.ghostMesh.geometry !== g) { this.world.remove(this.ghostMesh); this.ghostMesh.dispose(); this.ghostMesh = null }
    if (!g || !u) return
    if (!this.ghostMesh) { this.ghostMesh = new THREE.InstancedMesh(g, this.ghostMat, 32); this.ghostMesh.frustumCulled = false; this.ghostMesh.renderOrder = 3; this.world.add(this.ghostMesh) }
    this.ghostMesh.count = 0; const c = center(u), t = spots[0], yaw = onTable(u) && dist(c, t) > 0.3 ? -Math.atan2(t.y - c.y, t.x - c.x) : this.yawOf(u), r = defOf(s, u).radius
    for (const p of spots) { const y = groundY(s.map, p); this.put(this.ghostMesh, p.x - s.map.w / 2, y + 0.1, p.y - s.map.h / 2, yaw, 1, ok ? '#ffffff' : '#ff5a48'); this.put(this.rims, p.x - s.map.w / 2, y + 0.085, p.y - s.map.h / 2, 0, new THREE.Vector3(r, 0.8, r), ok ? '#fffef6' : '#e0342a') }
    this.ghostMesh.instanceMatrix.needsUpdate = true; if (this.ghostMesh.instanceColor) this.ghostMesh.instanceColor.needsUpdate = true
  }

  /* ---------- Rótulos ---------- */
  private chip(p: Vec, text: string, bg: string, fg: string, size = 12) {
    const g = this.h2; g.font = `650 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 12, h = size + 8
    g.beginPath(); g.roundRect(p.x - w / 2, p.y - h / 2, w, h, 4); g.fillStyle = bg; g.fill(); g.strokeStyle = fg; g.lineWidth = 1; g.stroke(); g.fillStyle = fg; g.fillText(text, p.x, p.y + 0.5); return w
  }
  private drawHud(sc: BoardScene, labels: { u: Unit; at: Vec; y: number }[], now: number) {
    const g = this.h2, d = this.hud.width / this.w, s = sc.state, W = '#fffef9', I = '#14303b', B = '#b3261e'
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.w, this.h)
    for (const f of s.fuentes) { const c = controller(s, f), p = this.toScreen(f.pos, groundY(s.map, f.pos) + 3.6); this.chip(p, `${f.value} PV`, c === null ? W : SIDE[c], c === null ? I : W, 12) }
    for (const { u, at, y } of labels) {
      const def = defOf(s, u), sel = u.id === sc.selectedId, big = sel || u.id === sc.targetId || u.id === sc.hoverId, p = this.toScreen(at, y + 0.9), hurt = u.figures.reduce((n, f) => n + f.hp, 0) / (u.startCount * def.hp)
      if (hurt < 1 && (def.hp > 1 || big)) { const bw = 34; g.fillStyle = I; g.fillRect(p.x - bw / 2 - 1, p.y - 3, bw + 2, 6); g.fillStyle = hurt > 0.5 ? '#3fbf8f' : hurt > 0.25 ? '#ffc83a' : '#ff6a5a'; g.fillRect(p.x - bw / 2, p.y - 2, bw * hurt, 4) }
      if (big && !(sel && sc.ghost)) this.chip({ x: p.x, y: p.y - 16 }, `${u.name}${u.startCount > 1 ? ` · ${u.figures.length}` : ''}`, I, W, 13)
      const st: [string, string][] = []; if (u.pressure) st.push([isBroken(s, u) ? 'Quebrada' : `P${u.pressure}`, isBroken(s, u) ? B : '#8a5a00']); if (u.alert) st.push(['Alerta', '#0c6b52']); else if (u.orderId) st.push(['Orden', '#0c6b52'])
      const q = this.toScreen({ x: at.x, y: at.y }, -0.2); let x = q.x - (st.length - 1) * 24; for (const [t, c] of st) { this.chip({ x, y: q.y + 20 }, t, W, c, 11); x += 48 }
    }
    for (const t of sc.targets) { const u = s.units.find(x => x.id === t.id); if (t.label && u && onTable(u)) this.chip(this.toScreen(center(u), 0.8), t.label, t.id === sc.targetId ? B : W, t.id === sc.targetId ? W : B, 14) }
    const gh = sc.ghost, me = s.units.find(u => u.id === sc.selectedId)
    if (gh && me) { const p = this.toScreen(gh.to, this.height(s, me) + 0.9), at = { x: Math.max(90, Math.min(this.w - 90, p.x)), y: Math.max(this.inset.top + 14, p.y) }; if (gh.plan?.ok) this.chip(at, `${gh.plan.cost.toFixed(1)}″ · ${gh.plan.runs ? 'corre' : 'avanza'}`, I, W, 13); else if (!gh.ok) this.chip(at, gh.reason ?? 'No se puede', B, W, 13) }
    if (sc.measure) { const { a, b } = sc.measure, p = this.toScreen({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); this.chip({ x: p.x, y: p.y - 18 }, `${dist(a, b).toFixed(1)}″`, I, W, 15) }
    for (const p of this.pops) { const t = (now - p.t0) / 1700; if (t < 0) continue; const q = this.toScreen(p.at, p.y); g.globalAlpha = t < 0.7 ? 1 : (1 - t) / 0.3; this.chip({ x: q.x, y: q.y - 12 - (1 - (1 - t) ** 3) * 26 }, p.text, B, W, 15); g.globalAlpha = 1 }
  }
  /** Datos para pruebas y diagnóstico. */
  stats() { const i = this.gl.info.render; return { calls: i.calls, triangles: i.triangles, res: this.res, dpr: this.gl.getPixelRatio() } }
}
let grainTex: THREE.Texture | null = null
function grain() {
  if (grainTex) return grainTex
  const n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d')!, d = g.createImageData(n, n)
  for (let i = 0; i < n * n; i++) { const y = (i / n) | 0, v = 128 + Math.sin((y / n) * Math.PI * 24 + Math.sin(((i % n) / n) * Math.PI * 4) * 1.5) * 26 + (Math.random() - 0.5) * 70; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255 }
  g.putImageData(d, 0, 0); grainTex = new THREE.CanvasTexture(cv); grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping; grainTex.repeat.set(8, 5.6); return grainTex
}
