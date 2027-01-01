/** Escaparate: una sola miniatura girando, con el modelo y el material de más detalle. */
import * as THREE from 'three'
import type { Faction, UnitDef } from '../engine/types'
import { ACTIONS, type ActionName, TIMING } from './bones'
import { detailTexture } from './detail'
import { kitDepth, kitMaterial } from './kit'
import { baseGeometry, baseStyle, type Lod, modelFor } from './models'

/** Comparte los vértices, pero no la animación: la misma malla puede estar a la vez en la mesa. */
function share(g: THREE.BufferGeometry) { const c = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) c.setAttribute(k, a); c.setIndex(g.index); c.boundingBox = g.boundingBox; c.boundingSphere = g.boundingSphere; return c }
export class Showcase {
  private gl: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60); private group = new THREE.Group(); private time = { value: 0 }; private action: { a: ActionName; t0: number } | null = null; private walk = 0; private mat!: THREE.MeshStandardMaterial; private detail!: THREE.WebGLArrayRenderTarget; private depth = kitDepth(this.time); private base = baseGeometry(); private env: THREE.Texture
  private style = ''; private yaw = -0.6; private pitch = 0.22; private dist = 6; private fitD = 6; private h = 2; private raf = 0; private last = 0; private held = false; private ro: ResizeObserver
  constructor(private box: HTMLElement, private spin: boolean) {
    this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.25; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; box.append(this.gl.domElement); this.detail = detailTexture(this.gl, 2048); this.mat = kitMaterial({}, true, true, this.time, this.detail.texture)
    const sky = new THREE.Scene(), g = new THREE.SphereGeometry(20, 24, 12), c: number[] = [], p = g.attributes.position, col = new THREE.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; col.set(y > 0 ? '#5a7488' : '#2a2622').lerp(new THREE.Color('#cdb08c'), 1 - Math.min(1, Math.abs(y) * 2.2)); c.push(col.r, col.g, col.b) } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); sky.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })))
    const pm = new THREE.PMREMGenerator(this.gl); this.env = pm.fromScene(sky, 0.03).texture; pm.dispose(); g.dispose(); this.scene.environment = this.env
    const key = new THREE.DirectionalLight('#ffe2bf', 3.2), rim = new THREE.DirectionalLight('#7fb4e0', 2.2); key.position.set(5, 8, 5); rim.position.set(-5, 4, -6); key.castShadow = true; key.shadow.mapSize.setScalar(2048); key.shadow.normalBias = 0.02; key.shadow.bias = -0.0005; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 6, bottom: -2, near: 1, far: 22 }); this.scene.add(key, rim, this.group)
    if (import.meta.env.DEV) (window as unknown as { __show: unknown }).__show = this; this.ro = new ResizeObserver(() => this.size()); this.ro.observe(box); this.size(); this.raf = requestAnimationFrame(this.frame)
  }
  private size() { const w = Math.max(1, this.box.clientWidth), h = Math.max(1, this.box.clientHeight); this.gl.setPixelRatio(Math.min(3, devicePixelRatio * 1.25)); this.gl.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix() }
  show(f: Faction, d: UnitDef, side: 0 | 1, alt: boolean, livery?: string, lod: Lod = 0, raw = false) {
    this.free(); this.group.clear(); const m = modelFor(f, d, side, alt, lod, livery, 0, raw), add = (src: THREE.BufferGeometry, x = 0, y = 0.1, z = 0, w = this.walk) => { const g = share(src); g.setAttribute('iAnim', new THREE.InstancedBufferAttribute(new Float32Array([w, 0, 0, 0]), 4)); const o = new THREE.InstancedMesh(g, this.mat, 1); o.setMatrixAt(0, new THREE.Matrix4()); o.customDepthMaterial = this.depth; o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.group.add(o); return o }
    add(m.body); for (const a of m.aims) add(a.geo, a.pivot[0], a.pivot[1] + 0.1, a.pivot[2]); if (this.style !== f.id) { this.style = f.id; this.base.dispose(); this.base = baseGeometry(baseStyle(f.id), true) } add(this.base, 0, 0, 0, 0).scale.set(d.radius, 0.1, d.radius)
    this.h = m.height; const r = Math.max(m.body.boundingSphere!.radius, m.height * 0.62, d.radius * 1.2), next = (r / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.12; this.dist *= next / this.fitD; this.fitD = next
    return { triangles: Math.round(m.triangles), bytes: [m.body, ...m.aims.map(a => a.geo)].reduce((n, g) => n + Object.entries(g.attributes).reduce((q, [k, a]) => (k === 'iAnim' ? q : q + (a as THREE.BufferAttribute).array.byteLength), g.index?.array.byteLength ?? 0), 0) }
  }
  private free() { for (const o of this.group.children) (o as THREE.Mesh).geometry?.dispose() }
  /** Enseña la malla de triángulos. */
  setWire(on: boolean) { this.mat.wireframe = on }
  /** Hace andar a la miniatura sin moverla del sitio. */
  private get moving() { return this.group.children.slice(0, -1) }
  setWalk(on: boolean) { this.walk = on ? 1 : 0; for (const o of this.moving) { const a = (o as THREE.Mesh).geometry.getAttribute('iAnim') as THREE.BufferAttribute; a.setX(0, this.walk); a.needsUpdate = true } }
  /** Reproduce una acción una vez. */
  act(a: ActionName) { this.action = { a, t0: performance.now() } }
  /** Solo desarrollo: dibuja un instante concreto y devuelve la imagen. */
  still(a: ActionName, k: number, walk = 0, yaw = 0.9) {
    for (const o of this.moving) { const x = (o as THREE.Mesh).geometry.getAttribute('iAnim') as THREE.BufferAttribute; x.setXYZW(0, walk, walk ? k * Math.PI * 2 : 0, ACTIONS.indexOf(a), k); x.needsUpdate = true }
    const y = this.h * 0.55, d = this.fitD * 1.12; this.time.value = 0; this.cam.position.set(Math.cos(yaw) * d, y + d * 0.2, Math.sin(yaw) * d); this.cam.lookAt(0, y, 0); this.gl.render(this.scene, this.cam); return this.gl.domElement
  }
  turn(dx: number, dy: number) { this.held = true; this.yaw -= dx * 0.008; this.pitch = Math.max(-0.1, Math.min(1.3, this.pitch + dy * 0.006)) }
  zoom(f: number) { this.dist = Math.max(this.fitD * 0.16, Math.min(this.fitD * 1.6, this.dist / f)) }
  private frame = (t: number) => {
    this.raf = requestAnimationFrame(this.frame); if (this.spin && !this.held) this.yaw += Math.min(60, t - this.last) * 0.0004; this.last = t; this.time.value = this.spin ? t / 1000 : 0
    if (this.action) { const k = (t - this.action.t0) / TIMING[this.action.a].ms, hold = this.action.a === 'caida' ? 1.7 : 1, on = k < hold; for (const o of this.moving) { const a = (o as THREE.Mesh).geometry.getAttribute('iAnim') as THREE.BufferAttribute; a.setZ(0, on ? ACTIONS.indexOf(this.action.a) : 0); a.setW(0, on ? Math.max(0, Math.min(0.999, k)) : 0); a.needsUpdate = true } if (!on) this.action = null }
    const y = this.h * 0.52; this.cam.position.set(Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist, y + Math.sin(this.pitch) * this.dist, Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist); this.cam.lookAt(0, y, 0); this.gl.render(this.scene, this.cam)
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.free(); this.group.clear(); this.mat.dispose(); this.detail.dispose(); this.depth.dispose(); this.base.dispose(); this.env.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); this.gl.domElement.remove() }
}
