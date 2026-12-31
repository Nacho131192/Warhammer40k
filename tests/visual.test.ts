import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { buildMap, MAP_DEFS, SCENARIOS } from '../src/data/maps'
import { pointInPoly, polyDist } from '../src/engine/geometry'
import { dieFaces, dieRest } from '../src/render3d/fx'
import { groundGeometry, groundY, sceneryGeometry, slabGeometry, waterGeometry } from '../src/render3d/terrain'

describe('dados 3D', () => {
  it('las caras son planas y apuntan hacia fuera', () => { for (const f of dieFaces()) { expect(f.n.dot(f.mid)).toBeGreaterThan(0); for (const p of f.pts) expect(Math.abs(p.clone().sub(f.pts[0]).dot(f.n))).toBeLessThan(0.002) } })
  it('la cara del valor tirado queda hacia la cámara y con el número derecho', () => {
    const cam = new THREE.PerspectiveCamera(); cam.position.set(12, 30, 25); cam.lookAt(0, 0, 0)
    const view = new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), faces = dieFaces()
    faces.forEach((f, i) => {
      const q = dieRest(f, view, up), dots = faces.map(g => g.n.clone().applyQuaternion(q).dot(view))
      expect(dots.indexOf(Math.max(...dots))).toBe(i); expect(dots[i]).toBeCloseTo(1); expect(f.up.clone().applyQuaternion(q).dot(up)).toBeCloseTo(1)
    })
  })
})
describe('escenografía', () => {
  it('cada mapa se construye sin vértices rotos y dentro del presupuesto', () => {
    for (const d of MAP_DEFS) for (const size of ['chico', 'grande'] as const) {
      const m = buildMap(d.id, size), f = SCENARIOS[0].fuentes.map((x, i) => ({ id: `${i}`, name: x.name, pos: { x: x.x * m.w, y: x.y * m.h }, value: 2, nearSide: null }))
      for (const g of [groundGeometry(m), sceneryGeometry(m, f, 1), slabGeometry(m), waterGeometry(m)]) { if (!g) continue; expect(g.attributes.position.array.every((v: number) => Number.isFinite(v))).toBe(true); expect((g.index?.count ?? g.attributes.position.count) / 3).toBeLessThan(110_000) }
    }
  })
  it('lo que bloquea la visión en el motor tiene volumen alto, y solo ahí', () => {
    const m = buildMap('cascos', 'grande'), g = sceneryGeometry({ ...m }, [], 1), p = g.attributes.position, tall = new Set<string>()
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 2.2) { const q = { x: p.getX(i) + m.w / 2, y: p.getZ(i) + m.h / 2 }, t = m.terrain.find(z => (z.kind === 'roca' || z.kind === 'pecio') && (pointInPoly(q, z.poly) || polyDist(q, z.poly) < 1.6)); expect(t, `volumen alto suelto en ${q.x.toFixed(1)}, ${q.y.toFixed(1)}`).toBeTruthy(); tall.add(t!.id) }
    for (const t of m.terrain) if (t.kind === 'roca' || t.kind === 'pecio') expect(tall.has(t.id), t.id).toBe(true)
  })
  it('el suelo respeta canales, baluartes y pecios', () => {
    const m = buildMap('canal', 'grande'); for (const t of m.terrain) { const c = t.poly.reduce((a, p) => ({ x: a.x + p.x / t.poly.length, y: a.y + p.y / t.poly.length }), { x: 0, y: 0 }), y = groundY(m, c); if (t.kind === 'canal') expect(y).toBeLessThan(-0.5); if (t.kind === 'espigon') expect(y).toBeGreaterThan(0.5) }
  })
})
