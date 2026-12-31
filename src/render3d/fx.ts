/** Efectos: ambiente, humo, ondas, columnas de energía, dados físicos y posproceso. Sin reglas. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

/** Ceniza y pavesas: el movimiento se calcula en la GPU; no cuesta CPU. */
export function ambientDust(n: number, w: number, h: number, time: { value: number }): THREE.Points {
  const p = new Float32Array(n * 3), s = new Float32Array(n * 2), g = new THREE.BufferGeometry()
  for (let i = 0; i < n; i++) { p.set([(Math.random() - 0.5) * (w + 24), Math.random() * 17, (Math.random() - 0.5) * (h + 24)], i * 3); s.set([Math.random(), Math.random() < 0.16 ? 1 : 0], i * 2) }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 2))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: time, uB: { value: V(w + 24, 17, h + 24) }, uS: { value: 400 } },
    vertexShader: `attribute vec2 seed; uniform float uT, uS; uniform vec3 uB; varying float vE, vA;
      void main(){ vE = seed.y; vec3 q = position; float v = .6 + seed.x; q.x += uT * v * 1.1; q.y += seed.y > .5 ? uT * v * .8 : -uT * v * .22; q.z += sin(uT * .5 + seed.x * 40.) * .9 + uT * .25;
        q.xz = mod(q.xz + uB.xz * .5, uB.xz) - uB.xz * .5; q.y = mod(q.y, uB.y); vA = smoothstep(0., 1.5, q.y) * smoothstep(uB.y, uB.y - 4., q.y) * (.4 + .6 * seed.x);
        vec4 e = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * e; gl_PointSize = uS * (seed.y > .5 ? .07 : .085 + .06 * seed.x) / -e.z; }`,
    fragmentShader: `varying float vE, vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float a = (1. - d) * vA; gl_FragColor = vE > .5 ? vec4(3., 1.1, .25, a) : vec4(.62, .6, .56, a * .42); }`,
  })
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6
  return o
}

interface Puff { p: THREE.Vector3; v: THREE.Vector3; t0: number; ms: number; size: number; grow: number; c: THREE.Color; a: number }
/** Humo y polvo en partículas blandas. */
export class Smoke {
  readonly mesh: THREE.Points
  private list: Puff[] = []; private g = new THREE.BufferGeometry(); private u = { uS: { value: 400 } }
  constructor(private cap: number) {
    for (const [k, n] of [['position', 3], ['tint', 4], ['size', 1]] as const) this.g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage))
    this.mesh = new THREE.Points(this.g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: 'attribute vec4 tint; attribute float size; uniform float uS; varying vec4 vC; void main(){ vC = tint; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = min(uS * size / -e.z, 380.); }',
      fragmentShader: 'varying vec4 vC; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; float a = smoothstep(1., .1, d + sin(atan(q.y, q.x) * 5.) * .07); gl_FragColor = vec4(vC.rgb, vC.a * a); }',
    }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5
  }
  get active() { return this.list.length > 0 }
  add(p: THREE.Vector3, o: { t0: number; ms?: number; size?: number; grow?: number; c?: string; a?: number; v?: THREE.Vector3 }) {
    if (this.list.length < this.cap) this.list.push({ p: p.clone(), v: o.v ?? V((Math.random() - 0.5) * 0.7 + 0.3, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 0.7), t0: o.t0, ms: o.ms ?? 1300, size: o.size ?? 0.8, grow: o.grow ?? 1.6, c: new THREE.Color(o.c ?? '#4a4a48'), a: o.a ?? 0.5 })
  }
  update(now: number, px: number) {
    this.u.uS.value = px; this.list = this.list.filter(q => now < q.t0 + q.ms)
    const P = this.g.attributes.position as THREE.BufferAttribute, C = this.g.attributes.tint as THREE.BufferAttribute, S = this.g.attributes.size as THREE.BufferAttribute; let n = 0
    for (const q of this.list) { if (now < q.t0) continue; const t = (now - q.t0) / 1000, k = (now - q.t0) / q.ms; P.setXYZ(n, q.p.x + q.v.x * t, q.p.y + q.v.y * t, q.p.z + q.v.z * t); C.setXYZW(n, q.c.r, q.c.g, q.c.b, q.a * Math.min(1, k * 8) * (1 - k)); S.setX(n++, q.size * (1 + q.grow * k)) }
    P.needsUpdate = C.needsUpdate = S.needsUpdate = true; this.g.setDrawRange(0, n)
  }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

