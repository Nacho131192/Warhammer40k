/** Renderizador 3D. Cumple el mismo contrato que la carta 2D; no conoce ninguna regla. */
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ability, center, controller, defOf, factionOf, isBroken, onTable, tide } from '../engine/query'
import { dist } from '../engine/geometry'
import type { GameEvent, GameMap, GameState, Unit, Vec } from '../engine/types'
import { figurePos, makeMove, progress, type MoveAnim } from '../render/anim'
import { unitGap, leadFigure } from '../engine/query'
import { obstacleAhead, visionRays } from '../engine/vision'
import type { BoardRenderer, BoardScene, BoardStats, EyesInfo, Inset } from '../render/types'
import { govern, GpuTimer } from './governor'
import { type LodItem, planLods } from './lod'
import { TIERS, type Quality } from './tiers'
import { AoPass, ambientDust, beamMesh, contactMesh, Dice, GRADE, Smoke, waveMesh } from './fx'
import { attackAction } from './actions'
import { ACTIONS, type ActionName, TIMING } from './bones'
import { kitDepth, kitMaterial, type Model } from './kit'
import { bestGrade, forgetRaw, hasBlender, hasHd, loadSculpture, mouthOf, pendingSculptures } from './sculpts'
import { detailTexture } from './detail'
import { baseGeometry, baseStyle, type BaseStyle, eyeHeight, type Lod, modelFor, releaseModel, SIDE, trianglesOf } from './models'
import { paintOverlay } from './overlay'
import { disposeTable, gearGeometry, haloTexture, horizonGeometry, propsGeometry, skyDome, tableGeometry, tableMaterials, type TableMaterials } from './table'
import { groundGeometry, groundMaterial, groundY, sceneryGeometry, slabGeometry, WATER_Y, waterGeometry } from './terrain'

/** Bytes que ocupa una malla en la memoria gráfica. */
const bytesOf = (g: THREE.BufferGeometry) => Object.values(g.attributes).reduce((n, a) => n + (a as THREE.BufferAttribute).array.byteLength, g.index?.array.byteLength ?? 0)
const TACTIC_FOV = 32
interface Eyes { id: string; yaw: number; pitch: number; fov: number; at: THREE.Vector3 }
const FONT = "'Sofia Sans Semi Condensed Variable', sans-serif"
interface Dying { model: Model; pos: Vec; y: number; yaw: number; t0: number; r: number; side: number }
interface Bit { p: THREE.Vector3; v: THREE.Vector3; t0: number; ms: number; size: number; color: THREE.Color; g: number; stretch: number }
interface Pop { at: Vec; y: number; text: string; t0: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), T = new THREE.Vector3(), COL = new THREE.Color()

