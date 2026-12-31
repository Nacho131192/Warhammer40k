import type { Vec } from '../engine/types'
/** Isolíneas por cuadrados de marcha sobre una rejilla de valores. */
export function isoSegments(get: (i: number, j: number) => number, cols: number, rows: number, level: number, cell: number): [Vec, Vec][] {
  const out: [Vec, Vec][] = []
  const mix = (a: number, b: number) => (!Number.isFinite(b) || !Number.isFinite(a) ? 0.5 : Math.max(0, Math.min(1, (level - a) / (b - a || 1e-9))))
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = get(i, j), b = get(i + 1, j), c = get(i + 1, j + 1), d = get(i, j + 1)
    const k = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0)
    if (k === 0 || k === 15) continue
    const T = () => ({ x: (i + mix(a, b)) * cell, y: j * cell }), R = () => ({ x: (i + 1) * cell, y: (j + mix(b, c)) * cell })
    const B = () => ({ x: (i + mix(d, c)) * cell, y: (j + 1) * cell }), L = () => ({ x: i * cell, y: (j + mix(a, d)) * cell })
    switch (k) {
      case 1: case 14: out.push([L(), T()]); break
      case 2: case 13: out.push([T(), R()]); break
      case 3: case 12: out.push([L(), R()]); break
      case 4: case 11: out.push([R(), B()]); break
      case 6: case 9: out.push([T(), B()]); break
      case 7: case 8: out.push([L(), B()]); break
      case 5: out.push([L(), T()], [R(), B()]); break
      case 10: out.push([T(), R()], [L(), B()]); break
    }
  }
  return out
}
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function noise(x: number, y: number, s: number) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g)
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v
}
/** Relieve fractal en [0,1]. */
export const relief = (x: number, y: number, seed: number) =>
  0.55 * noise(x, y, seed) + 0.28 * noise(x * 2.1, y * 2.1, seed + 1) + 0.12 * noise(x * 4.3, y * 4.3, seed + 2) + 0.05 * noise(x * 8.7, y * 8.7, seed + 3)