const glowMat = (frag: string, time: { value: number }) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: time },
  vertexShader: 'varying vec2 vU; varying vec3 vC; void main(){ vU = uv; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float uT; varying vec2 vU; varying vec3 vC; void main(){ ${frag} }`,
})
/** Columna de energía de las fuentes: sube y se desvanece. */
export const beamMesh = (time: { value: number }) => new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), glowMat('float s = .55 + .45 * sin(vU.x * 50.27 + uT * .7) * sin(vU.y * 9. - uT * 2.6); gl_FragColor = vec4(vC * s, pow(1. - vU.y, 2.2) * .5);', time), 12)
/** Onda de choque a ras de suelo. El canal alfa viaja en la escala del color. */
export const waveMesh = (time: { value: number }) => new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), glowMat('float d = length(vU - .5) * 2.; float a = smoothstep(.62, .92, d) * smoothstep(1., .93, d); gl_FragColor = vec4(vC * a * 1.6, a);', time), 16)
/** Sombra de contacto bajo cada peana: oclusión barata para todas las calidades. */
export function contactMesh(n: number) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; void main(){ float d = length(vU - .5) * 2.; gl_FragColor = vec4(.01, .015, .02, smoothstep(1., .45, d) * .62); }' })
  return new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m, n)
}

/* ---------- Dados ---------- */
interface Die { value: number; ok: boolean; at: THREE.Vector3; t0: number; end: number; spin: THREE.Quaternion; from: THREE.Vector3 }
const ROLL = 620, HOLD = 1250
/** Caras del trapezoedro pentagonal: normal, dirección «arriba» del número y vértices. */
export function dieFaces() {
  const h = 0.1056, eq = Array.from({ length: 10 }, (_, i) => V(Math.cos((i * Math.PI) / 5), i % 2 ? h : -h, Math.sin((i * Math.PI) / 5)))
  return Array.from({ length: 10 }, (_, k) => {
    const apex = V(0, k % 2 === 0 ? 1 : -1, 0), pts = [apex, eq[(k + 9) % 10], eq[k], eq[(k + 1) % 10]], mid = pts.reduce((a, p) => a.add(p), V()).multiplyScalar(0.25)
    const n = pts[1].clone().sub(apex).cross(pts[3].clone().sub(apex)).normalize(); if (n.dot(mid) < 0) n.negate()
    return { n, up: apex.clone().sub(pts[2]).normalize(), pts, mid }
  })
}
/** Giro que deja la cara `f` mirando hacia `view` con su número derecho. */
export function dieRest(f: { n: THREE.Vector3; up: THREE.Vector3 }, view: THREE.Vector3, camUp: THREE.Vector3) {
  const u = camUp.clone().addScaledVector(view, -camUp.dot(view)).normalize()
  const A = new THREE.Matrix4().makeBasis(f.up.clone().cross(f.n), f.up, f.n), B = new THREE.Matrix4().makeBasis(u.clone().cross(view), u, view)
  return new THREE.Quaternion().setFromRotationMatrix(B.multiply(A.transpose()))
}
export class Dice {
  readonly mesh: THREE.InstancedMesh
  private live: Die[] = []; private faces: { n: THREE.Vector3; up: THREE.Vector3 }[] = []; private tex: THREE.CanvasTexture
  constructor() {
    const geos: THREE.BufferGeometry[] = []; this.faces = dieFaces()
    for (let f = 0; f < 10; f++) {
      const { n, up, pts, mid } = dieFaces()[f], [apex, a, b] = pts, side = up.clone().cross(n), cx = f % 5, cy = Math.floor(f / 5)
      const order = n.dot(a.clone().sub(apex).cross(b.clone().sub(apex))) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], pos: number[] = [], uv: number[] = [], nor: number[] = []
      for (const i of order) { const q = pts[i], r = q.clone().sub(mid); pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); uv.push((cx + 0.5 + r.dot(side) * 0.42) / 5, 1 - (cy + 0.5 - r.dot(up) * 0.42) / 2) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geos.push(g)
    }
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 256; const x = cv.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 640, 256); x.fillStyle = '#0b1114'; x.font = '800 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
    for (let i = 0; i < 10; i++) x.fillText(String(i + 1), (i % 5) * 128 + 64, Math.floor(i / 5) * 128 + 68)
    this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace
    this.mesh = new THREE.InstancedMesh(mergeGeometries(geos)!, new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.32, metalness: 0.1, emissiveMap: this.tex, emissive: '#fff', emissiveIntensity: 0.12 }), 24); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 7
  }
  get active() { return this.live.length > 0 }
  /** Lanza hasta `max` dados con los valores que ya ha decidido el motor. */
  roll(vals: { v: number; ok: boolean }[], at: THREE.Vector3, right: THREE.Vector3, size: number, t0: number, max: number) {
    for (const d of this.live) d.end = Math.min(d.end, t0) // una tirada retira la anterior
    const list = vals.slice(0, max), row = Math.min(list.length, 7)
    list.forEach((d, i) => { const c = i % 7, r = Math.floor(i / 7), n = Math.min(row, list.length - r * 7), p = at.clone().addScaledVector(right, (c - (n - 1) / 2) * size * 2.3).add(V(0, r * size * 2.4, 0)); this.live.push({ value: d.v, ok: d.ok, at: p, t0: t0 + i * 28, end: t0 + i * 28 + ROLL + HOLD, spin: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)), from: right.clone().multiplyScalar(-size * (5 + Math.random() * 4)).add(V(0, size * 7, 0)) }) })
    if (this.live.length > 24) this.live.splice(0, this.live.length - 24)
  }
  update(now: number, cam: THREE.Camera, size: number) {
    this.live = this.live.filter(d => now < d.end); let n = 0
    const view = V(0, 0, 1).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion), M = new THREE.Matrix4(), c = new THREE.Color()
    for (const d of this.live) {
      if (now < d.t0) continue
      const t = Math.min(1, (now - d.t0) / ROLL), e = 1 - (1 - t) ** 3, q = dieRest(this.faces[d.value - 1], view, up)
      const spin = d.spin.clone().slerp(new THREE.Quaternion(), e), turn = new THREE.Quaternion().setFromAxisAngle(view, (1 - e) * 11)
      const bounce = Math.abs(Math.cos(t * Math.PI * 2.5)) * (1 - t) ** 1.4, p = d.at.clone().addScaledVector(d.from, 1 - e).add(V(0, bounce * size * 4, 0)), out = Math.min(1, (d.end - now) / 220)
      M.compose(p, turn.multiply(spin).multiply(q), V(1, 1, 1).multiplyScalar(size * out)); this.mesh.setMatrixAt(n, M); this.mesh.setColorAt(n++, c.set(t < 0.9 ? '#e8e2d2' : d.ok ? '#6fe0a8' : '#8b9196'))
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.tex.dispose(); this.mesh.dispose() }
}