export class Board3D implements BoardRenderer {
  readonly is3d = true
  private gl: THREE.WebGLRenderer
  private hud: HTMLCanvasElement; private h2: CanvasRenderingContext2D
  private world = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(32, 1, 2, 760)
  private composer: EffectComposer | null = null; private bloom: UnrealBloomPass | null = null
  private sun = new THREE.DirectionalLight('#ffe6bd', 3.1)
  private mat: THREE.MeshStandardMaterial; private ghostMat: THREE.MeshStandardMaterial
  private pools = new Map<THREE.BufferGeometry, THREE.InstancedMesh>()
  private bases: Record<BaseStyle, THREE.InstancedMesh>; private rims: THREE.InstancedMesh; private bits: THREE.InstancedMesh; private lamps: THREE.InstancedMesh
  private static_: THREE.Object3D[] = []
  private water: THREE.Mesh | null = null; private time = { value: 0 }
  private layer: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; g: CanvasRenderingContext2D } | null = null
  private scene: BoardScene | null = null; private map: GameMap | null = null
  private w = 1; private h = 1; private dpr = 1; private res = 1; private inset: Inset = { top: 0, bottom: 0, left: 0, right: 0 }
  private target = new THREE.Vector3(); private az = 0; private pol = 0.8; private d = 90; private touched = false; private top = false
  private moves = new Map<string, MoveAnim>(); private yaw = new Map<string, number>(); private dying: Dying[] = []; private live: Bit[] = []; private pops: Pop[] = []; private kick = new Map<string, number>()
  private shown = false
  private raf = 0; private dirty = true; private last = 0; private slow = 0; private dead = false
  /** Viaje de la cámara entre dos encuadres. Cualquier gesto del jugador lo corta. */
  private fly: { a: number[]; b: number[]; t0: number } | null = null
  private glide: { x: number; z: number } | null = null
  private ambient = new THREE.HemisphereLight('#d5e8f2', '#8b8660', 1)
  private contact: THREE.InstancedMesh; private beams: THREE.InstancedMesh; private waves: THREE.InstancedMesh
  private smoke: Smoke | null = null; private dust: THREE.Points | null = null; private dice = new Dice()
  private rim = new THREE.DirectionalLight('#7fb4e0', 1.1); private flash = new THREE.PointLight('#ffb35c', 0, 16, 1.6); private flashAt = -1e9
  private rings: { p: THREE.Vector3; t0: number; r: number; c: string }[] = []
  private table: TableMaterials | null = null; private sky: ReturnType<typeof skyDome> | null = null; private gears: THREE.InstancedMesh; private halo = haloTexture(); private lampLights: THREE.PointLight[] = []
  private eyes: Eyes | null = null; private curtain: THREE.Mesh | null = null; private curtainOf: unknown = null
  private depth: THREE.MeshDepthMaterial
  /** Gesto en curso de cada unidad. `spread` escalona las figuras para que no golpeen a la vez. */
  private acts = new Map<string, { a: ActionName; t0: number; spread: number }[]>()
  private aimTo = new Map<string, number>(); private aimNow = new Map<string, number>(); private grade: ShaderPass | null = null; private fast = 0; private puffAt = 0
  private ray = new THREE.Raycaster(); private flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private opt: (typeof TIERS)[Quality]
  /** Nivel de cada unidad en el último fotograma y mallas de máximo detalle en uso. */
  private lods = new Map<string, Lod>(); private hot = new Map<Model, number>(); private rawIdle = new Map<string, number>(); private relief = 1; private plan = { triangles: 0, trimmed: 0 }; private ema = 0; private cost = 0; private idle = false; private sweep = 0
  private detail: THREE.WebGLArrayRenderTarget | null = null; private timer: GpuTimer; private frustum = new THREE.Frustum(); private ball = new THREE.Sphere()

  constructor(private box: HTMLElement, private quality: Quality) {
    this.opt = TIERS[quality]
    this.gl = new THREE.WebGLRenderer({ antialias: !this.opt.post, powerPreference: matchMedia('(pointer: coarse)').matches ? 'default' : 'high-performance' })
    this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.22
    this.gl.shadowMap.enabled = this.opt.shadow > 0; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.shadowMap.autoUpdate = false
    this.gl.info.autoReset = false; this.timer = new GpuTimer(this.gl.getContext() as WebGL2RenderingContext)
    this.hud = document.createElement('canvas'); this.hud.className = 'board-hud'; this.h2 = this.hud.getContext('2d')!
    box.append(this.gl.domElement, this.hud)
    this.gl.domElement.addEventListener('webglcontextlost', this.lost)
    const sky = '#4d5a60'
    this.world.background = new THREE.Color(sky); this.world.fog = new THREE.Fog(sky, 85, 250)
    this.ambient.intensity = this.opt.env ? 0.55 : 2.1
    this.world.add(this.ambient, this.sun, this.sun.target, this.rim)
    if (this.opt.post) this.world.add(this.flash)
    if (this.opt.env) this.world.environment = this.skyLight()
    this.world.environmentIntensity = 0.85
    if (this.opt.shadow) { this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(Math.min(this.opt.shadow, this.gl.capabilities.maxTextureSize)); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.035; this.sun.shadow.radius = 2.5 }
    this.detail = this.opt.det ? detailTexture(this.gl, Math.min(this.opt.det, this.gl.capabilities.maxTextureSize)) : null
    this.mat = kitMaterial({}, this.opt.env, this.opt.micro, this.time, this.detail?.texture ?? null); this.depth = kitDepth(this.time); this.ghostMat = kitMaterial({ transparent: true, opacity: 0.6, depthWrite: false, emissive: '#5a7a80' }, false, false, this.time)
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, cast = false) => { const x = new THREE.InstancedMesh(g, m, n); x.count = 0; x.frustumCulled = false; x.castShadow = cast; x.receiveShadow = cast; x.setColorAt(0, COL.set('#fff')); this.world.add(x); return x }
    const base = (s: BaseStyle) => inst(baseGeometry(s, this.opt.hd), this.mat, 400, true); this.bases = { lisa: base('lisa'), faro: base('faro'), dique: base('dique') }
    // La marca de bando va en el canto: anillo liso (Poniente) o partido (Levante), además del color.
    this.rims = inst(new THREE.TorusGeometry(0.95, 0.07, 6, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.4 }), 400)
    const extra = (x: THREE.InstancedMesh, order: number) => { x.count = 0; x.frustumCulled = false; x.renderOrder = order; x.setColorAt(0, COL.set('#fff')); this.world.add(x); return x }
    this.contact = extra(contactMesh(400), 3); this.beams = extra(beamMesh(this.time), 4); this.waves = extra(waveMesh(this.time), 4); this.world.add(this.dice.mesh); this.gears = inst(gearGeometry(), this.mat, 12, true)
    if (this.opt.smoke) { this.smoke = new Smoke(this.opt.smoke); this.world.add(this.smoke.mesh) }
    this.bits = inst(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), this.opt.bits)
    this.lamps = inst(new THREE.SphereGeometry(0.3, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: '#fff', emissiveIntensity: 0.1 }), 12)
    if (this.opt.post) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); if (this.opt.ao) rt.depthTexture = new THREE.DepthTexture(1, 1)
      this.composer = new EffectComposer(this.gl, rt); this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.55, 1.0); this.grade = new ShaderPass(GRADE); this.grade.uniforms.uTilt.value = this.opt.ao ? 1 : 0
      this.composer.addPass(new RenderPass(this.world, this.cam)); if (this.opt.ao) this.composer.addPass(new AoPass(this.cam, this.opt.ao))
      this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass()); this.composer.addPass(this.grade)
    }
    this.raf = requestAnimationFrame(this.frame)
  }
  private lost = (e: Event) => { e.preventDefault(); this.box.dispatchEvent(new CustomEvent('gl-lost', { bubbles: true })) }
  /** Cielo de atardecer sencillo como luz ambiente. */
  private skyLight() {
    const sc = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), c: number[] = [], p = g.attributes.position, up = new THREE.Color('#4a6478'), mid = new THREE.Color('#cbb193'), low = new THREE.Color('#2a2a26')
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; COL.copy(mid).lerp(y > 0 ? up : low, Math.min(1, Math.abs(y) * 2)); c.push(COL.r, COL.g, COL.b) }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })))
    const sun = new THREE.Mesh(new THREE.SphereGeometry(6), new THREE.MeshBasicMaterial({ color: new THREE.Color(18, 12, 7) })); sun.position.set(-26, 26, 20); sc.add(sun)
    const gen = new THREE.PMREMGenerator(this.gl), t = gen.fromScene(sc, 0.03).texture; gen.dispose(); g.dispose(); return t
  }
  /** Construye mundo, modelos y sombreadores por pasos, avisando del progreso de 0 a 1. */
  async prepare(s: GameState, livery: [string, string], step: (p: number) => void) {
    const rest = () => new Promise<void>(r => setTimeout(r)), jobs: (() => void)[] = [], seen = new Set<string>()
    for (const u of s.units) for (const f of u.figures) { const w = f.weapons.join(), k = `${u.owner}${u.defId}${w}`; if (seen.has(k)) continue; seen.add(k); for (const l of [1, 2, 3] as Lod[]) if (l >= this.opt.lod) for (let q = 0; q < (u.figures.length > 1 ? this.opt.poses : 1); q++) jobs.push(() => this.pool(this.model(s, u, f.weapons, l, livery, q).body)) }
    step(0.05)
    // Líderes y colosos se esculpieron en Blender: solo se descargan los de esta partida.
    await Promise.all([...new Set(s.units.map(u => u.defId))].map(id => loadSculpture(id))); if (this.dead) return
    this.table = await tableMaterials(this.opt.env, this.gl.capabilities.getMaxAnisotropy() * (this.opt.hd ? 1 : 0.5), this.opt.hd); if (this.dead) return disposeTable(this.table)
    step(0.15); await rest(); this.buildWorld(s); this.daylight(s); step(0.3)
    for (let i = 0; i < jobs.length && !this.dead; i++) { jobs[i](); if (i % 3 === 2) { step(0.3 + (0.55 * i) / jobs.length); await rest() } }
    if (this.dead) return
    step(0.88); await rest(); await Promise.race([this.gl.compileAsync(this.world, this.cam).catch(() => {}), new Promise(r => setTimeout(r, 6000))]); step(1)
  }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); this.clearWorld()
    this.gl.domElement.removeEventListener('webglcontextlost', this.lost)
    for (const m of this.hot.keys()) releaseModel(m)
    for (const m of [...this.pools.values(), ...Object.values(this.bases), this.rims, this.bits, this.lamps, this.contact, this.beams, this.waves, this.gears]) { m.dispose(); if (![...this.pools.values()].includes(m)) m.geometry.dispose() }
    this.dice.dispose(); this.smoke?.dispose()
    if (this.table) disposeTable(this.table); this.halo.dispose()
    this.timer.dispose(); this.detail?.dispose(); this.depth.dispose(); this.mat.dispose(); this.ghostMat.dispose(); this.world.environment?.dispose(); this.composer?.dispose(); this.bloom?.dispose(); this.gl.dispose(); this.gl.forceContextLoss()
    this.gl.domElement.remove(); this.hud.remove()
  }

  /* ---------- Mundo ---------- */
  private clearWorld() {
    for (const o of this.static_) { this.world.remove(o); if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); if (o.material !== this.mat && !(this.table && Object.values(this.table).includes(o.material as THREE.MeshStandardMaterial))) (o.material as THREE.Material).dispose() } }
    this.static_ = []; this.water = null; this.sky = null; this.lampLights = []; this.layer?.tex.dispose(); this.layer = null
  }
  private buildWorld(s: GameState) {
    this.clearWorld(); const m = s.map; this.map = m
    const add = (g: THREE.BufferGeometry, mat: THREE.Material, cast: boolean) => { const x = new THREE.Mesh(g, mat); x.castShadow = cast; x.receiveShadow = true; this.world.add(x); this.static_.push(x); return x }
    const ground = groundGeometry(m)
    add(ground, groundMaterial(this.opt.env, m), false)
    add(slabGeometry(m), this.mat, false); add(sceneryGeometry(m, s.fuentes, this.opt.detail), this.mat, true)
    const cv = document.createElement('canvas'), k = this.opt.tex; cv.width = m.w * k; cv.height = m.h * k
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, this.gl.capabilities.getMaxAnisotropy())
    this.layer = { cv, tex, g: cv.getContext('2d')! }
    const lay = add(ground.clone().translate(0, 0.035, 0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false); lay.receiveShadow = false; lay.renderOrder = 2
    const w = waterGeometry(m)
    if (w) { this.water = add(w, this.waterMat(0.8), false); this.water.position.y = WATER_Y[tide(s)]; this.water.renderOrder = 1 }
    const g = tableGeometry(m), sea = add(g.water, this.waterMat(1), false); sea.position.y = -2.05
    const T = this.table; if (T) { add(g.frame, T.steel, true); add(g.top, T.wood, false); add(g.rim, T.steel, false); add(g.deck, T.deck, false).receiveShadow = false }
    const props = propsGeometry(m, this.opt.detail); add(props.geo, this.mat, true); if (this.opt.env) add(horizonGeometry(), this.mat, false).receiveShadow = false
    this.sky = skyDome(this.time); this.world.add(this.sky.mesh); this.static_.push(this.sky.mesh)
    props.lamps.forEach(([x, y, z], i) => {
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); h.position.set(x, y, z); h.scale.setScalar(i ? 13 : 19); this.world.add(h); this.static_.push(h)
      if (this.opt.env) { const l = new THREE.PointLight('#ffad5e', i ? 420 : 900, 62, 1.7); l.position.set(x, y + 3, z); this.world.add(l); this.static_.push(l); this.lampLights.push(l) }
    })
    if (this.opt.dust) { this.dust = ambientDust(this.opt.dust, m.w, m.h, this.time); this.world.add(this.dust); this.static_.push(this.dust) }
    const R = Math.hypot(m.w, m.h) / 2 + 9; const c = this.sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = R * 3; c.updateProjectionMatrix()
  }
  private waterMat(opacity: number) {
    const m = new THREE.MeshStandardMaterial({ color: opacity < 1 ? '#1d4650' : '#1c3a44', roughness: opacity < 1 ? 0.14 : 0.46, metalness: 0.05, transparent: opacity < 1, opacity })
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = this.time
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uT;')
        .replace('#include <normal_fragment_maps>', 'vec2 q = mat2(.83, .56, -.56, .83) * vW.xz + sin(vW.zx * .23 + uT * .2) * 1.7; vec2 n2 = vec2(cos(q.x*1.7 + uT*1.1 + sin(q.y*1.3))*.5 + cos(q.x*3.9 - q.y*2.3 + uT*1.7)*.35, cos(q.y*1.9 - uT*.9 + sin(q.x*1.1))*.5 + cos(q.y*4.3 + q.x*1.9 + uT*1.5)*.35) * .16; normal = normalize(normal + (viewMatrix * vec4(n2.x, 0., n2.y, 0.)).xyz);')
    }
    return m
  }

  /* ---------- Cámara ---------- */
  resize(w: number, h: number, dpr: number, inset: Inset) {
    const o = this.inset, changed = w !== this.w || h !== this.h || inset.top !== o.top || inset.bottom !== o.bottom || inset.left !== o.left || inset.right !== o.right
    this.w = Math.max(1, w); this.h = Math.max(1, h); this.dpr = dpr; this.inset = inset; this.applySize()
    if (changed && !this.touched) { this.fly = null; this.frameAll() } this.invalidate()
  }
  private applySize() {
    // Tope de píxeles: una pantalla enorme en Máximo no debe agotar la memoria gráfica.
    const r = Math.min(Math.min(this.dpr * this.opt.ss, this.opt.dpr) * this.res, Math.sqrt((this.opt.mpx * 1e6) / (this.w * this.h)))
    this.gl.setPixelRatio(r); this.gl.setSize(this.w, this.h); this.composer?.setPixelRatio(r); this.composer?.setSize(this.w, this.h)
    const d = Math.min(this.dpr, 2); this.hud.width = this.w * d; this.hud.height = this.h * d; this.hud.style.width = `${this.w}px`; this.hud.style.height = `${this.h}px`
    this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix()
  }
  private invalidate() { this.dirty = true }
  private place() {
    const e = this.eyes
    if (e) {
      const c = Math.cos(e.pitch); this.cam.up.set(0, 1, 0); this.cam.position.copy(e.at); this.cam.lookAt(T.set(e.at.x + Math.cos(e.yaw) * c, e.at.y + Math.sin(e.pitch), e.at.z + Math.sin(e.yaw) * c)); this.cam.updateMatrixWorld()
      const fog = this.world.fog as THREE.Fog; fog.near = 28; fog.far = 210; return
    }
    const near = Math.max(0.25, Math.min(2, this.d * 0.05)); if (Math.abs(near - this.cam.near) > 0.01) { this.cam.near = near; this.cam.updateProjectionMatrix() }
    const s = Math.sin(this.pol)
    this.cam.position.set(this.target.x + this.d * s * Math.sin(this.az), this.target.y + this.d * Math.cos(this.pol), this.target.z + this.d * s * Math.cos(this.az))
    // Cerca del cenit el vector «arriba» habitual degenera.
    this.cam.up.set(-Math.sin(this.az) * Math.cos(this.pol), Math.sin(this.pol), -Math.cos(this.az) * Math.cos(this.pol)); this.cam.lookAt(this.target); this.cam.updateMatrixWorld()
    // La niebla empieza siempre detrás del tablero, esté la cámara donde esté.
    const fog = this.world.fog as THREE.Fog; fog.near = this.d + 32; fog.far = this.d + 210
  }
  private get free() { const i = this.inset; return { x: i.left, y: i.top, w: Math.max(60, this.w - i.left - i.right), h: Math.max(60, this.h - i.top - i.bottom) } }
  private pose() { return [this.target.x, this.target.y, this.target.z, this.d, this.pol, this.az] }
  private setPose(p: number[]) { this.target.set(p[0], p[1], p[2]); this.d = p[3]; this.pol = p[4]; this.az = p[5]; this.place() }
  /** Aplica un encuadre nuevo con una transición corta. */
  private travel(change: () => void) {
    const a = this.fly ? this.fly.b : this.pose(), from = this.pose(); this.fly = null; change(); this.glide = null
    if (!this.scene?.motion || !this.shown) return
    const b = this.pose(); b[5] = from[5] + Math.atan2(Math.sin(b[5] - from[5]), Math.cos(b[5] - from[5])); if (a.every((v, i) => Math.abs(v - b[i]) < 1e-3) && from.every((v, i) => Math.abs(v - b[i]) < 1e-3)) return
    this.setPose(from); this.fly = { a: from, b, t0: performance.now() }; this.invalidate()
  }
  fit() { this.travel(() => this.frameAll()) }
  private frameAll() {
    if (!this.map || this.eyes) return
    const f = this.free, tall = f.w / f.h < 1, m = this.map
    this.az = tall ? -Math.PI / 2 : 0; this.pol = this.top ? 0.02 : tall ? 0.6 : 0.78; this.touched = false
    const box = () => { this.place(); const xs: number[] = [], ys: number[] = []; for (const x of [0, m.w]) for (const y of [0, m.h]) for (const z of [0, 1.5]) { const p = this.toScreen({ x, y }, z); xs.push(p.x); ys.push(p.y) } return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } }
    this.target.set(0, 0, 0); let lo = 20, hi = 320
    for (let i = 0; i < 18; i++) { this.d = (lo + hi) / 2; const b = box(); if (b.x1 - b.x0 > f.w - 16 || b.y1 - b.y0 > f.h - 16) lo = this.d; else hi = this.d }
    this.d = hi
    for (let i = 0; i < 6; i++) { const b = box(), c = this.toBoard((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), g = this.toBoard(f.x + f.w / 2, f.y + f.h / 2); this.target.x += c.x - g.x; this.target.z += c.y - g.y }
    this.place(); this.invalidate()
  }
  /* ---------- Ojos de la unidad ---------- */
  setEyes(id: string | null) {
    const s = this.scene?.state, u = id ? s?.units.find(x => x.id === id) : null
    if (!u || !s || !onTable(u)) { if (this.eyes) { this.eyes = null; this.cam.fov = TACTIC_FOV; this.cam.near = 2; this.cam.updateProjectionMatrix(); this.place(); this.repaint() } return }
    if (this.eyes?.id === id) return
    const c = center(u), foes = s.units.filter(x => x.owner !== u.owner && onTable(x)).map(center).sort((a, b) => dist(a, c) - dist(b, c)), f = foes[0] ?? { x: s.map.w / 2, y: s.map.h / 2 }
    this.eyes = { id: u.id, yaw: Math.atan2(f.y - c.y, f.x - c.x), pitch: -0.07, fov: this.w < this.h ? 74 : 56, at: new THREE.Vector3() }
    this.glide = null; this.followEyes(performance.now()); this.cam.fov = this.eyes.fov; this.cam.near = 0.08; this.cam.updateProjectionMatrix(); this.place(); this.repaint()
  }
  private repaint() { if (this.layer && this.scene) { paintOverlay(this.layer.g, this.opt.tex, this.scene, !!this.eyes); this.layer.tex.needsUpdate = true } this.invalidate() }
  /** La cámara va en la figura guía, a la altura de sus ojos, y la acompaña mientras se mueve. */
  private followEyes(now: number) {
    const e = this.eyes, s = this.scene?.state, u = e && s?.units.find(x => x.id === e.id)
    if (!e || !s || !u || !u.figures.length) return
    const lead = leadFigure(u), p = figurePos(this.moves.get(u.id), u, u.figures.indexOf(lead), now); e.at.set(p.x - s.map.w / 2, groundY(s.map, p) + 0.1 + this.eyeOf(s, u), p.y - s.map.h / 2)
  }
  look(dx: number, dy: number) { const e = this.eyes; if (!e) return; const k = (e.fov * Math.PI) / 180 / this.h; e.yaw -= dx * k; e.pitch = Math.max(-1.3, Math.min(0.9, e.pitch + dy * k)); this.place(); this.invalidate() }
  eyesInfo(): EyesInfo | null {
    const e = this.eyes, s = this.scene?.state, u = e && s?.units.find(x => x.id === e.id); if (!e || !s || !u) return null
    const cx = this.w / 2, cy = this.h / 2, unit = this.pick(cx, cy, 0.12), foe = unit ? s.units.find(x => x.id === unit) : null, heading = ((e.yaw * 180) / Math.PI + 90 + 360) % 360
    const at = leadFigure(u).pos, block = obstacleAhead(s, at, e.yaw, Math.tan(e.pitch), e.at.y), gap = foe ? Math.max(0, unitGap(s, u, foe)) : null
    // Una roca o un pecio delante tapan a quien esté detrás; el coral y los baluartes dejan verlo.
    if (block && (gap === null || (block.dist < gap && (block.kind === 'roca' || block.kind === 'pecio')))) return { fov: e.fov, heading, dist: block.dist, unit: null, terrain: block.kind }
    let d = gap
    if (d === null && e.pitch < -0.004) { const p = this.toBoard(cx, cy); if (p.x >= 0 && p.y >= 0 && p.x <= s.map.w && p.y <= s.map.h) d = dist(p, at) }
    return { fov: e.fov, heading, dist: d, unit, terrain: null }
  }
  /** Cortina de luz que levanta en el aire el borde de lo que ve la unidad. */
  private drawCurtain(sc: BoardScene) {
    const f = sc.vision ?? null; if (this.curtainOf === f) return
    this.curtainOf = f; if (this.curtain) { this.world.remove(this.curtain); this.curtain.geometry.dispose(); (this.curtain.material as THREE.Material).dispose(); this.curtain = null }
    if (!f || !this.map) return
    const n = 160, from = f.eyes[0], rays = visionRays(f, from, n), pos: number[] = [], uv: number[] = [], m = this.map
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, P = (k: number) => { const a = (k / n) * Math.PI * 2; return [from.x + Math.cos(a) * rays[k] - m.w / 2, from.y + Math.sin(a) * rays[k] - m.h / 2] }, [ax, az] = P(i), [bx, bz] = P(j)
      pos.push(ax, 0.02, az, bx, 0.02, bz, bx, 2.1, bz, ax, 0.02, az, bx, 2.1, bz, ax, 2.1, az); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    this.curtain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: this.time }, vertexShader: 'varying float vH; varying vec3 vP; void main(){ vH = uv.y; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uT; varying float vH; varying vec3 vP; void main(){ float s = .75 + .25 * sin((vP.x + vP.z) * 1.6 + uT * 1.4); gl_FragColor = vec4(.3, .95, .82, pow(1. - vH, 2.4) * .42 * s); }' }))
    this.curtain.renderOrder = 4; this.curtain.frustumCulled = false; this.world.add(this.curtain)
  }
  focus(p: Vec, force = false) {
    const m = this.map, f = this.free
    if (!m || this.eyes) return
    const q = this.toScreen(p)
    if (!force && q.x > f.x + 50 && q.x < f.x + f.w - 50 && q.y > f.y + 50 && q.y < f.y + f.h - 50) return
    const c = this.toBoard(f.x + f.w / 2, f.y + f.h / 2)
    this.glide = { x: THREE.MathUtils.clamp(this.target.x + p.x - c.x, -m.w / 2, m.w / 2), z: THREE.MathUtils.clamp(this.target.z + p.y - c.y, -m.h / 2, m.h / 2) }
    this.touched = true; this.fly = null
    if (!this.scene?.motion) { this.target.x = this.glide.x; this.target.z = this.glide.z; this.glide = null; this.place() }
    this.invalidate()
  }
  /** La partida va del alba (ronda 1) al ocaso (última). Solo cambia el ambiente. */
  private daylight(s: GameState) {
    const m = s.map, t = s.maxRounds > 1 ? Math.max(0, Math.min(1, (s.round - 1) / (s.maxRounds - 1))) : 0.5, a = -2.35 + t * 1.75, el = 0.62 + Math.sin(t * Math.PI) * 0.45, R = Math.hypot(m.w, m.h) / 2 + 2, noon = Math.sin(t * Math.PI)
    this.sun.position.set(Math.sin(a) * Math.cos(el) * R * 1.35, Math.sin(el) * R * 1.35, -Math.cos(a) * Math.cos(el) * R * 1.35)
    this.sun.color.set('#ffb67a').lerp(COL.set('#ffe9cc'), noon).lerp(COL.set('#ff7d45'), Math.max(0, t - 0.6) * 1.5); this.sun.intensity = 2.7 + noon * 0.7; this.rim.position.set(-this.sun.position.x, R * 0.55, -this.sun.position.z)
    const sky = new THREE.Color('#5d5752').lerp(COL.set('#56656b'), noon).lerp(COL.set('#5c3d35'), Math.max(0, t - 0.7) * 1.8)
    ;(this.world.background as THREE.Color).copy(sky); this.world.fog!.color.copy(sky)
    if (this.sky) { const u = this.sky.u; u.uHor.value.copy(sky); u.uTop.value.copy(sky).multiplyScalar(0.34); u.uSun.value.copy(this.sun.position).setY(this.sun.position.y * 0.35); u.uGlow.value.copy(this.sun.color) }
    this.gl.shadowMap.needsUpdate = true
  }
  toggleTop() { this.setEyes(null); this.top = !this.top; this.fit() }
  toScreen(p: Vec, y = 0): Vec { T.set(p.x - (this.map?.w ?? 0) / 2, y, p.y - (this.map?.h ?? 0) / 2).project(this.cam); if (T.z > 1) return { x: -9999, y: -9999 }; return { x: (T.x * 0.5 + 0.5) * this.w, y: (0.5 - T.y * 0.5) * this.h } }
  private aim(px: number, py: number) { this.ray.setFromCamera(new THREE.Vector2((px / this.w) * 2 - 1, 1 - (py / this.h) * 2), this.cam); return this.ray.ray }
  toBoard(px: number, py: number): Vec {
    const hit = this.aim(px, py).intersectPlane(this.flat, new THREE.Vector3()) ?? new THREE.Vector3(1e4, 0, 1e4)
    return { x: hit.x + (this.map?.w ?? 0) / 2, y: hit.z + (this.map?.h ?? 0) / 2 }
  }
  scale() { if (this.eyes) return 24; const f = this.free, a = this.toBoard(f.x + f.w / 2 - 10, f.y + f.h / 2), b = this.toBoard(f.x + f.w / 2 + 10, f.y + f.h / 2); return 20 / Math.max(0.05, dist(a, b)) }
  /** Localiza la figura bajo el puntero contando su altura. */
  pick(px: number, py: number, slop = 0): string | null {
    const s = this.scene?.state; if (!s) return null
    const r = this.aim(px, py), a = new THREE.Vector3(), b = new THREE.Vector3(), on = new THREE.Vector3(), seg = new THREE.Vector3(); let best: string | null = null, bd = Infinity
    for (const u of s.units) { if (!onTable(u) || u.id === this.eyes?.id) continue; const d = defOf(s, u), hgt = this.height(s, u); for (const f of u.figures) { const y = groundY(s.map, f.pos); a.set(f.pos.x - s.map.w / 2, y, f.pos.y - s.map.h / 2); b.copy(a).setY(y + hgt); if (r.distanceSqToSegment(a, b, on, seg) <= (d.radius * 0.85 + slop) ** 2) { const z = on.distanceTo(r.origin); if (z < bd) { bd = z; best = u.id } } } }
    return best
  }
  private height(s: GameState, u: Unit) { return modelFor(factionOf(s, u.owner), defOf(s, u), u.owner, false, 3, this.scene?.livery?.[u.owner]).height * 0.85 }
  private eyeOf(s: GameState, u: Unit) { return eyeHeight(factionOf(s, u.owner), defOf(s, u), u.owner, this.scene?.livery?.[u.owner]) }
  pan(dx: number, dy: number) { if (this.eyes) return this.look(dx, dy); const c = this.toBoard(this.w / 2, this.h / 2), n = this.toBoard(this.w / 2 - dx, this.h / 2 - dy); this.target.x += n.x - c.x; this.target.z += n.y - c.y; this.moved() }
  zoom(f: number, px: number, py: number) { const e = this.eyes; if (e) { e.fov = Math.max(9, Math.min(80, e.fov / f)); this.cam.fov = e.fov; this.cam.updateProjectionMatrix(); return this.invalidate() } const a = this.toBoard(px, py); this.d = Math.max(5, Math.min(230, this.d / f)); this.place(); const b = this.toBoard(px, py); this.target.x += a.x - b.x; this.target.z += a.y - b.y; this.moved() }
  rotate(dx: number, dy: number) { if (this.eyes) return this.look(-dx / 0.006, -dy / 0.005); this.top = false; this.az -= dx; this.pol = Math.max(0.05, Math.min(1.3, this.pol - dy)); this.moved() }
  private moved() { this.glide = null; this.fly = null; const m = this.map; if (m) { this.target.x = THREE.MathUtils.clamp(this.target.x, -m.w / 2, m.w / 2); this.target.z = THREE.MathUtils.clamp(this.target.z, -m.h / 2, m.h / 2) } this.touched = true; this.place(); this.invalidate() }

  /* ---------- Escena ---------- */
  setScene(s: BoardScene) {
    const fresh = this.map !== s.state.map; this.scene = s
    if (fresh) this.buildWorld(s.state)
    if (!this.shown) { this.shown = true; this.yaw.clear(); this.frameAll() }
    this.daylight(s.state)
    if (this.layer) { paintOverlay(this.layer.g, this.opt.tex, s, !!this.eyes); this.layer.tex.needsUpdate = true }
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
        // Con torreta gira solo el arma; el casco conserva su orientación.
        const turreted = e.kind !== 'choque' && this.model(before, a0, a0.figures[0].weapons, 3).aims.length > 0
        this.aimTo.set(e.unit, -Math.atan2(pb.y - pa.y, pb.x - pa.x)); if (!turreted) face(e.unit, pa, pb)
        if (e.kind === 'choque') face(e.target, pb, pa)
        if (!motion) continue
        this.kick.set(e.unit, at)
        const m = after.map, V = (p: Vec, y: number) => new THREE.Vector3(p.x - m.w / 2, y + groundY(m, p), p.y - m.h / 2), hits = e.groups.reduce((n, g) => n + (g.auto ? g.pens.length : g.hits.length), 0), ya = this.height(after, a0) * 0.62, yb = this.height(after, b0) * 0.5
        // Primero el gesto; el impacto, el humo y las bajas llegan cuando el arma descarga.
        const gesture = attackAction(before, a0, e.kind, e.groups.map(g => g.weapon)), T = TIMING[gesture], land0 = T.ms * T.hit
        this.gesture(e.unit, gesture, at, A.figures.length > 1 ? Math.min(45, 320 / A.figures.length) : 0)
        const hitAt = at + Math.max(420, land0 + 60); if (e.damage && b1.figures.length) this.gesture(e.target, 'impacto', hitAt, 22)
        const heavy = defOf(before, a0).tag === 'coloso', P = e.kind === 'choque' ? V(pa, ya) : this.muzzle(after, a0, leadFigure(A).pos), W = V(pb, 0.12)
        const vals = e.groups.flatMap(g => (g.auto ? g.pens : g.hits)), right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.cam.quaternion), sz = this.eyes ? 0.16 : this.d * 0.0145
        this.dice.roll(vals, this.eyes ? this.cam.position.clone().add(this.cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(9)).add(new THREE.Vector3(0, 1.1, 0)) : P.clone().add(W).multiplyScalar(0.5).add(new THREE.Vector3(0, this.d * 0.05, 0)), right, sz, at, this.opt.dice)
        this.rings.push({ p: W, t0: hitAt, r: heavy || e.destroyed ? 4.6 : 2, c: e.kind === 'choque' ? '#ffe2a8' : '#ff9a4c' }); this.flash.position.copy(P); this.flashAt = at + (e.kind === 'choque' ? 1e9 : land0)
        for (let i = 0; i < (heavy ? 9 : 3); i++) this.smoke?.add(P, { t0: at + land0 + i * 25, size: heavy ? 1.3 : 0.6, c: '#77736a', a: 0.45 })
        for (let i = 0; i < (e.destroyed ? 16 : 5); i++) this.smoke?.add(W, { t0: hitAt + i * 30, size: e.destroyed ? 1.8 : 0.8, ms: e.destroyed ? 2300 : 1200, c: i % 3 ? '#55504a' : '#a8794a', a: 0.6, v: new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2.4) })
        const shots = Math.min(this.opt.bits / 20, Math.max(3, hits)), col = new THREE.Color(e.kind === 'choque' ? '#fff3c4' : '#ffb84a')
        for (let i = 0; i < shots; i++) {
          const f = A.figures[i % A.figures.length], g = b0.figures[i % b0.figures.length], p = e.kind === 'choque' ? V(f.pos, ya) : this.muzzle(after, a0, f.pos), q = V(g.pos, yb), t0 = at + land0 + i * (e.kind === 'choque' ? 25 : 38)
          if (e.kind !== 'choque') { const ms = Math.max(110, p.distanceTo(q) * 9); this.spawn({ p, v: q.clone().sub(p).divideScalar(ms / 1000), t0, ms, size: 0.07, color: col, g: 0, stretch: 7 }); this.spawn({ p: p.clone(), v: new THREE.Vector3(), t0, ms: 90, size: 0.26, color: new THREE.Color('#fff0b0'), g: 0, stretch: 1 }) }
          const land = t0 + (e.kind === 'choque' ? 120 : Math.max(110, p.distanceTo(q) * 9))
          for (let j = 0; j < 3; j++) this.spawn({ p: q.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5), t0: land, ms: 420, size: 0.05 + Math.random() * 0.06, color: j ? col : new THREE.Color('#e9e2c8'), g: 12, stretch: 1 })
        }
        const land = hitAt; const alive = new Set(b1.figures.map(f => f.id)), d = defOf(before, b0)
        // Quien cae sigue en pie hasta que llega el impacto.
        if (e.kills) for (const f of b0.figures) if (!alive.has(f.id) && !this.dying.some(x => x.pos === f.pos)) this.dying.push({ model: this.model(before, b0, f.weapons, 2), pos: f.pos, y: groundY(m, f.pos), yaw: this.yawOf(b0), t0: land + Math.random() * 200, r: d.radius, side: b0.owner })
        this.pops.push({ at: pb, y: this.height(after, b0) + 0.8, text: e.destroyed ? 'Destruida' : e.kills ? `−${e.damage} (${e.kills} ${e.kills === 1 ? 'baja' : 'bajas'})` : e.damage ? `−${e.damage}` : 'Sin daño', t0: land }); at += Math.max(750, T.ms * 0.85)
      }
    }
    this.invalidate()
  }
  private gesture(id: string, a: ActionName, t0: number, spread: number) { const l = (this.acts.get(id) ?? []).filter(x => x.t0 + TIMING[x.a].ms + 700 > performance.now()); l.push({ a, t0, spread }); this.acts.set(id, l) }
  /** Acción de una figura en este instante: número y avance de 0 a 1. */
  private actOf(id: string, i: number, now: number): [number, number] { let r: [number, number] = [0, 0]; for (const x of this.acts.get(id) ?? []) { const t = (now - x.t0 - i * x.spread) / TIMING[x.a].ms; if (t >= 0 && t < 1) r = [ACTIONS.indexOf(x.a), t] } return r }
  private spawn(b: Bit) { if (this.live.length < this.opt.bits) this.live.push(b) }
  /** Boca del arma en el mundo. Con torreta gira con ella; sin dato, sale del pecho de la figura. */
  private muzzle(s: GameState, u: Unit, pos: Vec): THREE.Vector3 {
    const b = mouthOf(u.defId), y = groundY(s.map, pos) + 0.1, yaw = this.yawOf(u), x = pos.x - s.map.w / 2, z = pos.y - s.map.h / 2; if (!b) return new THREE.Vector3(x, y + this.height(s, u) * 0.62, z)
    const turn = (v: number[], a: number) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)], pivot = this.model(s, u, u.figures[0]?.weapons ?? defOf(s, u).weapons, 3).aims[0]?.pivot
    if (!pivot) { const q = turn(b, yaw); return new THREE.Vector3(x + q[0], y + q[1], z + q[2]) }
    const p = turn(pivot, yaw), q = turn([b[0] - pivot[0], b[1] - pivot[1], b[2] - pivot[2]], this.aimTo.get(u.id) ?? yaw); return new THREE.Vector3(x + p[0] + q[0], y + p[1] + q[1], z + p[2] + q[2])
  }
  private yawOf(u: Unit) { return this.yaw.get(u.id) ?? (u.owner === 0 ? 0 : Math.PI) }
  private model(s: GameState, u: Unit, weapons: string[], lod: Lod, livery = this.scene?.livery, pose = 0) {
    const d = defOf(s, u), l = Math.max(lod, this.opt.lod) as Lod
    return modelFor(factionOf(s, u.owner), d, u.owner, weapons.join() !== d.weapons.join(), l, livery?.[u.owner], u.figures.length > 1 ? pose % this.opt.poses : 0, this.opt.raw)
  }
  /** Reparte los triángulos entre las unidades según lo que ocupan en pantalla y pide las mallas de máximo detalle que hagan falta. */
  private allot(s: GameState, sc: BoardScene, now: number) {
    const k = this.h / (2 * Math.tan((this.cam.fov * Math.PI) / 360)), ox = s.map.w / 2, oz = s.map.h / 2, units = s.units.filter(u => onTable(u) && u.id !== this.eyes?.id)
    this.frustum.setFromProjectionMatrix(M.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse))
    const items: LodItem[] = units.map(u => {
      const d = defOf(s, u), f = factionOf(s, u.owner), c = center(u), reach = Math.max(...u.figures.map(q => dist(q.pos, c))) + d.radius + 2.5
      const near = u.figures.reduce((m, q) => Math.min(m, this.cam.position.distanceTo(T.set(q.pos.x - ox, 1, q.pos.y - oz))), Infinity), visible = this.moves.has(u.id) || this.frustum.intersectsSphere(this.ball.set(T.set(c.x - ox, 1.5, c.y - oz), reach)), own = d.weapons.join()
      const tris = ([0, 1, 2, 3] as const).map(l => (l < this.opt.lod ? 0 : u.figures.reduce((n, q) => n + trianglesOf(f, d, u.owner, q.weapons.join() !== own, l, sc.livery?.[u.owner], this.opt.raw), 0) / u.figures.length)) as [number, number, number, number]
      return { id: u.id, figures: u.figures.length, px: k / Math.max(0.5, near), visible, focus: u.id === sc.selectedId || u.id === sc.targetId, tris }
    })
    const plan = planLods(items, { min: this.opt.lod as Lod, px: this.opt.lodPx, budget: this.opt.tris * this.relief }, this.lods); this.lods = plan.lods; this.plan = plan
    // Carga progresiva: se ve la malla de cerca mientras baja la de máximo detalle. Dos descargas a la vez como mucho.
    if (this.opt.stream) for (const u of units) { if (pendingSculptures() >= 2) break; if (plan.lods.get(u.id) === 0 && hasBlender(u.defId) && !hasHd(u.defId, this.opt.raw)) void loadSculpture(u.defId, bestGrade(u.defId, this.opt.raw)).then(() => { if (!this.dead) this.invalidate() }) }
    if (now - this.sweep > 2000) { this.sweep = now; this.cool(now) }
  }
  /** Devuelve memoria: suelta las mallas de máximo detalle que llevan un rato sin verse, y antes si falta sitio. */
  private cool(now: number) {
    const list = [...this.hot].sort((a, b) => a[1] - b[1]); let mb = this.meshMB()
    for (const [m, seen] of list) {
      const age = now - seen; if (age < 1500 || (age < 20_000 && mb < this.opt.meshMB)) continue
      for (const g of [m.body, ...m.aims.map(a => a.geo)]) { const p = this.pools.get(g); if (p) { mb -= bytesOf(g) / 1e6; this.world.remove(p); p.dispose(); this.pools.delete(g) } }
      this.hot.delete(m); releaseModel(m)
    }
    // El archivo original de las mallas sin límite tampoco se queda en memoria si nadie lo usa.
    if (this.opt.raw) for (const id of new Set((this.scene?.state.units ?? []).map(u => u.defId))) if (!(this.scene?.state.units ?? []).some(u => u.defId === id && this.lods.get(u.id) === 0)) { const t = this.rawIdle.get(id) ?? now; this.rawIdle.set(id, t); if (now - t > 40_000) { forgetRaw(id); this.rawIdle.delete(id) } } else this.rawIdle.delete(id)
  }
  private meshMB() { let n = 0; for (const g of this.pools.keys()) n += bytesOf(g); return n / 1e6 }
  private pool(g: THREE.BufferGeometry): THREE.InstancedMesh {
    let p = this.pools.get(g)
    if (!p) { g.setAttribute('iAnim', new THREE.InstancedBufferAttribute(new Float32Array(288), 4).setUsage(THREE.DynamicDrawUsage)); p = new THREE.InstancedMesh(g, this.mat, 72); p.customDepthMaterial = this.depth; p.castShadow = p.receiveShadow = true; p.frustumCulled = false; p.count = 0; this.world.add(p); this.pools.set(g, p) }
    return p
  }
  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, yaw: number, scale: number | THREE.Vector3, color: THREE.ColorRepresentation, tilt = 0, walk = 0, phase = 0, act = 0, at = 0) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    const an = mesh.geometry.getAttribute('iAnim') as THREE.InstancedBufferAttribute | undefined; if (an) an.setXYZW(mesh.count, walk, phase, act, at)
    M.compose(T.set(x, y, z), Q.setFromEuler(E.set(0, yaw, tilt, 'YXZ')), typeof scale === 'number' ? S.setScalar(scale) : scale)
    mesh.setMatrixAt(mesh.count, M); mesh.setColorAt(mesh.count, COL.set(color)); mesh.count++
  }
  private frame = (now: number) => {
    if (this.dead) return
    this.raf = requestAnimationFrame(this.frame)
    const sc = this.scene, busy = [...this.acts.values()].some(l => l.some(x => now < x.t0 + TIMING[x.a].ms + 700)) || this.dice.active || this.rings.length > 0 || !!this.smoke?.active || this.moves.size > 0 || this.live.length > 0 || this.dying.length > 0 || this.pops.length > 0
    if (!sc) return
    const ambient = sc.motion && this.opt.env
    if (!this.dirty && !busy && (!ambient || now - this.last < 32)) return
    if (this.fly) { const f = this.fly, k = Math.min(1, (now - f.t0) / 480), e = 1 - (1 - k) ** 4; if (!this.eyes) this.setPose(f.b.map((v, i) => f.a[i] + (v - f.a[i]) * e)); if (k >= 1 || this.eyes) this.fly = null }
    if (this.glide) {
      const g = this.glide, k = 1 - Math.exp(-Math.max(0, Math.min(60, now - this.last)) / 130)
      this.target.x += (g.x - this.target.x) * k; this.target.z += (g.z - this.target.z) * k
      if (Math.hypot(g.x - this.target.x, g.z - this.target.z) < 0.05) this.glide = null
      this.place()
    }
    this.adapt(now - this.last, busy); this.last = now; this.dirty = !!this.glide || !!this.fly || !!sc.marks?.length; this.time.value = now / 1000
    const s = sc.state, m = s.map, ox = m.w / 2, oz = m.h / 2
    if (this.water) { const y = WATER_Y[tide(s)], c = this.water.position.y; this.water.position.y = sc.motion && Math.abs(y - c) > 0.002 ? c + (y - c) * 0.05 : y; if (Math.abs(y - c) > 0.002) this.dirty = true }
    for (const p of this.pools.values()) p.count = 0
    if (this.eyes) { this.followEyes(now); this.place() }
    this.drawCurtain(sc)
    this.gears.count = this.contact.count = this.beams.count = this.waves.count = this.bases.lisa.count = this.bases.faro.count = this.bases.dique.count = this.rims.count = this.bits.count = this.lamps.count = 0
    const labels: { u: Unit; at: Vec; y: number }[] = []
    this.allot(s, sc, now)
    for (const u of s.units) {
      if (!onTable(u)) continue
      // Desde sus propios ojos la unidad no se dibuja: taparía la vista.
      if (u.id === this.eyes?.id) continue
      const d = defOf(s, u), mv = this.moves.get(u.id), t = mv ? progress(mv, now) : 1, going = mv && t > 0 && t < 1, acted = s.phase === 'maniobra' ? u.moved : s.phase === 'fuego' ? u.fired : s.phase === 'choque' ? u.fought : false
      const tone = acted && u.id !== sc.selectedId ? '#b3babd' : '#ffffff', k = this.kick.get(u.id), rec = k && now > k && now < k + 260 ? Math.sin(((now - k) / 260) * Math.PI) : 0, yaw = this.yawOf(u), fly = !!ability(s, u, 'volador'); let mx = 0, my = 0
      const c0 = u.figures[0].pos, lod = this.lods.get(u.id) ?? 3, floor = this.bases[baseStyle(s.players[u.owner].factionId)], hurt = u.figures.reduce((n, f) => n + f.hp, 0) / (u.startCount * d.hp)
      // La torreta sigue al objetivo elegido y, si no lo hay, al último disparo.
      const foe = u.id === sc.selectedId && sc.targetId ? s.units.find(x => x.id === sc.targetId) : null; if (foe && onTable(foe)) { const e = center(foe); this.aimTo.set(u.id, -Math.atan2(e.y - c0.y, e.x - c0.x)) }
      const want = this.aimTo.get(u.id) ?? yaw, cur = this.aimNow.get(u.id) ?? yaw, turnBy = Math.atan2(Math.sin(want - cur), Math.cos(want - cur)), aim = sc.motion ? cur + turnBy * 0.14 : want; this.aimNow.set(u.id, aim)
      u.figures.forEach((f, i) => {
        const p = figurePos(mv, u, i, now), y = groundY(m, p), ph = i * 1.7 + (f.id % 3), x = p.x - ox, z = p.y - oz; mx += p.x; my += p.y
        const hop = going ? Math.abs(Math.sin(now / 95 + ph)) * (d.tag === 'coloso' ? 0.07 : 0.05) : fly && sc.motion ? Math.sin(now / 700 + ph) * 0.1 : 0, turn = yaw + (u.figures.length > 1 ? Math.sin(ph * 2.3) * 0.14 : 0)
        const mo = this.model(s, u, f.weapons, lod, undefined, f.id); if (lod === 0 && (hasHd(u.defId, this.opt.raw) || hasHd(u.defId) || !hasBlender(u.defId))) this.hot.set(mo, now); const hue = (Math.sin(f.id * 12.9898 + u.id.length * 7.1) * 43758.5453) % 1, skin = COL.set(tone).multiplyScalar(0.95 + Math.abs(hue) * 0.11).getHex(), size = u.figures.length > 1 ? 0.975 + Math.abs((hue * 7) % 1) * 0.055 : 1, gx = x - Math.cos(yaw) * rec * 0.05, gz = z + Math.sin(yaw) * rec * 0.14
        this.put(this.pool(mo.body), gx, y + 0.1 + hop, gz, turn, size, skin, (going ? 0.04 : 0) + (mo.aims.length ? rec * 0.02 : 0), going && !fly ? Math.min(1, t * 6, (1 - t) * 6) : 0, ph * 2.1, ...this.actOf(u.id, i, now))
        for (const a of mo.aims) { const [px, py, pz] = a.pivot; this.put(this.pool(a.geo), gx + px * Math.cos(turn) + pz * Math.sin(turn), y + 0.1 + hop + py, gz - px * Math.sin(turn) + pz * Math.cos(turn), aim, 1, tone, rec * 0.03, 0, ph, ...this.actOf(u.id, i, now)); if (Math.abs(turnBy) > 0.01) this.dirty = true }
        this.put(this.contact, x, y + 0.045, z, 0, d.radius * 1.45, '#ffffff')
        if (this.smoke && going && Math.random() < 0.05) this.smoke.add(T.set(x, y + 0.1, z), { t0: now, size: d.tag === 'coloso' ? 1.3 : 0.6, c: '#6d675a', a: 0.35, ms: 900 })
        if (this.smoke && d.tag === 'coloso' && hurt < 0.5 && sc.motion && now > this.puffAt) { this.puffAt = now + 170; this.smoke.add(T.set(x, y + this.height(s, u) * 0.7, z), { t0: now, size: 1, grow: 2.6, ms: 2400, c: '#1f1f1f', a: 0.6, v: new THREE.Vector3(0.7, 1.7, 0.2) }) }
        this.put(floor, x, y, z, turn, new THREE.Vector3(d.radius, 0.1, d.radius), '#ffffff'); this.put(this.rims, x, y + 0.085, z, 0, new THREE.Vector3(d.radius, 0.8, d.radius), acted ? COL.set(SIDE[u.owner]).multiplyScalar(0.6).getHex() : SIDE[u.owner])
      })
      labels.push({ u, at: { x: mx / u.figures.length, y: my / u.figures.length }, y: this.height(s, u) })
    }
    this.dying = this.dying.filter(x => now < x.t0 + TIMING.caida.ms * 1.6)
    for (const x of this.dying) {
      const ms = TIMING.caida.ms, t = Math.max(0, now - x.t0) / ms, k = Math.min(0.999, t), gone = Math.max(0, t - 1.05) * 1.6
      this.put(this.pool(x.model.body), x.pos.x - ox, x.y + 0.1 - gone, x.pos.y - oz, x.yaw, 1, t > 0 ? '#b3a79e' : '#ffffff', 0, 0, x.pos.x * 7.3 + x.pos.y, t > 0 ? ACTIONS.indexOf('caida') : 0, k)
      for (const a of x.model.aims) { const [px, py, pz] = a.pivot, f = Math.min(1, t * 1.4); this.put(this.pool(a.geo), x.pos.x - ox + px * Math.cos(x.yaw) + pz * Math.sin(x.yaw), x.y + 0.1 + py * (1 - f * 0.45) - gone, x.pos.y - oz - px * Math.sin(x.yaw) + pz * Math.cos(x.yaw), x.yaw + f * 0.5, 1, '#b3a79e', f * 0.5) }
      if (t < 1.05) this.put(this.rims, x.pos.x - ox, x.y + 0.085, x.pos.y - oz, 0, new THREE.Vector3(x.r, 0.8, x.r), SIDE[x.side])
    }
    const gh = sc.ghost, me = s.units.find(u => u.id === sc.selectedId)
    this.ghosts(gh && me ? (gh.ok ? gh.spots : [gh.to]) : [], me, gh?.ok ?? false, s)
    this.rings = this.rings.filter(r => now < r.t0 + 520)
    for (const r of this.rings) { if (now < r.t0) continue; const k = (now - r.t0) / 520; this.put(this.waves, r.p.x, r.p.y, r.p.z, 0, 0.3 + r.r * (1 - (1 - k) ** 2), COL.set(r.c).multiplyScalar(1 - k)) }
    this.flash.intensity = now >= this.flashAt && now < this.flashAt + 160 ? 260 * (1 - (now - this.flashAt) / 160) : 0
    const px = (this.gl.domElement.height || 1) / (2 * Math.tan((this.cam.fov * Math.PI) / 360)); this.smoke?.update(now, px); this.dice.update(now, this.cam, this.eyes ? 0.16 : this.d * 0.0145)
    this.lampLights.forEach((l, i) => { l.intensity = (i ? 420 : 900) * (sc.motion ? 0.92 + 0.08 * Math.sin(now / 130 + i * 2) * Math.sin(now / 47) : 1) })
    if (this.dust) (this.dust.material as THREE.ShaderMaterial).uniforms.uS.value = px
    if (this.grade) this.grade.uniforms.uT.value = sc.motion ? (now / 1000) % 10 : 0
    this.live = this.live.filter(b => now < b.t0 + b.ms)
    for (const b of this.live) { if (now < b.t0) continue; const t = (now - b.t0) / 1000, k = 1 - (now - b.t0) / b.ms, x = b.p.x + b.v.x * t, y = Math.max(0.03, b.p.y + b.v.y * t - b.g * t * t * 0.5), z = b.p.z + b.v.z * t, sz = b.size * (b.stretch > 1 ? 1 : 0.3 + 0.7 * k); this.put(this.bits, x, y, z, -Math.atan2(b.v.z, b.v.x), new THREE.Vector3(sz * b.stretch, sz, sz), b.color) }
    for (const f of s.fuentes) { const c = controller(s, f); this.put(this.lamps, f.pos.x - ox, groundY(m, f.pos) + 2.95, f.pos.y - oz, 0, 1, c === null ? '#ffcf8a' : SIDE[c]); { const gy = groundY(m, f.pos) + 1.75 + (sc.motion ? Math.sin(now / 900 + f.pos.x) * 0.12 : 0), sp = sc.motion ? now / (c === null ? 2600 : 850) : 0; this.put(this.gears, f.pos.x - ox, gy, f.pos.y - oz, c === 1 ? -sp : sp, 1, c === null ? '#ffffff' : SIDE[c]); this.put(this.gears, f.pos.x - ox, gy + 0.34, f.pos.y - oz, c === 1 ? sp : -sp, 0.62, c === null ? '#ffffff' : SIDE[c]) }
      // De cerca, la columna de luz se retira para no tapar las miniaturas.
      const clear = Math.max(0.05, Math.min(1, (this.cam.position.distanceTo(T.set(f.pos.x - ox, 2, f.pos.y - oz)) - 7) / 30))
      this.put(this.beams, f.pos.x - ox, groundY(m, f.pos) + 0.2, f.pos.y - oz, 0, new THREE.Vector3(0.74, c === null ? 2.2 : 6.5, 0.74), COL.set(c === null ? '#ffb861' : SIDE[c]).multiplyScalar((c === null ? 0.7 : 2.2) * clear)) }
    for (const p of [...this.pools.values(), ...Object.values(this.bases), this.rims, this.bits, this.lamps, this.contact, this.beams, this.waves, this.gears]) { p.visible = p.count > 0; p.instanceMatrix.needsUpdate = true; const an = p.geometry.getAttribute('iAnim'); if (an) an.needsUpdate = true; if (p.instanceColor) p.instanceColor.needsUpdate = true }
    for (const [k, a] of this.moves) if (now > a.t0 + a.ms) { this.moves.delete(k); this.dirty = true }
    this.pops = this.pops.filter(p => now < p.t0 + 1700)
    if (busy) this.gl.shadowMap.needsUpdate = true
    this.gl.info.reset(); const t0 = performance.now(); this.timer.begin()
    this.composer ? this.composer.render() : this.gl.render(this.world, this.cam)
    this.timer.end()
    this.cost += (performance.now() - t0 - this.cost) * 0.1
    this.drawHud(sc, labels, now)
  }
  /** Baja la resolución interna si el equipo no llega; así la partida sigue fluida. */
  private adapt(ms: number, busy: boolean) {
    this.idle = !busy; if (ms < 400) this.ema = this.ema ? this.ema + (ms - this.ema) * 0.08 : ms
    if (this.timer.ok) {
      // Coste real de la GPU: vale también con la cámara en movimiento o en reposo, y no se confunde si el navegador frena la pestaña.
      const g = this.timer.poll(); if (g === null) return
      const now = { res: this.res, relief: this.relief }, next = govern(now, g); if (next === now) return
      this.relief = next.relief; this.timer.reset(); if (next.res !== this.res) { this.res = next.res; this.applySize() } this.invalidate(); return
    }
    if (!busy || ms > 400) return
    this.slow = ms > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5); this.fast = ms < 18 ? this.fast + 1 : 0
    if (this.slow > 20 && this.res > 0.55) { this.res = Math.max(0.55, this.res - 0.15); this.slow = this.fast = 0; this.applySize() }
    // Si con menos píxeles sigue sin llegar, el cuello de botella es la geometría: se recorta el presupuesto.
    else if (this.slow > 30 && this.relief > 0.3) { this.relief = Math.max(0.3, this.relief * 0.75); this.slow = this.fast = 0 }
    // Recupera nitidez con calma para no oscilar.
    else if (this.fast > 420 && this.relief < 1) { this.relief = Math.min(1, this.relief / 0.75); this.fast = 0 }
    else if (this.fast > 420 && this.res < 1) { this.res = Math.min(1, this.res + 0.15); this.fast = 0; this.applySize() }
  }
  private ghostMesh: THREE.InstancedMesh | null = null
  private ghosts(spots: Vec[], u: Unit | undefined, ok: boolean, s: GameState) {
    const g = u && spots.length ? this.model(s, u, defOf(s, u).weapons, 2).body : null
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
  /** Señales del tutorial y amenazas sobre el destino fijado. */
  private drawMarks(sc: BoardScene, now: number) {
    const g = this.h2, th = sc.ghost?.pinned ? sc.ghost.threats : undefined
    for (const u of sc.state.units) { const shoots = th?.shoot.includes(u.id), c = th?.charge.find(x => x.id === u.id); if ((shoots || c) && onTable(u)) this.chip(this.toScreen(center(u), this.height(sc.state, u) + 0.6), c ? `Carga ${Math.round(c.chance * 100)} %` : 'Le verá', '#3b1512', '#ffb3a8', 12) }
    for (const m of sc.marks ?? []) {
      const k = sc.motion ? (now / 1300) % 1 : 0.3, y = groundY(sc.state.map, m.pos) + 0.1
      for (const [r, a] of [[m.r, 1], [m.r * (1 + k * 0.35), 1 - k]] as const) { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = (i / 40) * Math.PI * 2, p = this.toScreen({ x: m.pos.x + Math.cos(t) * r, y: m.pos.y + Math.sin(t) * r }, y); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y) } g.globalAlpha = a; g.strokeStyle = '#1a1206'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#ffc95a'; g.lineWidth = 3; g.stroke() }
      const q = this.toScreen(m.pos, y + 2.4), b = sc.motion ? Math.sin(now / 260) * 5 : 0; g.globalAlpha = 1; g.beginPath(); g.moveTo(q.x, q.y + b); g.lineTo(q.x - 10, q.y - 15 + b); g.lineTo(q.x + 10, q.y - 15 + b); g.closePath(); g.fillStyle = '#ffc95a'; g.strokeStyle = '#1a1206'; g.lineWidth = 2; g.fill(); g.stroke()
    }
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
    if (this.eyes) for (const l of sc.sights ?? []) {
      const u = s.units.find(x => x.id === l.id); if (!u || !onTable(u)) continue
      const c = center(u), h = this.height(s, u), r = defOf(s, u).radius, base = this.toScreen(c, groundY(s.map, c)), top = this.toScreen(c, h + 0.3); if (base.x < -200 || base.x > this.w + 200) continue
      const col = l.sight === 'libre' ? '#7df0d2' : l.sight === 'cubierta' ? '#ffc83a' : '#9aa7ac', hh = Math.max(10, base.y - top.y), hw = Math.max(9, (hh / (h + 0.3)) * Math.max(r, Math.sqrt(u.figures.length) * r * 0.9)), q = Math.min(12, hh * 0.35), x0 = top.x - hw, x1 = top.x + hw, y0 = top.y, y1 = base.y
      g.strokeStyle = col; g.lineWidth = 2; g.setLineDash(l.sight === 'nada' ? [3, 4] : []); g.beginPath()
      for (const [x, y, a, b] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) { g.moveTo(x + a * q, y); g.lineTo(x, y); g.lineTo(x, y + b * q) } g.stroke(); g.setLineDash([])
      this.chip({ x: top.x, y: y0 - 14 }, `${Math.max(0, l.gap).toFixed(0)}″${l.sight === 'nada' ? ' oculta' : l.sight === 'cubierta' ? ' a cubierto' : ''}`, 'rgba(12,24,30,.86)', col, 12)
    }
    this.drawMarks(sc, now)
    for (const t of sc.targets) { const u = s.units.find(x => x.id === t.id); if (t.label && u && onTable(u)) this.chip(this.toScreen(center(u), 0.8), t.label, t.id === sc.targetId ? B : W, t.id === sc.targetId ? W : B, 14) }
    const gh = sc.ghost, me = s.units.find(u => u.id === sc.selectedId)
    if (gh && me) { const p = this.toScreen(gh.to, this.height(s, me) + 0.9), at = { x: Math.max(90, Math.min(this.w - 90, p.x)), y: Math.max(this.inset.top + 14, p.y) }; if (gh.plan?.ok) this.chip(at, `${gh.plan.cost.toFixed(1)}″ · ${gh.plan.runs ? 'corre' : 'avanza'}`, I, W, 13); else if (!gh.ok) this.chip(at, gh.reason ?? 'No se puede', B, W, 13) }
    if (sc.measure) { const { a, b } = sc.measure, p = this.toScreen({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); this.chip({ x: p.x, y: p.y - 18 }, `${dist(a, b).toFixed(1)}″`, I, W, 15) }
    for (const p of this.pops) { const t = (now - p.t0) / 1700; if (t < 0) continue; const q = this.toScreen(p.at, p.y); g.globalAlpha = t < 0.7 ? 1 : (1 - t) / 0.3; this.chip({ x: q.x, y: q.y - 12 - (1 - (1 - t) ** 3) * 26 }, p.text, B, W, 15); g.globalAlpha = 1 }
  }
  /** Datos para el panel de diagnóstico y las pruebas. La memoria es una estimación: el navegador no da la cifra real. */
  stats(): BoardStats {
    const i = this.gl.info, o = this.opt, px = this.gl.domElement.width * this.gl.domElement.height, lods: [number, number, number, number] = [0, 0, 0, 0]
    for (const u of this.scene?.state.units ?? []) { const l = this.lods.get(u.id); if (l !== undefined && onTable(u)) lods[l] += u.figures.length }
    const fixed = [...this.static_].reduce((n, x) => n + (x instanceof THREE.Mesh || x instanceof THREE.Points ? bytesOf(x.geometry) : 0), 0) / 1e6
    const textures = (o.shadow ** 2 * 4 + (this.layer?.cv.width ?? 0) * (this.layer?.cv.height ?? 0) * 5.33 + 640 * 256 * 5.33 + (o.env ? 6 * (o.hd ? 1024 : 512) ** 2 * 5.33 : 0) + o.det ** 2 * 4 * 5.33 + px * (this.composer ? 8 * 5 * 2 : 4 * 2)) / 1e6, meshes = this.meshMB() + fixed
    return { quality: this.quality, fps: this.ema ? Math.round(1000 / this.ema) : 0, idle: this.idle, gpuMs: this.timer.ms === null ? null : +this.timer.ms.toFixed(1), cpuMs: +this.cost.toFixed(1), calls: i.render.calls, triangles: i.render.triangles, units: Math.round(this.plan.triangles), budget: Math.round(o.tris * this.relief), trimmed: this.plan.trimmed, lods, ultra: this.hot.size, streaming: pendingSculptures(), meshMB: Math.round(meshes), textureMB: Math.round(textures), capMB: o.meshMB + Math.round(textures), scale: this.res, dpr: +this.gl.getPixelRatio().toFixed(2), width: this.gl.domElement.width, height: this.gl.domElement.height }
  }
  /** Coste real de dibujar: fuerza fotogramas y espera a la GPU en cada uno. Devuelve milisegundos. */
  benchmark(n = 40) {
    const g = this.gl.getContext(), px = new Uint8Array(4), ms: number[] = [], raf = this.raf
    for (let i = 0; i < n; i++) { const t = performance.now(); this.dirty = true; this.gl.shadowMap.needsUpdate = true; this.frame(t); cancelAnimationFrame(this.raf); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); ms.push(performance.now() - t) }
    cancelAnimationFrame(raf); this.raf = requestAnimationFrame(this.frame); ms.sort((a, b) => a - b)
    return { median: +ms[n >> 1].toFixed(1), p95: +ms[Math.floor(n * 0.95)].toFixed(1) }
  }
}
