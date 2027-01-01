import { readdirSync, readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, test } from 'vitest'
import * as data from '../src/data/factions'
import type { Faction } from '../src/engine/types'
import { BONE } from '../src/render3d/bones'
import { buildSculpture, parseSculpture } from '../src/render3d/sculpts'

const dir = 'src/render3d/sculpts', facs = Object.values(data).flat().filter((f): f is Faction => !!f && typeof f === 'object' && 'units' in f)
const DENSE = ['faro', 'dique'], big = facs.flatMap(f => f.units.filter(d => DENSE.includes(f.id) || d.tag === 'lider' || d.tag === 'coloso')), dense = new Set(facs.filter(f => DENSE.includes(f.id)).flatMap(f => f.units.map(d => d.id)))
const read = (n: string) => { const b = gunzipSync(readFileSync(`${dir}/${n}`)); return parseSculpture(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer) }

describe('esculturas de Blender', () => {
  test('hay una por cada líder y coloso, por cada unidad del Faro y del Dique, y ninguna de más', () => {
    expect(big.length).toBe(32)
    expect(readdirSync(dir).filter(n => n.endsWith('.bin')).sort()).toEqual(big.flatMap(d => [`${d.id}.bin`, `${d.id}.hd.bin`]).sort())
  })
  test.each(big.map(d => [d.id, d] as const))('%s: geometría válida, ligera y con huesos', (id, d) => {
    expect(statSync(`${dir}/${id}.bin`).size).toBeLessThan(900_000); expect(statSync(`${dir}/${id}.hd.bin`).size).toBeLessThan(1_300_000)
    const hd = read(`${id}.hd.bin`), lo = read(`${id}.bin`); let last = Infinity; const heights: number[] = [], eyes: number[] = []
    for (const [s, l] of [[hd, 0], [lo, 1], [lo, 2], [lo, 3]] as const) for (const alt of [false, true]) {
      const m = buildSculpture(s, l, '#d0246f', alt, {})
      for (const g of [m.body, ...m.aims.map(a => a.geo)]) {
        const p = g.attributes.position, ix = g.index!, n = g.attributes.normal, w = g.attributes.rigB, b = g.attributes.rigA; let top = 0, bad = 0
        for (let i = 0; i < ix.count; i++) top = Math.max(top, ix.getX(i))
        for (let i = 0; i < p.count; i++) { if (![p.getX(i), p.getY(i), p.getZ(i), n.getX(i)].every(Number.isFinite) || w.getW(i) < 0 || w.getW(i) > 1 || !(Object.values(BONE) as number[]).includes(b.getW(i))) bad++ }
        expect(top).toBeLessThan(p.count); expect(bad).toBe(0)
      }
      if (alt) continue
      expect(m.triangles).toBeLessThan((dense.has(id) ? [150_000, 30_000, 14_000, 7_000] : [60_000, 30_000, 14_000, 7_000])[l]); if (dense.has(id) && l === 0) expect(m.triangles, 'nivel ultra').toBeGreaterThan(55_000); expect(m.triangles).toBeLessThan(last * 0.75); last = m.triangles
      expect(m.body.boundingBox!.min.y).toBeGreaterThan(-0.25); expect(m.height).toBeGreaterThan(1.3); heights.push(m.height); if (m.eye !== undefined) { expect(m.eye).toBeGreaterThan(m.height * 0.5); expect(m.eye).toBeLessThan(m.height); eyes.push(m.eye) }
    }
    // Mismos ojos y misma silueta en todos los niveles: cambiar de malla no mueve la cámara ni la línea de visión dibujada.
    expect(new Set(eyes.map(e => e.toFixed(3))).size).toBeLessThanOrEqual(1); expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.3)
    // El color de bando tiene que verse.
    expect(lo.groups.some(g => lo.paints[g.p][0] === 'S' && g.l === 3)).toBe(true)
    if (d.tag === 'coloso' || d.tag === 'montada') return
    if (id !== 'cantor' && id !== 'madre') for (const b of [BONE.torso, BONE.cabeza, BONE.piernaI, BONE.piernaD]) expect(lo.groups.some(g => g.b === b && g.l === 1)).toBe(true)
  })
})