/* ---------- Posproceso ---------- */
const QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
/** Oclusión ambiental en espacio de pantalla a partir de la profundidad. Escrita aquí porque esta versión de three no incluye una para WebGL. */
export class AoPass extends Pass {
  private m: THREE.ShaderMaterial; private q: FullScreenQuad
  constructor(private cam: THREE.PerspectiveCamera, taps: number) {
    super()
    this.m = new THREE.ShaderMaterial({ defines: { TAPS: taps }, uniforms: { tC: { value: null }, tD: { value: null }, uN: { value: 1 }, uF: { value: 1 }, uP: { value: new THREE.Vector2() }, uR: { value: 1 } }, vertexShader: QUAD,
      fragmentShader: `uniform sampler2D tC, tD; uniform float uN, uF, uR; uniform vec2 uP; varying vec2 vUv;
        float z(vec2 p){ float d = texture2D(tD, p).x; return uN * uF / (uF - d * (uF - uN)); }
        void main(){ vec4 c = texture2D(tC, vUv); float d = texture2D(tD, vUv).x; if (d >= .9999) { gl_FragColor = c; return; }
          float z0 = z(vUv), r = uR / z0, o = 0., a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
          for (int i = 0; i < TAPS; i++){ float k = (float(i) + .5) / float(TAPS), an = a + float(i) * 2.39996; vec2 s = vec2(cos(an), sin(an)) * r * sqrt(k) * uP;
            // La muestra opuesta anula la pendiente de los planos inclinados.
            float a1 = z0 - z(vUv + s), a2 = z0 - z(vUv - s), e = (a1 + a2) * .5; o += smoothstep(.02, .4, e) * smoothstep(1.3, .5, max(abs(a1), abs(a2))); }
          gl_FragColor = vec4(c.rgb * mix(vec3(1.), vec3(.2, .23, .28), clamp(o / float(TAPS) * 1.5, 0., 1.)), c.a); }` })
    this.q = new FullScreenQuad(this.m)
  }
  override render(gl: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const u = this.m.uniforms, asp = this.cam.aspect
    u.tC.value = read.texture; u.tD.value = read.depthTexture; u.uN.value = this.cam.near; u.uF.value = this.cam.far; u.uP.value.set(1 / asp, 1); u.uR.value = 0.6 / (2 * Math.tan((this.cam.fov * Math.PI) / 360))
    gl.setRenderTarget(this.renderToScreen ? null : write); this.q.render(gl)
  }
  override dispose() { this.m.dispose(); this.q.dispose() }
}
/** Etalonaje final: contraste, sombras frías, luces cálidas y grano leve. */
export const GRADE = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uTilt: { value: 0 } }, vertexShader: QUAD,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT, uTilt; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
    // Desenfoque leve arriba y abajo: aspecto de maqueta sin perder nitidez en el centro.
    if (uTilt > 0.) { float b = smoothstep(.36, .52, abs(vUv.y - .5)) * uTilt; vec3 a = c; for (int i = 1; i < 5; i++) { float o = float(i) * b * .0016; a += texture2D(tDiffuse, vUv + vec2(o * .6, o)).rgb + texture2D(tDiffuse, vUv - vec2(o * .6, o)).rgb; } c = a / 9.; } float l = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(l), c, 1.1); c = mix(c, c * c * (3. - 2. * c), .3); c += mix(vec3(-.008, .003, .02), vec3(.022, .006, -.016), smoothstep(.12, .72, l));
    c *= 1. - smoothstep(.45, .95, length((vUv - .5) * vec2(1.05, 1.1))) * .5; c += (fract(sin(dot(vUv * 917. + uT, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014; gl_FragColor = vec4(c, 1.); }`,
}
