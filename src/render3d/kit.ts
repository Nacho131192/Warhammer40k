/** Caja de piezas para modelar por código. Una geometría por modelo, con color y material por vértice. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface Paint { c: string; metal?: number; rough?: number; glow?: number }
export type P3 = [number, number, number]
const v = (p: P3) => new THREE.Vector3(...p)

export class Kit {
  private parts: THREE.BufferGeometry[] = []
  /** `detail` baja el número de caras en la calidad mínima. */
  constructor(private detail = 1) {}
  private seg(n: number) { return Math.max(4, Math.round(n * this.detail)) }

  add(g: THREE.BufferGeometry, m: Paint, at: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], scale: P3 | number = 1) {
    const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : v(scale)
    return this.put(g, m, new THREE.Matrix4().compose(v(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s))
  }
  private put(g: THREE.BufferGeometry, m: Paint, mat: THREE.Matrix4) {
    const q = g.index ? g.toNonIndexed() : g
    q.applyMatrix4(mat)
    for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k)
    const n = q.attributes.position.count, col = new Float32Array(n * 3), pbr = new Float32Array(n * 3), c = new THREE.Color(m.c)
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); pbr.set([m.metal ?? 0, m.rough ?? 0.75, m.glow ?? 0], i * 3) }
    q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.setAttribute('pbr', new THREE.BufferAttribute(pbr, 3))
    this.parts.push(q)
    return this
  }
  box(m: Paint, size: P3, at: P3, rot: P3 = [0, 0, 0]) { return this.add(new THREE.BoxGeometry(...size), m, at, rot) }
  ball(m: Paint, r: number | P3, at: P3, rot: P3 = [0, 0, 0]) { return this.add(new THREE.SphereGeometry(1, this.seg(12), this.seg(8)), m, at, rot, r) }
  cone(m: Paint, r: number, h: number, at: P3, rot: P3 = [0, 0, 0], sides = 10) { return this.add(new THREE.ConeGeometry(r, h, this.seg(sides)), m, at, rot) }
  ring(m: Paint, r: number, t: number, at: P3, rot: P3 = [0, 0, 0]) { return this.add(new THREE.TorusGeometry(r, t, this.seg(6), this.seg(16)), m, at, rot) }
  /** Cilindro o cono truncado entre dos puntos. */
  rod(m: Paint, a: P3, b: P3, r1: number, r2 = r1, sides = 8) {
    const A = v(a), B = v(b), d = B.clone().sub(A), L = d.length() || 1e-3
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    return this.put(new THREE.CylinderGeometry(r2, r1, L, this.seg(sides)), m, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)))
  }
  /** Tubo curvo que se afina hacia la punta. */
  tube(m: Paint, pts: P3[], r1: number, r2 = r1 * 0.3) {
    const c = new THREE.CatmullRomCurve3(pts.map(v)), n = this.seg(pts.length * 3)
    let a = c.getPoint(0)
    for (let i = 1; i <= n; i++) {
      const b = c.getPoint(i / n), ra = r1 + (r2 - r1) * ((i - 1) / n), rb = r1 + (r2 - r1) * (i / n)
      this.rod(m, [a.x, a.y, a.z], [b.x, b.y, b.z], ra, rb, 6); a = b
    }
    return this
  }
  /** Perfil de revolución: pares [radio, altura]. */
  lathe(m: Paint, prof: [number, number][], at: P3, rot: P3 = [0, 0, 0], scale: P3 | number = 1, sides = 14) {
    return this.add(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), this.seg(sides)), m, at, rot, scale)
  }
  /** Placa: contorno en XY extruido en Z, centrada en Z. */
  plate(m: Paint, pts: [number, number][], depth: number, at: P3, rot: P3 = [0, 0, 0]) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: false })
    g.translate(0, 0, -depth / 2)
    return this.add(g, m, at, rot)
  }
  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts)!
    this.parts.forEach(p => p.dispose())
    // Oclusión pintada: las zonas bajas y las caras que miran al suelo se oscurecen.
    const pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color
    for (let i = 0; i < pos.count; i++) {
      const k = (0.62 + 0.38 * Math.min(1, Math.max(0, pos.getY(i)) / 0.9)) * (0.82 + 0.18 * Math.max(-1, Math.min(1, nor.getY(i) + 0.4)))
      col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k)
    }
    g.computeBoundingBox(); g.computeBoundingSphere()
    return g
  }
}

/** Material único para todos los modelos: lee metal, rugosidad y emisión de cada vértice. */
export function kitMaterial(opts: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, ...opts })
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pbr;\nvarying vec3 vPbr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = pbr;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPbr;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vPbr.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vPbr.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vPbr.z;')
  }
  return m
}
