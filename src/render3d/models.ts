/** Miniaturas de Bajamar. Diseño original, construido por código. El frente mira a +X; medidas en pulgadas. */
import type { Faction, UnitDef } from '../engine/types'
import * as THREE from 'three'
import { BONE } from './bones'
import type { Lod } from './lod'
import { buildSculpture, sculptureAt, sculptureTriangles } from './sculpts'
import { liveryMap } from './liveries'
import { Kit, type Model, type P3, type Paint } from './kit'

export const SIDE = ['#d0246f', '#2a74d6'] as const
const steel: Paint = { c: '#7b8488', metal: 0.9, rough: 0.4 }, iron: Paint = { c: '#3b4144', metal: 0.8, rough: 0.55 }, brass: Paint = { c: '#a87832', metal: 0.95, rough: 0.34 }
const wood: Paint = { c: '#5c432c', rough: 0.88 }, leather: Paint = { c: '#47301f', rough: 0.8 }, skin: Paint = { c: '#a8785c', rough: 0.7 }, rope: Paint = { c: '#a8956c', rough: 0.95 }
const lamp: Paint = { c: '#ffb95e', rough: 0.4, glow: 3.2 }, lens: Paint = { c: '#ff9a4a', rough: 0.2, glow: 1.9 }
const oil: Paint = { c: '#b5832a', rough: 0.58 }, tar: Paint = { c: '#2d3133', rough: 0.8 }
const linen: Paint = { c: '#c9bea4', rough: 0.92 }, rust: Paint = { c: '#a3472a', rough: 0.82 }
const navy: Paint = { c: '#2b3b4e', rough: 0.78 }, hull: Paint = { c: '#5d6a72', metal: 0.55, rough: 0.55 }, red: Paint = { c: '#74261f', metal: 0.4, rough: 0.6 }
const pearl: Paint = { c: '#d2c4b8', metal: 0.25, rough: 0.28 }, flesh: Paint = { c: '#246f70', rough: 0.4 }, dark: Paint = { c: '#123b45', rough: 0.35 }, polyp: Paint = { c: '#c9614b', rough: 0.6 }, bio: Paint = { c: '#5dffcf', rough: 0.4, glow: 2.6 }

interface Body { h?: number; coat?: Paint; legs?: Paint; chest?: Paint; wide?: number; skirt?: number; step?: number; lean?: number; pack?: boolean }
/** Cuerpo humano. Devuelve los puntos de anclaje de hombros y cabeza. */
function body(k: Kit, o: Body = {}) {
  const h = o.h ?? 1.5, w = (o.wide ?? 1) * 0.2, P = [1, -1, 0.35][k.pose], step = (o.step ?? 0.14) * P, lean = o.lean ?? 0.04
  const legs = o.legs ?? tar, coat = o.coat ?? oil, chest = o.chest ?? coat, hip = h * 0.46, sh = h * 0.78, T = sh - hip
  for (const z of [1, -1]) {
    const f = z * step, knee: P3 = [f * 0.7 + 0.07, h * 0.245, z * w * 0.6], ank: P3 = [f, 0.13, z * w * 0.65]
    k.bone(z > 0 ? BONE.piernaI : BONE.piernaD, [0, hip, z * w * 0.5], knee).bend2(legs, [0, hip + 0.03, z * w * 0.48], knee, ank, [[0, w * 0.5], [0.14, w * 0.56], [0.4, w * 0.42], [0.5, w * 0.38], [0.62, w * 0.42], [0.85, w * 0.28], [1, w * 0.25]], 13)
    k.bone(z > 0 ? BONE.piernaI : BONE.piernaD, [0, hip, z * w * 0.5], knee, 1)
    // Bota: caña, empeine, puntera y suela.
    k.loft(leather, [{ at: [f - 0.01, 0.05, z * w * 0.65], rx: w * 0.36, rz: w * 0.3 }, { at: [f, 0.13, z * w * 0.65], rx: w * 0.33, rz: w * 0.31 }, { at: [f, 0.27, z * w * 0.64], rx: w * 0.42, rz: w * 0.4 }, { at: [f, 0.29, z * w * 0.64], rx: w * 0.38, rz: w * 0.36 }], 0, 9, 10).ball(leather, [w * 0.72, 0.075, w * 0.3], [f + w * 0.24, 0.05, z * w * 0.65]).ball(leather, [w * 0.34, 0.056, w * 0.31], [f + w * 0.66, 0.048, z * w * 0.65]).plate({ c: '#1a1715', rough: 0.95 }, [[-w * 0.42, -w * 0.22], [-w * 0.46, 0], [-w * 0.42, w * 0.22], [w * 0.2, w * 0.3], [w * 0.75, w * 0.31], [w * 1.0, w * 0.16], [w * 1.0, -w * 0.16], [w * 0.75, -w * 0.31], [w * 0.2, -w * 0.3]], 0.03, [f, 0.016, z * w * 0.65], [-Math.PI / 2, 0, 0]).ring(iron, w * 0.36, 0.012, [f, 0.2, z * w * 0.645], [Math.PI / 2, 0, 0])
    // Rodillera: placa curva con cresta y correa.
    k.ball(iron, [w * 0.2, w * 0.42, w * 0.34], [knee[0] + w * 0.27, knee[1] + 0.005, z * w * 0.6], [0, 0, 0.12]).box(iron, [w * 0.1, w * 0.62, w * 0.07], [knee[0] + w * 0.45, knee[1] + 0.005, z * w * 0.6], [0, 0, 0.12]).ring(leather, w * 0.37, 0.011, [knee[0], knee[1] - w * 0.12, z * w * 0.6], [Math.PI / 2, 0, 0])
  }
  k.upper(hip)
  // Tronco esculpido por secciones: pelvis, cintura, costillas, pecho, hombros y cuello.
  const S = (t: number, rx: number, rz: number) => ({ at: [lean * t + (t > 0.5 ? 0.012 : 0), hip + T * t, 0] as P3, rx: w * rx, rz: w * rz })
  k.loft(chest, [S(-0.14, 0.5, 0.66), S(-0.02, 0.68, 0.88), S(0.16, 0.6, 0.76), S(0.3, 0.62, 0.78), S(0.52, 0.78, 0.98), S(0.72, 0.84, 1.12), S(0.88, 0.7, 1.12), S(0.98, 0.5, 0.86), S(1.06, 0.34, 0.4), S(1.16, 0.3, 0.32)], 0.018, 7, 18)
  k.box(chest, [0.018, T * 0.62, w * 0.16], [lean * 0.6 + w * 0.8, hip + T * 0.5, 0], [0, 0, -0.1]); for (let i = 0; i < 4; i++) k.ball(brass, 0.013, [lean * 0.5 + w * (0.71 + i * 0.05), hip + T * (0.26 + i * 0.16), 0])
  if (o.skirt) { const q = w * (1.1 + o.skirt), L = h * 0.25; k.flutter(0.45, hip, L).loft(coat, [{ at: [-0.01, hip - L, 0], rx: q * 0.88, rz: q * 1.04 }, { at: [0, hip - L * 0.7, 0], rx: q * 0.8, rz: q * 0.95 }, { at: [0, hip - L * 0.3, 0], rx: w * 0.92, rz: w * 1.06 }, { at: [0, hip + 0.03, 0], rx: w * 0.7, rz: w * 0.86 }], 0.13, 8, 34, true).upper(hip) }
  k.loft(leather, [{ at: [0, hip - 0.005, 0], rx: w * 0.78, rz: w * 0.93 }, { at: [0, hip + 0.055, 0], rx: w * 0.76, rz: w * 0.9 }], 0, 9, 18).box(brass, [0.022, 0.07, 0.085], [w * 0.77, hip + 0.025, 0]).box(tar, [0.012, 0.035, 0.045], [w * 0.785, hip + 0.025, 0])
  for (const z of [1, -1]) {
    k.box(leather, [0.09, 0.12, 0.1], [w * 0.25, hip - 0.04, z * w * 0.98]).box(leather, [0.1, 0.04, 0.11], [w * 0.25, hip + 0.015, z * w * 0.99]).ball(brass, 0.012, [w * 0.25 + 0.05, hip - 0.01, z * w * 1.0])
    k.tube(leather, [[w * 0.7, hip + 0.05, z * w * 0.42], [w * 0.88, hip + T * 0.45, z * w * 0.55], [w * 0.72, sh - 0.03, z * w * 0.6], [0, sh + 0.045, z * w * 0.62], [-w * 0.7, sh - 0.06, z * w * 0.5]], 0.021, 0.021)
  }
  k.ring(iron, w * 0.42, 0.032, [lean * 0.9, sh + 0.05, 0], [Math.PI / 2, 0, 0])
  if (o.pack !== false) k.box(tar, [0.16, 0.34, w * 1.5], [-w * 1.05, sh - 0.24, 0]).box(leather, [0.17, 0.1, w * 1.54], [-w * 1.06, sh - 0.12, 0]).rod(coat, [-w * 1.0, sh + 0.0, -w * 0.85], [-w * 1.0, sh + 0.0, w * 0.85], 0.065, 0.065, 10).ring(leather, 0.067, 0.01, [-w, sh, w * 0.45]).ring(leather, 0.067, 0.01, [-w, sh, -w * 0.45]).rod(iron, [-w * 1.55, sh - 0.4, w * 0.4], [-w * 1.55, sh - 0.08, w * 0.4], 0.055, 0.055, 10).ball(brass, 0.05, [-w * 1.55, sh - 0.07, w * 0.4])
  return { sh: [lean, sh - 0.04, 0] as P3, w, head: [lean + 0.02, sh + h * 0.12, 0] as P3, h }
}
type B = ReturnType<typeof body>
function arm(k: Kit, b: B, side: 1 | -1, hand: P3, m: Paint, pad?: Paint) {
  const s: P3 = [b.sh[0], b.sh[1], side * b.w * 1.15], mid: P3 = [(s[0] + hand[0]) / 2 - 0.03, (s[1] + hand[1]) / 2 - 0.09, (s[2] + hand[2]) / 2 + side * 0.07]
  const grip = k.gripped
  if (!grip) k.arms(side, s, mid).bone(side > 0 ? BONE.brazoI : BONE.brazoD, s, mid)
  k.ball(m, [b.w * 0.42, b.w * 0.4, b.w * 0.42], s).bend2(m, s, mid, hand, [[0, b.w * 0.4], [0.18, b.w * 0.43], [0.42, b.w * 0.33], [0.52, b.w * 0.31], [0.66, b.w * 0.35], [0.9, b.w * 0.24], [1, b.w * 0.22]], 12)
  if (pad) k.ball(pad, [b.w * 0.6, b.w * 0.42, b.w * 0.6], [s[0], s[1] + 0.03, s[2]]).ring(pad, b.w * 0.5, 0.016, [s[0], s[1] - 0.02, s[2]], [Math.PI / 2, 0, 0])
  if (!grip) k.hold(side)
  k.ring(m, b.w * 0.27, 0.014, [(mid[0] + hand[0] * 3) / 4, (mid[1] + hand[1] * 3) / 4, (mid[2] + hand[2] * 3) / 4], [0, Math.PI / 2, Math.PI / 2]).rod(leather, [hand[0] - 0.05, hand[1] - 0.01, hand[2]], [hand[0] + 0.01, hand[1], hand[2]], b.w * 0.3, b.w * 0.29)
  // Puño: palma, cuatro dedos cerrados y pulgar.
  const q = b.w * 0.26; k.box(leather, [q * 1.7, q * 2.1, q * 1.5], hand); for (let i = 0; i < 4; i++) k.rod(leather, [hand[0] + q * 0.75, hand[1] + q * (0.78 - i * 0.52), hand[2] - q * 0.7], [hand[0] + q * 0.95, hand[1] + q * (0.74 - i * 0.52), hand[2] + q * 0.6], q * 0.3, q * 0.27, 6)
  k.rod(leather, [hand[0] - q * 0.2, hand[1] + q * 0.9, hand[2] - side * q * 0.5], [hand[0] + q * 0.9, hand[1] + q * 1.15, hand[2] - side * q * 0.2], q * 0.34, q * 0.28, 6)
  k.release()
}
/** Cabeza con cráneo, mandíbula, nariz, cejas, ojos, boca y orejas. */
const lip: Paint = { c: '#7d4a3c', rough: 0.6 }, eyeW: Paint = { c: '#d8d2c6', rough: 0.3 }, iris0: Paint = { c: '#1b1512', rough: 0.15 }, hair: Paint = { c: '#33261d', rough: 0.9 }
const face = (k: Kit, b: B, r = 0.125) => {
  const [x, y, z] = b.head; k.headBone([x - 0.02, y - 0.16, 0])
  k.loft(skin, [{ at: [x + r * 0.2, y - r * 1.12, z], rx: r * 0.36, rz: r * 0.34 }, { at: [x + r * 0.2, y - r * 0.98, z], rx: r * 0.62, rz: r * 0.54 }, { at: [x + r * 0.12, y - r * 0.6, z], rx: r * 0.8, rz: r * 0.74 }, { at: [x + r * 0.03, y - r * 0.1, z], rx: r * 0.94, rz: r * 0.86 }, { at: [x, y + r * 0.45, z], rx: r * 0.98, rz: r * 0.88 }, { at: [x - r * 0.05, y + r * 0.9, z], rx: r * 0.72, rz: r * 0.64 }, { at: [x - r * 0.06, y + r * 1.12, z], rx: r * 0.2, rz: r * 0.2 }], 0, 9, 16)
  k.loft(skin, [{ at: [x + r * 1.0, y - r * 0.36, z], rx: r * 0.2, rz: r * 0.17 }, { at: [x + r * 0.98, y - r * 0.2, z], rx: r * 0.14, rz: r * 0.11 }, { at: [x + r * 0.92, y + r * 0.14, z], rx: r * 0.08, rz: r * 0.07 }], 0, 9, 8)
  for (const s of [1, -1]) k.ball(eyeW, r * 0.13, [x + r * 0.8, y + r * 0.02, z + s * r * 0.34]).ball(iris0, r * 0.075, [x + r * 0.9, y + r * 0.02, z + s * r * 0.35]).ball(skin, [r * 0.17, r * 0.07, r * 0.2], [x + r * 0.83, y + r * 0.2, z + s * r * 0.34]).box(hair, [r * 0.08, r * 0.05, r * 0.3], [x + r * 0.95, y + r * 0.27, z + s * r * 0.34], [s * 0.15, 0, 0]).ball(skin, [r * 0.16, r * 0.24, r * 0.07], [x - r * 0.02, y - r * 0.02, z + s * r * 0.9])
  k.box(lip, [r * 0.06, r * 0.06, r * 0.42], [x + r * 0.86, y - r * 0.64, z]).loft(hair, [{ at: [x - r * 0.32, y - r * 0.6, z], rx: r * 0.55, rz: r * 0.68 }, { at: [x - r * 0.22, y + r * 0.1, z], rx: r * 0.86, rz: r * 0.92 }, { at: [x - r * 0.12, y + r * 0.75, z], rx: r * 0.84, rz: r * 0.8 }, { at: [x - r * 0.08, y + r * 1.18, z], rx: r * 0.2, rz: r * 0.2 }], 0.03, 11, 14)
}
function hardhat(k: Kit, b: B, m: Paint) { face(k, b); const [x, y] = b.head; k.lathe(m, [[0.21, 0], [0.155, 0.02], [0.14, 0.09], [0.07, 0.15], [0, 0.16]], [x, y + 0.03, 0]); k.box(m, [0.3, 0.03, 0.03], [x, y + 0.17, 0]); k.ball(lamp, 0.045, [x + 0.16, y + 0.1, 0]).ring(iron, 0.05, 0.018, [x + 0.16, y + 0.1, 0], [0, Math.PI / 2, 0]).box(iron, [0.1, 0.09, 0.13], [x + 0.1, y - 0.07, 0]); for (const z of [1, -1]) k.rod(iron, [x + 0.1, y - 0.08, z * 0.06], [x + 0.17, y - 0.12, z * 0.12], 0.035).ball(lens, 0.032, [x + 0.115, y + 0.015, z * 0.05]) ; k.upper(b.h * 0.46) }
function diver(k: Kit, b: B, m: Paint, r = 0.2) {
  const [x, y] = b.head; k.headBone([x - 0.02, y - 0.16, 0])
  k.ball(m, r, [x, y + 0.03, 0]).ring(m, r * 0.95, 0.035, [x, y - r * 0.6, 0], [Math.PI / 2, 0, 0])
  k.ring(brass, r * 0.5, 0.028, [x + r * 0.86, y + 0.04, 0], [0, Math.PI / 2, 0]).ball(lens, [0.03, r * 0.45, r * 0.45], [x + r * 0.85, y + 0.04, 0])
  for (const z of [1, -1]) k.ring(brass, r * 0.3, 0.02, [x + r * 0.2, y + 0.05, z * r * 0.93]).ball(lens, [r * 0.25, r * 0.25, 0.02], [x + r * 0.2, y + 0.05, z * r * 0.93])
  k.upper(b.h * 0.46)
}
function hood(k: Kit, b: B, m: Paint) {
  face(k, b, 0.11); const [x, y] = b.head
  k.loft(m, [{ at: [x - 0.05, y - 0.24, 0], rx: 0.21, rz: 0.25 }, { at: [x - 0.05, y - 0.15, 0], rx: 0.17, rz: 0.2 }, { at: [x - 0.045, y - 0.05, 0], rx: 0.135, rz: 0.155 }], 0.09, 8, 20, true)
  k.loft(m, [{ at: [x - 0.075, y - 0.1, 0], rx: 0.13, rz: 0.158 }, { at: [x - 0.06, y + 0.03, 0], rx: 0.148, rz: 0.162 }, { at: [x - 0.05, y + 0.13, 0], rx: 0.15, rz: 0.142 }, { at: [x - 0.075, y + 0.2, 0], rx: 0.105, rz: 0.09 }, { at: [x - 0.13, y + 0.25, 0], rx: 0.03, rz: 0.025 }], 0.035, 7, 18, true).ring(m, 0.128, 0.022, [x + 0.045, y + 0.03, 0], [0, Math.PI / 2, 0])
  k.box(tar, [0.03, 0.05, 0.17], [x + 0.115, y + 0.012, 0]); for (const z of [1, -1]) k.ring(brass, 0.03, 0.009, [x + 0.132, y + 0.012, z * 0.043], [0, Math.PI / 2, 0]).ball(lens, 0.024, [x + 0.126, y + 0.012, z * 0.043])
  k.upper(b.h * 0.46)
}
function cap(k: Kit, b: B, side: Paint) { face(k, b); const [x, y] = b.head; k.lathe(linen, [[0.13, 0], [0.18, 0.05], [0.17, 0.09], [0, 0.11]], [x, y + 0.08, 0]).ring(side, 0.13, 0.025, [x, y + 0.09, 0], [Math.PI / 2, 0, 0]) ; k.upper(b.h * 0.46) }
/** Arma larga en las dos manos, apuntando al frente. */
function gun(k: Kit, b: B, m: Paint, len: number, r: number, sleeve: Paint, o: { drum?: Paint; mouth?: number; pad?: Paint; stock?: Paint } = {}) {
  const y = b.sh[1] - 0.13, z = -0.1; k.twoHands(b.sh)
  arm(k, b, -1, [0.16, y - 0.05, z], sleeve, o.pad); arm(k, b, 1, [0.36, y - 0.03, z + 0.05], sleeve, o.pad)
  k.box(o.stock ?? wood, [0.3, 0.1, 0.06], [0.02, y - 0.02, z]).box(iron, [0.26, 0.12, 0.09], [0.24, y, z]).rod(m, [0.3, y + 0.02, z], [0.3 + len, y + 0.02, z], r, o.mouth ?? r)
  if (o.drum) k.rod(o.drum, [0.24, y - 0.12, z - 0.07], [0.24, y - 0.12, z + 0.09], 0.09)
}
const pole = (k: Kit, a: P3, b: P3, r = 0.03, m = wood) => k.rod(m, a, b, r)
/** Hoja curva en el plano XY. */
function sickle(k: Kit, at: P3, size: number, rot: P3, m = steel) {
  const pts: [number, number][] = []
  for (let i = 0; i <= 8; i++) { const a = -0.4 + (i / 8) * 2.7; pts.push([Math.cos(a) * size, Math.sin(a) * size]) }
  for (let i = 8; i >= 0; i--) { const a = -0.4 + (i / 8) * 2.7, r = size * (0.99 - 0.24 * Math.sin((Math.PI * (8 - i)) / 8 * 0.9 + 0.15)); pts.push([Math.cos(a) * r, Math.sin(a) * r]) }
  k.plate(m, pts, 0.025, at, rot)
}
const blade = (k: Kit, a: P3, b: P3, w = 0.07) => k.rod({ ...steel, rough: 0.25 }, a, b, w, 0.012, 4)
/** Vela hinchada por el viento, con costuras y refuerzos. */
function canvasSail(k: Kit, m: Paint, h: number, w: number, [x, y, z]: P3) {
  const nx = 9, ny = 10, pos: number[] = [], idx: number[] = [], P = (u: number, t: number) => { const wide = w * (1 - t) * (1 + 0.1 * Math.sin(t * 3.1)), b = Math.sin(u * Math.PI * 0.92) * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * w * 0.24; return [x - 0.04 - wide * u, y + h * (0.1 + 0.05 * u * (1 - t)) + h * 0.87 * t, z + b] }
  for (const s of [0, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const p = P(i / nx, j / ny); pos.push(p[0], p[1], p[2] + (s ? 0.016 : 0)) }
  const N = (nx + 1) * (ny + 1); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c, N + a, N + c, N + b, N + b, N + c, N + d) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); k.flutter(0.5, y + h, h).add(g, m)
  for (const t of [0.2, 0.42, 0.64]) k.tube(rope, [0, 0.33, 0.66, 1].map(u => { const p = P(u, t); return [p[0], p[1], p[2] + 0.02] as P3 }), 0.009, 0.009)
  const c = P(1, 0); k.tube(rope, [[x, y + h * 0.97, z], P(0.98, 0.5) as P3, c as P3], 0.012, 0.012).still()
}
function sail(k: Kit, m: Paint, h: number, w: number, at: P3, stripe?: Paint) {
  const [x, y, z] = at
  k.rod(wood, [x, y - 0.1, z], [x, y + h, z], 0.05, 0.03)
  canvasSail(k, m, h, w, at)
  if (stripe) k.plate(stripe, [[-w * 0.03, h * 0.34], [-w * 0.77, h * 0.36], [-w * 0.64, h * 0.47], [-w * 0.03, h * 0.47]], 0.045, [x - 0.03, y, z], [0, 0.18, 0])
}
/** Casco de barco con proa, borda y cubierta. */
function ship(k: Kit, L: number, W: number, H: number, y: number, m: Paint, low: Paint, deck = wood) {
  const plan = (s: number): [number, number][] => [[L * 0.5, 0], [L * 0.3, W * 0.42 * s], [-L * 0.32, W * 0.5 * s], [-L * 0.48, W * 0.34 * s], [-L * 0.48, -W * 0.34 * s], [-L * 0.32, -W * 0.5 * s], [L * 0.3, -W * 0.42 * s]]
  const up: P3 = [-Math.PI / 2, 0, 0]
  k.plate(low, plan(0.7).map(([a, b]) => [a * 0.9, b]), H * 0.4, [0, y + H * 0.2, 0], up)
  k.plate(m, plan(1), H * 0.55, [0, y + H * 0.62, 0], up)
  k.plate(deck, plan(0.86).map(([a, b]) => [a * 0.93, b]), 0.06, [0, y + H * 0.91, 0], up)
  for (const z of [1, -1]) {
    k.rivets(steel, [-L * 0.3, y + H * 0.82, z * W * 0.5], [L * 0.28, y + H * 0.82, z * W * 0.43], Math.round(L * 4)).rivets(steel, [-L * 0.3, y + H * 0.42, z * W * 0.5], [L * 0.28, y + H * 0.42, z * W * 0.43], Math.round(L * 4))
    for (let i = 0; i < Math.round(L * 1.3); i++) { const t = i / Math.max(1, Math.round(L * 1.3) - 1), x = -L * 0.3 + L * 0.56 * t, zz = z * (W * 0.48 - W * 0.07 * t); k.rod(iron, [x, y + H * 0.9, zz], [x, y + H * 0.9 + 0.24, zz], 0.018, 0.018, 4) }
    k.rod(iron, [-L * 0.3, y + H * 0.9 + 0.23, z * W * 0.48], [L * 0.26, y + H * 0.9 + 0.23, z * W * 0.41], 0.016, 0.016, 4)
  }
  // Costuras de chapa, ojos de buey, respiraderos, escotilla, bitas y cadena.
  for (const z of [1, -1]) {
    for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5, x = -L * 0.3 + L * 0.56 * t, zz = z * (W * 0.505 - W * 0.07 * t); k.box(tar, [0.018, H * 0.5, 0.02], [x + L * 0.05, y + H * 0.62, zz]).ring(brass, H * 0.09, H * 0.024, [x, y + H * 0.66, zz]).ball(lens, [H * 0.075, H * 0.075, 0.012], [x, y + H * 0.66, zz]) }
    k.lathe(iron, [[0.05, 0], [0.045, 0.1], [0.075, 0.13], [0.07, 0.16], [0, 0.17]], [L * 0.36, y + H * 0.93, z * W * 0.24], [0, 0, 0], 1, 8).box(rust, [L * 0.5, 0.03, 0.03], [-L * 0.02, y + H * 0.36, z * W * 0.49])
    for (let i = 0; i < 6; i++) k.ring(iron, 0.05, 0.016, [L * 0.4 - 0.01 * i, y + H * 0.72 - i * 0.075, z * (W * 0.2 + 0.02 * i)], [i % 2 ? Math.PI / 2 : 0, 0.5, 0])
  }
  for (const x of [-0.36, -0.22]) k.rod(iron, [L * x, y + H * 0.93, -W * 0.2], [L * x, y + H * 0.93 + 0.2, -W * 0.2], 0.05, 0.05, 8).tube(iron, [[L * x, y + H * 0.93 + 0.18, -W * 0.2], [L * x + 0.03, y + H * 0.93 + 0.28, -W * 0.2], [L * x + 0.13, y + H * 0.93 + 0.28, -W * 0.2]], 0.055, 0.075)
  k.box(iron, [0.3, 0.05, 0.3], [L * 0.24, y + H * 0.95, 0]).ring(brass, 0.09, 0.015, [L * 0.24, y + H * 0.95 + 0.04, 0], [Math.PI / 2, 0, 0])
  k.plate(iron, [[0, -H * 0.5], [L * 0.09, H * 0.35], [L * 0.04, H * 0.45], [-L * 0.06, H * 0.1]], 0.07, [L * 0.46, y + H * 0.55, 0]) // espolón
  return y + H * 0.93
}
function leg(k: Kit, hip: P3, foot: P3, r: number, m: Paint, joint: Paint, lift = 0.55) {
  const knee: P3 = [(hip[0] + foot[0] * 1.6) / 2.6, hip[1] + lift, hip[2] + (foot[2] - hip[2]) * 0.62], ank: P3 = [foot[0], 0.16, foot[2]], mid = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  k.bone(BONE.pata, hip, knee)
  k.rod(joint, hip, knee, r * 0.6, r * 0.7).rod(m, mid(hip, knee, 0.2), mid(hip, knee, 0.85), r * 1.05, r * 1.25, 6)
  k.bone(BONE.pata, hip, knee, 1).rod(joint, knee, ank, r * 0.62, r * 0.42).rod(m, mid(knee, ank, 0.12), mid(knee, ank, 0.66), r * 1.2, r * 0.78, 6)
  // Pistón hidráulico y articulaciones.
  const o = r * 1.15; k.rod(steel, [hip[0] + o, hip[1], hip[2]], [mid(knee, ank, 0.35)[0] + o, mid(knee, ank, 0.35)[1], mid(knee, ank, 0.35)[2]], r * 0.22).ball(joint, r * 1.3, knee).ball(joint, r * 1.25, hip).ring(brass, r * 1.05, r * 0.2, knee)
  k.lathe(joint, [[r * 2.1, 0], [r * 1.9, 0.07], [r * 0.9, 0.13], [r * 0.5, 0.22]], [foot[0], 0, foot[2]], [0, 0, 0], 1, 8)
  for (let i = 0; i < 3; i++) { const a = i * 2.094; k.box(iron, [r * 1.5, 0.08, r * 0.6], [foot[0] + Math.cos(a) * r * 2, 0.04, foot[2] + Math.sin(a) * r * 2], [0, -a, 0]) }
  // Mangueras y placa de protección de la rodilla.
  k.tube(tar, [[hip[0] - r, hip[1], hip[2]], [knee[0] - r * 1.7, knee[1] - r * 0.4, knee[2]], [mid(knee, ank, 0.4)[0] - r * 1.1, mid(knee, ank, 0.4)[1], mid(knee, ank, 0.4)[2]]], r * 0.16, r * 0.16).box(m, [r * 0.7, r * 2.1, r * 2.1], [knee[0] + r * 1.35, knee[1], knee[2]], [0, 0, 0.12])
  k.still()
}
/** Torreta articulada: gira sobre su base para apuntar. */
function turret(k: Kit, at: P3, s: number, m: Paint, barrels: number, len: number) {
  k.lathe(iron, [[s * 1.15, 0], [s * 1.15, s * 0.12], [s, s * 0.16]], at); k.part(at)
  k.lathe(m, [[s * 1.02, s * 0.12], [s * 1.05, s * 0.4], [s * 0.82, s * 0.8], [0, s * 0.86]], at, [0, 0, 0], [1.2, 1, 1], 8)
  k.box(m, [s * 0.5, s * 0.62, s * 1.5], [at[0] + s * 0.86, at[1] + s * 0.46, at[2]], [0, 0, 0.18]).box(iron, [s * 0.9, s * 0.3, s * 0.8], [at[0] - s * 1.0, at[1] + s * 0.42, at[2]]).lathe(iron, [[s * 0.26, 0], [s * 0.26, s * 0.16], [0, s * 0.2]], [at[0] - s * 0.25, at[1] + s * 0.82, at[2] + s * 0.35]).box(lens, [0.03, s * 0.1, s * 0.3], [at[0] + s * 1.13, at[1] + s * 0.72, at[2]])
  k.bone(BONE.retroceso, at); for (let i = 0; i < barrels; i++) { const z = at[2] + (i - (barrels - 1) / 2) * s * 0.62, y = at[1] + s * 0.46, x = at[0] + s; k.rod(steel, [x, y, z], [x + len, y + s * 0.1, z], s * 0.14, s * 0.12).rod(iron, [x, y, z], [x + len * 0.42, y + s * 0.04, z], s * 0.21, s * 0.19).rod(iron, [x + len * 0.86, y + s * 0.085, z], [x + len * 1.04, y + s * 0.105, z], s * 0.21) }
  k.end()
}

/** Percebes, verrugas y crestas repartidos sobre un cuerpo ovalado. */
function barnacles(k: Kit, at: P3, r: P3, n: number, size: number, seed = 1) {
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + seed, y = 0.95 - (i / n) * 1.25, q = Math.sqrt(Math.max(0, 1 - y * y)), p: P3 = [at[0] + Math.cos(a) * q * r[0], at[1] + y * r[1], at[2] + Math.sin(a) * q * r[2]], s = size * (0.6 + ((i * 7) % 5) * 0.16); if (i % 3) k.lathe(pearl, [[s, 0], [s * 0.72, s * 0.9], [s * 0.4, s * 0.86], [s * 0.3, s * 0.5]], p, [Math.sin(a) * q * 1.3, 0, -Math.cos(a) * q * 1.3], 1, 7); else k.ball(polyp, s * 0.7, p) }
}
type Sculpt = (k: Kit, side: Paint, alt: boolean) => void
const crewman = (k: Kit, side: Paint, wide = 1) => { const b = body(k, { coat: oil, skirt: 0.12, wide }); k.box(side, [0.05, 0.2, 0.26], [b.sh[0] - 0.19, b.sh[1] - 0.17, 0]); return b }
// Orden del Faro: túnica larga, hombreras de cobre y un farol encendido por cabeza.
const bone: Paint = { c: '#d3c8ae', rough: 0.7 }, copper: Paint = { c: '#4d8a78', metal: 0.75, rough: 0.5 }, cloak: Paint = { c: '#43324a', rough: 0.95 }, glassy: Paint = { c: '#ffd48a', rough: 0.15, glow: 2.6 }, crystal: Paint = { c: '#7fc9c4', metal: 0.15, rough: 0.08, glow: 0.35 }
function lantern(k: Kit, b: B) {
  const [x, y] = b.head; k.headBone([x - 0.02, y - 0.16, 0]); k.lathe(copper, [[0.13, -0.1], [0.17, -0.06], [0.17, 0]], [x, y, 0]).lathe(glassy, [[0.11, 0], [0.145, 0.12], [0.11, 0.26]], [x, y, 0]).lathe(copper, [[0.18, 0.25], [0.15, 0.3], [0.06, 0.4], [0.05, 0.46], [0, 0.47]], [x, y, 0]).ring(brass, 0.05, 0.014, [x, y + 0.5, 0])
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; k.rod(copper, [x + Math.cos(a) * 0.155, y - 0.01, Math.sin(a) * 0.155], [x + Math.cos(a) * 0.155, y + 0.26, Math.sin(a) * 0.155], 0.012, 0.012, 4) }
  k.upper(b.h * 0.46)
}
function keeper(k: Kit, h: number, wide: number, side: Paint) {
  const b = body(k, { h, coat: bone, legs: tar, skirt: 0.55, wide, pack: false }); lantern(k, b)
  k.flutter(0.9, h * 0.72, h * 0.62).loft(cloak, [{ at: [-0.21, h * 0.05, 0], rx: b.w * 1.12, rz: b.w * 1.95 }, { at: [-0.18, h * 0.22, 0], rx: b.w * 0.98, rz: b.w * 1.72 }, { at: [-0.13, h * 0.45, 0], rx: b.w * 0.8, rz: b.w * 1.4 }, { at: [-0.08, h * 0.66, 0], rx: b.w * 0.68, rz: b.w * 1.16 }, { at: [-0.03, h * 0.79, 0], rx: b.w * 0.42, rz: b.w * 0.56 }], 0.1, 10, 34, true)
  k.flutter(0.5, h * 0.62, 0.62).plate(side, [[-0.09, 0], [0.09, 0], [0.09, -0.62], [0, -0.52], [-0.09, -0.62]], 0.03, [b.w * 1.02, h * 0.62, 0], [0, Math.PI / 2, 0]).upper(h * 0.46)
  k.lathe(copper, [[b.w * 0.95, 0], [b.w * 0.8, 0.08], [b.w * 0.5, 0.12]], [0.02, b.sh[1] - 0.02, 0])
  return b
}
function halberd(k: Kit, foot: P3, len: number, s = 1) { const [x, y, z] = foot; k.rod(copper, foot, [x, y + len, z], 0.035).plate(crystal, [[0.02, 0], [0.32 * s, -0.12], [0.4 * s, 0.3], [0.2 * s, 0.52], [0.02, 0.36]], 0.045, [x, y + len - 0.45, z]).cone(crystal, 0.06, 0.5 * s, [x, y + len + 0.22, z], [0, 0, 0], 5).ring(brass, 0.07, 0.02, [x, y + len - 0.5, z], [Math.PI / 2, 0, 0]) }
// Consorcio Meridiano: abrigo ciruela, sombrero de disco e instrumentos de porcelana y latón.
const china: Paint = { c: '#dfe0da', metal: 0.05, rough: 0.25 }, plum: Paint = { c: '#5e3d6b', rough: 0.85 }, iris: Paint = { c: '#c49bff', rough: 0.1, glow: 2.4 }
function surveyor(k: Kit, h: number, side: Paint, brim: number) {
  const b = body(k, { h, coat: plum, legs: { c: '#3b3942', rough: 0.85 }, skirt: 0.35, wide: 0.95 }), [x, y] = b.head; face(k, b, 0.118)
  k.lathe(china, [[brim, 0], [brim * 0.98, 0.025], [0.13, 0.05], [0.11, 0.13], [0, 0.14]], [x, y + 0.08, 0], [0, 0, -0.06], 1, 20).ring(brass, brim * 0.99, 0.014, [x, y + 0.09, 0], [Math.PI / 2, 0.06, 0]).rod(brass, [x + 0.08, y + 0.02, -0.05], [x + 0.2, y + 0.02, -0.05], 0.04, 0.05).ball(iris, [0.015, 0.04, 0.04], [x + 0.205, y + 0.02, -0.05]).box(side, [0.03, 0.16, 0.2], [b.w * 0.85, b.sh[1] - 0.22, 0])
  return b
}
function armillary(k: Kit, at: P3, r: number) { k.ring(brass, r, r * 0.06, at).ring(brass, r * 0.96, r * 0.05, at, [Math.PI / 2, 0, 0]).ring(china, r * 1.12, r * 0.05, at, [Math.PI / 2, 0.42, 0]).rod(brass, [at[0], at[1] - r * 1.1, at[2]], [at[0], at[1] + r * 1.1, at[2]], r * 0.03) }
const SCULPTS: Record<string, Sculpt> = {
  /* ---------- Compañía del Dique ---------- */
  capataz(k, s) {
    const b = body(k, { h: 1.8, coat: oil, skirt: 0.45, wide: 1.2 })
    hardhat(k, b, { c: '#f3efe2', rough: 0.4 }); arm(k, b, 1, [0.42, 0.95, 0.42], oil, s); arm(k, b, -1, [0.3, 1.55, -0.42], oil, s)
    k.rod(steel, [0.3, 1.1, -0.42], [0.3, 2.15, -0.42], 0.035).box(iron, [0.52, 0.27, 0.27], [0.32, 2.2, -0.42]).ring(brass, 0.12, 0.03, [0.32, 2.03, -0.42], [Math.PI / 2, 0, 0])
    k.rod(linen, [0.42, 0.95, 0.24], [0.42, 0.95, 0.66], 0.06).box(s, [0.03, 0.62, 0.2], [0.2, 0.95, 0.05])
  },
  aparejadora(k, s) {
    const b = body(k, { h: 1.6, coat: linen, skirt: 0.4 }); hardhat(k, b, oil); arm(k, b, 1, [0.4, 1.15, 0.36], linen, s); arm(k, b, -1, [0.12, 0.85, -0.38], linen)
    k.box(leather, [0.3, 0.34, 0.2], [-0.24, 1.05, 0]).box(s, [0.02, 0.2, 0.07], [-0.4, 1.06, 0]).box(s, [0.02, 0.07, 0.2], [-0.4, 1.06, 0])
    pole(k, [0.4, 0.05, 0.36], [0.4, 1.95, 0.36]); k.box(iron, [0.17, 0.05, 0.17], [0.4, 1.78, 0.36]).ball(lamp, 0.1, [0.4, 1.66, 0.36])
  },
  cuadrilla(k, s, alt) {
    const b = crewman(k, s); hardhat(k, b, oil)
    if (alt) { gun(k, b, steel, 0.8, 0.05, oil, { pad: s, mouth: 0.03 }); blade(k, [1.05, b.sh[1] - 0.11, -0.1], [1.35, b.sh[1] - 0.11, -0.1], 0.08); k.rod(iron, [-0.24, 0.8, 0.1], [-0.24, 1.35, 0.1], 0.09) }
    else gun(k, b, iron, 0.4, 0.06, oil, { drum: brass, pad: s })
  },
  escuderos(k, s, alt) {
    const b = body(k, { h: 1.65, coat: tar, chest: iron, wide: 1.4 }); diver(k, b, iron, 0.17)
    arm(k, b, 1, [0.38, 0.95, 0.2], tar, steel)
    k.hold(1).box(steel, [0.09, 1.35, 0.8], [0.47, 0.82, 0.12]).box(s, [0.03, 0.28, 0.72], [0.53, 1.12, 0.12]).ring(brass, 0.15, 0.03, [0.54, 0.72, 0.12], [0, Math.PI / 2, 0])
    for (const y of [0.25, 1.4]) k.box(iron, [0.12, 0.07, 0.84], [0.48, y, 0.12])
    k.release(); if (alt) { arm(k, b, -1, [0.15, 1.5, -0.42], tar, steel); k.hold(-1).rod(steel, [0.15, 1.2, -0.42], [0.15, 1.95, -0.42], 0.03).box(iron, [0.32, 0.18, 0.18], [0.17, 1.95, -0.42]) }
    else { arm(k, b, -1, [0.3, 1.05, -0.38], tar, steel); k.hold(-1); for (const z of [-0.33, -0.43]) k.rod(iron, [0.2, 1.08, z], [0.85, 1.08, z], 0.045) }
  },
  buzos(k, s, alt) {
    const b = body(k, { h: 1.5, coat: { c: '#b9753c', rough: 0.75 }, legs: { c: '#a4642f', rough: 0.8 }, wide: 1.2 }); diver(k, b, brass, 0.21)
    for (const z of [0.1, -0.1]) k.rod(steel, [-0.25, 0.72, z], [-0.25, 1.28, z], 0.09).ball(steel, 0.09, [-0.25, 1.28, z])
    k.tube(tar, [[-0.25, 1.35, 0.1], [-0.3, 1.6, 0.2], [0, 1.55, 0.24]], 0.03, 0.03).box(s, [0.03, 0.17, 0.24], [0.19, 1.0, 0])
    alt ? gun(k, b, brass, 0.45, 0.05, oil, { mouth: 0.11, drum: rust }) : gun(k, b, iron, 0.42, 0.07, oil, { pad: s })
  },
  morteros(k, s) {
    k.lathe(iron, [[0.5, 0], [0.48, 0.09], [0.2, 0.13]], [0.16, 0, 0]).rod(steel, [0.05, 0.14, 0], [0.55, 1.15, 0], 0.17, 0.2, 12).ring(brass, 0.2, 0.035, [0.55, 1.15, 0], [0, Math.PI / 2, -0.46 + Math.PI / 2]).ball(tar, 0.15, [0.54, 1.12, 0])
    for (const z of [1, -1]) pole(k, [0.4, 0.8, 0], [0.75, 0.03, z * 0.36], 0.035, iron)
    body(k, { h: 1.35, coat: oil, skirt: 0.1, step: 0.02 })
    k.ball(skin, 0.11, [0.05, 1.22, 0]).lathe(oil, [[0.2, 0], [0.14, 0.02], [0.1, 0.12], [0, 0.15]], [0.05, 1.25, 0]).box(s, [0.24, 0.05, 0.42], [-0.02, 1.03, 0])
    for (const [x, z] of [[-0.45, 0.42], [-0.62, 0.22], [-0.42, 0.18]] as const) k.ball(iron, 0.12, [x, 0.12, z])
  },
  grua(k, s, alt) {
    for (const z of [1, -1]) { for (let i = 0; i < 6; i++) k.box(i % 2 ? tar : oil, [0.13, 0.22, 0.03], [-0.55 + i * 0.13, 1.7, z * 0.59], [0, 0, 0.5]); k.box(lens, [0.42, 0.34, 0.02], [0.2, 2.42, z * 0.455]).tube(tar, [[-0.5, 1.95, z * 0.5], [-0.3, 1.5, z * 0.66], [-0.1, 1.55, z * 0.62]], 0.04, 0.04) } for (let i = 0; i < 5; i++) k.box(tar, [0.03, 0.06, 0.7], [-0.91, 1.92 + i * 0.1, 0]); k.rod(iron, [0.55, 2.0, 0.46], [0.55, 2.7, 0.46], 0.02, 0.02, 5)
    for (const z of [1, -1]) { leg(k, [-0.1, 1.55, z * 0.6], [z * 0.35, 0, z * 0.95], 0.16, oil, iron, 0.1); k.rod(steel, [0.05, 1.4, z * 0.62], [z * 0.35 + 0.1, 0.5, z * 0.92], 0.05) }
    k.box(iron, [1.5, 0.32, 1.15], [-0.05, 1.7, 0]).box(oil, [0.85, 0.9, 0.9], [0.15, 2.25, 0]).box(lens, [0.03, 0.42, 0.66], [0.59, 2.35, 0]).box(tar, [0.95, 0.08, 1], [0.15, 2.73, 0]).box(iron, [0.6, 0.62, 1], [-0.6, 2.12, 0]).box(s, [0.62, 0.26, 1.03], [-0.6, 2.2, 0])
    for (const z of [0.2, -0.2]) k.rod(oil, [-0.4, 2.7, z], [1.5, 4.1, z * 0.4], 0.05)
    for (let i = 1; i < 6; i++) { const t = i / 6; k.rod(oil, [-0.4 + 1.9 * t, 2.7 + 1.4 * t, 0.2 - 0.12 * t], [-0.4 + 1.9 * (t - 0.12), 2.7 + 1.4 * (t - 0.12), -0.2 + 0.12 * t], 0.025) }
    k.rod(tar, [1.5, 4.1, 0], [1.5, 2.3, 0], 0.02).ring(steel, 0.16, 0.05, [1.5, 2.15, 0]).rod(tar, [-0.6, 3.25, 0], [1.5, 4.1, 0], 0.015).rod(iron, [-0.6, 2.4, 0], [-0.6, 3.25, 0], 0.05).rod(iron, [-0.75, 2.4, 0.35], [-0.75, 3.1, 0.35], 0.08).ball(lamp, 0.09, [0.55, 2.85, 0.35])
    k.part([0.3, 1.75, 0.68])
    alt ? k.rod(steel, [0.4, 1.75, 0.68], [2.1, 1.85, 0.68], 0.09, 0.07).ring(brass, 0.11, 0.03, [2.05, 1.85, 0.68], [0, Math.PI / 2, 0]) : k.rod(iron, [0.3, 1.75, 0.68], [1.2, 1.95, 0.68], 0.2, 0.23, 12).ball(tar, 0.17, [1.2, 1.95, 0.68])
    k.end().ball(iron, 0.26, [0.3, 1.75, 0.68])
    k.rod(iron, [0.4, 1.7, -0.68], [1.1, 1.35, -0.72], 0.1); for (const d of [0.16, -0.16]) k.rod(steel, [1.1, 1.35, -0.72], [1.55, 1.25 + d, -0.72 + d], 0.07, 0.02)
  },
  tuneladora(k, s) {
    for (const z of [1, -1]) { k.rod(iron, [-1.7, 2.05, z * 0.72], [0.6, 2.05, z * 0.72], 0.025, 0.025, 5); for (let i = 0; i < 6; i++) k.rod(iron, [-1.7 + i * 0.46, 1.85, z * 0.72], [-1.7 + i * 0.46, 2.06, z * 0.72], 0.02, 0.02, 5); for (let i = 0; i < 22; i++) k.box(iron, [0.13, 0.05, 0.56], [-1.62 + i * 0.128, 0.97, z * 0.95]); for (let i = 0; i < 7; i++) k.box(i % 2 ? tar : oil, [0.13, 0.2, 0.03], [0.05 + i * 0.13, 1.95, z * 0.71], [0, 0, 0.5]); k.tube(tar, [[-1.5, 1.7, z * 0.9], [-0.8, 1.45, z * 1.05], [0, 1.6, z * 1.0], [0.7, 1.35, z * 1.02]], 0.06, 0.06) } k.box(iron, [0.5, 0.5, 0.04], [-1.85, 1.3, 0], [0, Math.PI / 2, 0]); for (let i = 0; i < 5; i++) k.box(tar, [0.03, 0.05, 0.42], [-1.88, 1.12 + i * 0.09, 0])
    for (const z of [1, -1]) { k.plate(tar, [[-1.6, 0.1], [1.0, 0.1], [1.35, 0.5], [1.1, 0.95], [-1.6, 0.95], [-1.9, 0.5]], 0.5, [0, 0, z * 0.95]); for (let i = 0; i < 6; i++) k.rod(steel, [-1.5 + i * 0.5, 0.45, z * 1.0], [-1.5 + i * 0.5, 0.45, z * 1.24], 0.21, 0.21, 10) }
    k.rod(oil, [-1.8, 1.3, 0], [0.95, 1.3, 0], 0.92, 0.98, 16).rod(iron, [0.9, 1.3, 0], [1.15, 1.3, 0], 1.06, 1.06, 18)
    for (const x of [-1.4, -0.5, 0.4]) k.ring(iron, 0.97, 0.06, [x, 1.3, 0], [0, Math.PI / 2, 0])
    k.lathe(steel, [[1.0, 0], [0.8, 0.35], [0.42, 0.75], [0, 1.0]], [1.15, 1.3, 0], [0, 0, -Math.PI / 2])
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; for (const [r, x] of [[0.88, 1.35], [0.52, 1.75]] as const) k.cone(brass, 0.09, 0.26, [x, 1.3 + Math.sin(a + x) * r, Math.cos(a + x) * r], [0, 0, -Math.PI / 2], 5) }
    k.box(s, [0.9, 0.09, 0.9], [-0.95, 2.2, 0]).box(iron, [0.7, 0.45, 0.8], [-0.2, 2.35, 0]).box(lens, [0.03, 0.16, 0.6], [0.16, 2.42, 0]).rod(steel, [0, 2.45, 0.55], [1.7, 2.55, 0.55], 0.09, 0.07).rod(iron, [-1.6, 2.0, 0.4], [-1.6, 2.9, 0.4], 0.12).rod(iron, [-1.6, 2.0, -0.4], [-1.6, 2.75, -0.4], 0.12).ball(lamp, 0.11, [0.18, 2.62, -0.25]).ball(lamp, 0.11, [0.18, 2.62, 0.25])
  },
  /* ---------- Hijas de la Sal ---------- */
  matriarca(k, s) {
    const b = body(k, { h: 1.75, coat: linen, legs: rust, skirt: 0.5 }); hood(k, b, rust); arm(k, b, 1, [0.38, 1.1, 0.45], linen, s); arm(k, b, -1, [0.2, 1.75, -0.45], linen, s)
    blade(k, [0.38, 1.1, 0.45], [1.05, 0.75, 0.55]); blade(k, [0.2, 1.75, -0.45], [0.75, 2.3, -0.5])
    for (const z of [0.35, -0.35]) { pole(k, [-0.15, 1.1, z * 0.4], [-0.4, 2.45, z * 1.5], 0.025); k.plate(z > 0 ? s : linen, [[0, 0], [-0.15, 0.95], [0.4, 0.2]], 0.02, [-0.32, 1.45, z * 1.2], [0, 0.4 * Math.sign(z), 0]) }
  },
  vigia(k, s) {
    const b = body(k, { h: 1.6, coat: { c: '#cdbf9c', rough: 0.95 }, legs: linen, skirt: 0.55 }); hood(k, b, { c: '#b8a985', rough: 0.95 }); gun(k, b, steel, 1.15, 0.03, linen, { stock: wood }); k.rod(brass, [0.2, b.sh[1], -0.1], [0.5, b.sh[1], -0.1], 0.035).box(s, [0.03, 0.4, 0.24], [-0.22, 1.0, 0])
  },
  segadoras(k, s, alt) {
    const b = body(k, { h: 1.4, coat: linen, legs: linen, skirt: 0.2, step: 0.2, lean: 0.09 }); hood(k, b, rust); k.plate(s, [[0, 0], [-0.4, 0.1], [-0.32, -0.12]], 0.03, [-0.05, b.sh[1], 0.05])
    if (alt) { arm(k, b, -1, [0.2, 1.3, -0.34], linen); arm(k, b, 1, [0.35, 0.85, 0.25], linen); k.hold(-1); pole(k, [-0.6, 1.2, -0.34], [0.85, 1.42, -0.34], 0.028); blade(k, [0.85, 1.42, -0.34], [1.2, 1.47, -0.34], 0.06); k.release().ball(rust, 0.13, [-0.26, 0.95, 0]) }
    else { arm(k, b, -1, [0.32, 1.12, -0.32], linen); arm(k, b, 1, [0.25, 0.7, 0.34], linen); k.hold(-1); sickle(k, [0.48, 1.3, -0.32], 0.25, [0, 0, -0.5]); k.hold(1).rod(rope, [0.25, 0.7, 0.34], [0.28, 0.42, 0.38], 0.015).ball(lens, 0.07, [0.28, 0.38, 0.38]) }
  },
  danzantes(k, s) {
    const b = body(k, { h: 1.55, coat: rust, legs: linen, skirt: 0.7, step: 0.24, lean: 0.12 }); hood(k, b, linen); k.twoHands(b.sh); arm(k, b, 1, [0.4, 1.2, 0.3], rust, s); arm(k, b, -1, [0.05, 1.35, -0.42], rust, s)
    pole(k, [0.75, 1.0, 0.75], [-0.35, 1.55, -1.0], 0.03); sickle(k, [-0.1, 1.5, -0.95], 0.45, [Math.PI / 2, 0, 1.2])
  },
  tiradoras(k, s) {
    const c: Paint = { c: '#d9cfb4', rough: 0.95 }; const b = body(k, { h: 1.3, coat: c, legs: c, skirt: 0.6, step: 0.2, lean: 0.1 }); hood(k, b, c); gun(k, b, steel, 1.05, 0.028, c); pole(k, [0.95, b.sh[1] - 0.12, -0.1], [1.05, 0, 0.12], 0.018, iron); pole(k, [0.95, b.sh[1] - 0.12, -0.1], [1.05, 0, -0.32], 0.018, iron); k.box(s, [0.03, 0.26, 0.2], [-0.2, 0.85, 0])
  },
  patinadoras(k, s, alt) {
    k.plate(wood, [[0.95, 0], [0.5, 0.2], [-0.7, 0.2], [-0.85, 0], [-0.7, -0.2], [0.5, -0.2]], 0.07, [0, 0.28, 0], [-Math.PI / 2, 0, 0]); for (const x of [0.6, -0.55]) k.plate(steel, [[-0.24, 0.2], [0.24, 0.2], [0.18, 0], [-0.2, 0]], 0.03, [x, 0.02, 0])
    sail(k, linen, 2.1, 0.95, [0.25, 0.35, 0], s)
    const b = body(k, { h: 1.35, coat: rust, legs: linen, step: 0.22, lean: 0.1 }); hood(k, b, rust); arm(k, b, 1, [0.25, 1.1, 0.12], rust)
    if (alt) { arm(k, b, -1, [0.1, 1.3, -0.35], rust); k.hold(-1); pole(k, [-0.6, 1.2, -0.35], [0.9, 1.42, -0.35], 0.03); blade(k, [0.9, 1.42, -0.35], [1.25, 1.48, -0.35], 0.06) } else { arm(k, b, -1, [0.3, 1.0, -0.32], rust); k.hold(-1).rod(steel, [0.15, 1.02, -0.32], [0.95, 1.05, -0.32], 0.035) }
  },
  cometas(k, s) {
    const y = 1.5
    k.plate(linen, [[0.75, 0], [-0.1, 1.05], [-0.4, 0.95], [-0.2, 0], [-0.4, -0.95], [-0.1, -1.05]], 0.03, [0, y + 1.0, 0], [-Math.PI / 2, 0, 0.14]).plate(s, [[0.4, 0], [-0.05, 0.5], [-0.2, 0], [-0.05, -0.5]], 0.05, [0, y + 1.02, 0], [-Math.PI / 2, 0, 0.14])
    k.rod(wood, [0.75, y + 1.1, 0], [-0.55, y + 0.9, 0], 0.03); for (const z of [0.5, -0.5]) k.rod(rope, [0, y + 1, z], [0, y + 0.35, 0], 0.012)
    k.rod(rust, [-0.75, y - 0.08, 0], [0.2, y + 0.18, 0], 0.13, 0.18).ball(skin, 0.11, [0.38, y + 0.24, 0]).cone(rust, 0.15, 0.32, [0.28, y + 0.3, 0], [0, 0, 1.2]); for (const z of [0.09, -0.09]) k.rod(linen, [-0.7, y - 0.08, z], [-1.25, y - 0.22, z * 1.8], 0.08, 0.05)
    k.rod(brass, [0.2, y - 0.02, -0.18], [0.85, y - 0.12, -0.18], 0.05, 0.1).rod({ c: '#cfe3e6', rough: 0.3 }, [0, 0.05, 0], [-0.1, y - 0.1, 0], 0.025)
  },
  yate(k, s) {
    const d = ship(k, 3.6, 1.05, 0.75, 0.55, linen, rust)
    for (const z of [1, -1]) { k.rod(wood, [0.2, 1.05, 0], [0.1, 0.55, z * 1.45], 0.07); k.plate(steel, [[-0.7, 0.32], [0.75, 0.32], [0.95, 0.45], [0.7, 0.02], [-0.65, 0.02]], 0.07, [0.1, 0, z * 1.45]) }
    k.plate(steel, [[-0.3, 0.6], [0.3, 0.6], [0.25, 0.02], [-0.25, 0.02]], 0.06, [-1.35, 0, 0]); sail(k, linen, 3.6, 1.65, [0.25, d, 0], s); k.plate(s, [[0, 0], [1.35, 0.05], [0.05, 2.5]], 0.03, [0.33, d + 0.15, 0], [0, -0.12, 0])
    k.cone(steel, 0.2, 0.8, [2.05, 1.05, 0], [0, 0, -Math.PI / 2], 6); k.rod(wood, [0.75, d, 0], [0.75, d + 0.4, 0], 0.08).part([0.75, d + 0.42, 0]).rod(steel, [0.5, d + 0.42, 0], [1.6, d + 0.5, 0], 0.05).tube(wood, [[1.05, d + 0.45, 0.62], [1.25, d + 0.46, 0.3], [1.3, d + 0.46, 0], [1.25, d + 0.46, -0.3], [1.05, d + 0.45, -0.62]], 0.04, 0.04).end()
    k.rod(rust, [-1.1, d, 0.1], [-1.1, d + 0.65, 0.1], 0.18, 0.14).cone(linen, 0.17, 0.4, [-1.1, d + 0.85, 0.1])
  },
  /* ---------- Coro Abisal ---------- */
  cantor(k, s) {
    k.flutter(0.35, 0.9, -1.6); barnacles(k, [0, 0.75, 0], [0.36, 0.6, 0.36], 16, 0.05); k.still()
    k.lathe(dark, [[0.55, 0], [0.42, 0.25], [0.24, 0.8], [0.3, 1.25], [0.16, 1.6]], [0, 0, 0]); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.tentacle(dark, [[0, 0.3, 0], [Math.cos(a) * 0.4, 0.12, Math.sin(a) * 0.4], [Math.cos(a) * 0.72, 0.05, Math.sin(a) * 0.72]], 0.13, 0.03) }
    k.ball(flesh, [0.24, 0.2, 0.22], [0.08, 1.72, 0]); for (const z of [0.1, -0.1]) k.ball(bio, 0.05, [0.27, 1.76, z])
    for (const [z, h] of [[0.32, 2.5], [-0.32, 2.35], [0.12, 2.8], [-0.12, 2.65]] as const) { k.tube(pearl, [[-0.05, 1.35, z * 0.6], [-0.35, 1.9, z], [-0.1, h, z * 1.7]], 0.09, 0.06); k.lathe(polyp, [[0.05, 0], [0.09, 0.12], [0.22, 0.26]], [-0.1, h, z * 1.7], [0, 0, -0.7]) }
    for (const z of [1, -1]) k.tentacle(flesh, [[0.05, 1.3, z * 0.25], [0.4, 1.1, z * 0.5], [0.7, 1.35, z * 0.45]], 0.1, 0.05).cone(pearl, 0.08, 0.35, [0.8, 1.45, z * 0.45], [0, 0, -0.9], 6)
    k.ring(s, 0.3, 0.06, [0, 1.02, 0], [Math.PI / 2, 0, 0])
  },
  madre(k, s) {
    barnacles(k, [0, 0.62, 0], [0.82, 0.62, 0.82], 34, 0.075); k.flutter(0.5, 1.3, -0.8)
    k.lathe(flesh, [[0.85, 0], [0.8, 0.3], [0.6, 0.75], [0.62, 1.15], [0.35, 1.5]], [0, 0, 0]); for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 0.35 + (i / 14) * 1.05, r = 0.78 - y * 0.25; k.ball(i % 3 ? polyp : bio, 0.13 + (i % 4) * 0.025, [Math.cos(a) * r, y, Math.sin(a) * r]) }
    for (let i = 0; i < 9; i++) { const a = i * 0.7; k.tube(polyp, [[0, 1.4, 0], [Math.cos(a) * 0.35, 1.85, Math.sin(a) * 0.35], [Math.cos(a) * 0.62, 1.75 + (i % 3) * 0.18, Math.sin(a) * 0.62]], 0.08, 0.03) }
    k.ball(bio, 0.2, [0, 1.68, 0]).ring(s, 0.66, 0.06, [0, 0.98, 0], [Math.PI / 2, 0, 0])
  },
  marea_garras(k, s, alt) {
    k.ball(flesh, [0.36, 0.2, 0.28], [0, 0.42, 0]).ball(dark, [0.3, 0.17, 0.3], [-0.08, 0.52, 0]).box(s, [0.26, 0.03, 0.12], [-0.08, 0.69, 0])
    for (const z of [1, -1]) { for (const x of [-0.22, 0, 0.2]) k.bone(BONE.pata, [x, 0.42, z * 0.2], [x * 1.5, 0.55, z * 0.42]).rod(dark, [x, 0.42, z * 0.2], [x * 1.5, 0.55, z * 0.42], 0.045).rod(dark, [x * 1.5, 0.55, z * 0.42], [x * 1.9, 0, z * 0.5], 0.045, 0.012); k.bone(z > 0 ? BONE.brazoI : BONE.brazoD, [0.25, 0.45, z * 0.18], [0.5, 0.62, z * 0.3]).rod(flesh, [0.25, 0.45, z * 0.18], [0.5, 0.62, z * 0.3], 0.06, 0.09).cone(pearl, 0.09, 0.32, [0.68, 0.7, z * 0.27], [0, 0, -1.2], 5).cone(pearl, 0.05, 0.24, [0.66, 0.57, z * 0.27], [0, 0, -1.7], 5).still().rod(dark, [0.25, 0.5, z * 0.08], [0.36, 0.7, z * 0.1], 0.02).ball(bio, 0.045, [0.36, 0.72, z * 0.1]) }
    if (alt) k.ball(polyp, 0.22, [-0.15, 0.78, 0]).tube(polyp, [[-0.1, 0.9, 0], [0.1, 1.1, 0], [0.35, 1.02, 0]], 0.08, 0.06)
    else for (const x of [-0.28, -0.1, 0.08]) k.cone(pearl, 0.04, 0.32, [x, 0.8, 0], [0, 0, 0.5], 5)
  },
  nacarados(k, s) {
    barnacles(k, [-0.12, 0.62, 0], [0.62, 0.74, 0.62], 20, 0.06, 2)
    k.lathe(pearl, [[0.66, 0], [0.7, 0.14], [0.56, 0.5], [0.3, 0.8], [0, 0.9]], [-0.08, 0.5, 0]); for (let i = 0; i < 3; i++) k.ring(i === 1 ? s : { c: '#c79fa4', metal: 0.3, rough: 0.3 }, 0.66 - i * 0.14, 0.04, [-0.08, 0.72 + i * 0.23, 0], [Math.PI / 2, 0, 0])
    k.ball(flesh, [0.24, 0.2, 0.26], [0.5, 0.6, 0]); for (const z of [1, -1]) { k.ball(bio, 0.05, [0.7, 0.7, z * 0.1]); for (const x of [-0.35, 0.15]) k.bone(BONE.pata, [x, 0.55, z * 0.35], [x * 1.2, 0.3, z * 0.5]).rod(dark, [x, 0.55, z * 0.35], [x * 1.4, 0.02, z * 0.6], 0.12, 0.08); k.bone(z > 0 ? BONE.brazoI : BONE.brazoD, [0.4, 0.6, z * 0.35], [0.75, 0.85, z * 0.6]).tentacle(flesh, [[0.4, 0.6, z * 0.35], [0.75, 0.85, z * 0.6], [0.95, 0.8, z * 0.42]], 0.1, 0.1); k.ball(pearl, [0.24, 0.15, 0.13], [1.05, 0.83, z * 0.36]).cone(pearl, 0.09, 0.36, [1.32, 0.9, z * 0.33], [0, 0, -1.4], 6).cone(pearl, 0.06, 0.28, [1.28, 0.74, z * 0.33], [0, 0, -1.8], 6) }
  },
  agujas(k, s) {
    barnacles(k, [0, 0.35, 0], [0.38, 0.4, 0.38], 14, 0.05, 3); k.flutter(0.18, 0.4, -1.1)
    k.lathe(dark, [[0.42, 0], [0.3, 0.3], [0.24, 0.75], [0.12, 1.0]], [0, 0, 0]); for (let i = 0; i < 10; i++) { const a = i * 2.4, h = 0.6 + (i % 4) * 0.22; k.tube(polyp, [[0, 0.35 + i * 0.05, 0], [Math.cos(a) * 0.3, h, Math.sin(a) * 0.3], [Math.cos(a) * 0.42, h + 0.4, Math.sin(a) * 0.42]], 0.07, 0.025) }
    k.rod(pearl, [0, 0.95, 0], [1.25, 1.2, 0], 0.09, 0.015, 6).ball(flesh, [0.2, 0.17, 0.17], [0.05, 1.0, 0]).ball(bio, 0.06, [0.2, 1.13, 0]).ring(s, 0.29, 0.05, [0, 0.5, 0], [Math.PI / 2, 0, 0])
  },
  rayas(k, s) {
    const y = 1.45
    k.bone(BONE.ala, [0, y, 0]).plate(flesh, [[0.85, 0.12], [0.35, 0.45], [-0.2, 1.25], [-0.3, 0.45], [-0.55, 0.1], [-0.55, -0.1], [-0.3, -0.45], [-0.2, -1.25], [0.35, -0.45], [0.85, -0.12]], 0.08, [0, y, 0], [-Math.PI / 2, 0, 0.1]).ball(dark, [0.55, 0.2, 0.3], [0.1, y + 0.03, 0]).tentacle(dark, [[-0.45, y, 0], [-1.0, y + 0.12, 0.05], [-1.6, y + 0.4, 0]], 0.07, 0.01)
    k.plate(s, [[0.3, 0.1], [-0.1, 0.62], [-0.18, 0.1], [-0.18, -0.1], [-0.1, -0.62], [0.3, -0.1]], 0.1, [0, y + 0.02, 0], [-Math.PI / 2, 0, 0.1]); for (const z of [0.22, -0.22]) k.ball(bio, 0.06, [0.52, y + 0.12, z]).tube(pearl, [[0.7, y, z * 0.6], [1.05, y - 0.1, z], [1.1, y - 0.3, z]], 0.06, 0.02)
    k.still().rod({ c: '#bfeee4', rough: 0.3 }, [0, 0.05, 0], [0, y, 0], 0.03)
  },
  kelpo(k, s) {
    barnacles(k, [-0.4, 1.35, 0], [0.98, 0.9, 0.98], 44, 0.1)
    for (const z of [1, -1]) for (const x of [-0.8, 0, 0.75]) leg(k, [x * 0.7, 0.75, z * 0.55], [x * 1.45, 0, z * 1.35], 0.12, flesh, dark, 0.35)
    k.ball(dark, [1.05, 0.42, 0.75], [0, 0.78, 0]).lathe({ c: '#5a4b46', rough: 0.95 }, [[1.05, 0], [0.95, 0.5], [0.68, 1.2], [0.5, 1.9], [0.56, 2.05], [0.34, 1.95]], [-0.35, 0.95, 0], [0, 0, 0.12]).ball({ c: '#ff8a3c', rough: 0.6, glow: 2.4 }, [0.36, 0.12, 0.36], [-0.58, 2.9, 0])
    for (let i = 0; i < 9; i++) { const a = i * 2.4; k.ball(i % 2 ? polyp : pearl, 0.15, [-0.4 + Math.cos(a) * 0.8, 1.2 + (i % 5) * 0.27, Math.sin(a) * (0.86 - (i % 5) * 0.08)]) }
    k.ring(s, 0.92, 0.07, [-0.42, 1.55, 0], [Math.PI / 2, 0.12, 0]); for (const z of [1, -1]) { k.rod(flesh, [0.85, 0.85, z * 0.2], [1.1, 1.35, z * 0.26], 0.05).ball(bio, 0.1, [1.1, 1.4, z * 0.26]); k.tentacle(flesh, [[0.8, 0.75, z * 0.5], [1.35, 1.0, z * 0.85], [1.65, 0.9, z * 0.5]], 0.17, 0.15); k.ball(pearl, [0.38, 0.22, 0.18], [1.8, 0.92, z * 0.42]).cone(pearl, 0.13, 0.5, [2.2, 1.02, z * 0.38], [0, 0, -1.4], 6) }
  },
  antigua(k, s) {
    barnacles(k, [-0.3, 1.85, 0], [1.58, 1.14, 1.14], 60, 0.1); for (let i = 0; i < 14; i++) k.cone(pearl, 0.075, 0.42 - Math.abs(i - 6) * 0.03, [0.7 - i * 0.17, 2.92 - ((i - 5) / 9) ** 2 * 0.6, 0.12 * (i % 2 ? 1 : -1)], [0, 0, 0.5], 6)
    k.ball(dark, [1.6, 1.15, 1.15], [-0.25, 1.75, 0]).ball(flesh, [1.0, 0.95, 1.0], [0.75, 1.75, 0]).ball({ c: '#0a2329', rough: 0.9 }, [0.42, 0.48, 0.72], [1.45, 1.5, 0])
    for (let i = 0; i < 11; i++) { const z = (i - 5) * 0.135, d = Math.sqrt(Math.max(0, 1 - (z / 0.85) ** 2)); k.cone(pearl, 0.055, 0.42, [1.5 + d * 0.3, 1.88 + d * 0.06, z], [Math.PI, 0, 0.15], 5).cone(pearl, 0.055, 0.45, [1.5 + d * 0.3, 1.12, z], [0, 0, -0.1], 5) }
    k.tentacle(flesh, [[0.6, 2.6, 0], [1.1, 3.5, 0], [2.0, 3.4, 0], [2.3, 2.85, 0]], 0.1, 0.03).ball(bio, 0.2, [2.32, 2.75, 0]); for (const z of [0.5, -0.5]) k.ball(bio, 0.13, [1.4, 2.25, z])
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, r = 1.9 + (i % 3) * 0.12; k.tentacle(i % 2 ? dark : flesh, [[Math.cos(a) * 0.7 - 0.1, 1.0, Math.sin(a) * 0.7], [Math.cos(a) * 1.4, 0.75 + (i % 3) * 0.4, Math.sin(a) * 1.35], [Math.cos(a) * r, 0.1, Math.sin(a) * r * 0.95], [Math.cos(a + 0.35) * r, 0.12 + (i % 2) * 0.5, Math.sin(a + 0.35) * r]], 0.27, 0.05) }
    for (let i = 0; i < 6; i++) k.plate(i % 2 ? s : polyp, [[-0.25, 0], [0.2, 0], [-0.35, 0.75 - Math.abs(i - 2) * 0.1]], 0.06, [0.55 - i * 0.4, 2.65 - Math.abs(i - 1.5) * 0.1, 0]); for (let i = 0; i < 10; i++) k.ball(bio, 0.06, [-1.2 + i * 0.22, 1.9 + (i % 3) * 0.16, (i % 2 ? 1 : -1) * 1.08])
  },
  /* ---------- Flota Varada ---------- */
  almirante(k, s) {
    const b = body(k, { h: 1.75, coat: navy, legs: linen, skirt: 0.5 }), [x, y] = b.head; face(k, b); k.plate(navy, [[-0.32, 0], [0.32, 0], [0.14, 0.24], [-0.14, 0.24]], 0.12, [x, y + 0.08, 0], [0, Math.PI / 2, 0]).box(brass, [0.02, 0.05, 0.55], [x + 0.07, y + 0.1, 0]).cone(s, 0.07, 0.32, [x, y + 0.4, 0.1])
    arm(k, b, 1, [0.4, 1.0, 0.42], navy, brass); arm(k, b, -1, [0.42, 1.45, -0.32], navy, brass); k.rod(brass, [0.35, 1.45, -0.32], [0.95, 1.6, -0.36], 0.045, 0.065); blade(k, [0.4, 1.0, 0.42], [1.0, 0.55, 0.52], 0.05); k.plate(s, [[0, 0], [-0.55, -1.05], [-0.05, -1.1]], 0.04, [-0.12, b.sh[1], 0], [0, 0.3, 0]).box(brass, [0.03, 0.5, 0.05], [0.18, 1.1, 0.07])
  },
  contramaestre(k, s) {
    const b = body(k, { h: 1.7, coat: linen, chest: navy, wide: 1.45 }); cap(k, b, s); k.ball(leather, [0.09, 0.12, 0.11], [b.head[0] + 0.07, b.head[1] - 0.1, 0]); arm(k, b, 1, [0.4, 0.95, 0.42], linen, iron); arm(k, b, -1, [0.15, 1.6, -0.5], linen, iron)
    pole(k, [0.15, 1.2, -0.5], [0.15, 2.3, -0.5], 0.035); k.plate(steel, [[0, -0.12], [0.36, -0.26], [0.42, 0.26], [0, 0.12]], 0.05, [0.17, 2.15, -0.5]); k.rod(iron, [0.3, 0.95, 0.42], [0.85, 0.95, 0.42], 0.05, 0.12).ring(brass, 0.32, 0.03, [0, 1.05, 0], [1.2, 0, 0])
  },
  marineria(k, s, alt) {
    const b = body(k, { h: 1.45, coat: navy, legs: linen, skirt: 0.05 }); cap(k, b, s); k.box(linen, [0.03, 0.17, 0.28], [b.sh[0] - 0.17, b.sh[1] - 0.08, 0]).box(leather, [0.14, 0.24, 0.26], [-0.2, 0.85, 0])
    if (alt) { k.twoHands(b.sh); arm(k, b, -1, [0.2, 1.2, -0.28], navy); arm(k, b, 1, [0.42, 1.1, 0.02], navy); k.rod(red, [-0.55, 1.42, -0.24], [0.85, 1.42, -0.24], 0.12, 0.12, 10).cone(brass, 0.12, 0.3, [1.0, 1.42, -0.24], [0, 0, -Math.PI / 2]) } else { gun(k, b, steel, 0.75, 0.032, navy); blade(k, [1.05, b.sh[1] - 0.11, -0.1], [1.38, b.sh[1] - 0.11, -0.1], 0.03) }
  },
  abordaje(k, s) {
    const b = body(k, { h: 1.55, coat: navy, chest: steel, wide: 1.25, step: 0.22, lean: 0.08 }), [x, y] = b.head; k.ball(steel, [0.17, 0.2, 0.17], [x, y, 0]).box(tar, [0.03, 0.04, 0.22], [x + 0.16, y + 0.03, 0]).plate(s, [[-0.2, 0.05], [0.16, 0.1], [0.05, 0.32], [-0.2, 0.26]], 0.04, [x, y + 0.08, 0])
    arm(k, b, 1, [0.42, 1.0, 0.36], navy, steel); arm(k, b, -1, [0.18, 1.5, -0.42], navy, steel); k.hold(1).rod(iron, [0.25, 1.0, 0.36], [0.8, 1.02, 0.36], 0.05, 0.12); k.release().hold(-1); pole(k, [0.18, 1.2, -0.42], [0.18, 2.0, -0.42]); k.plate(steel, [[0, -0.1], [0.28, -0.2], [0.33, 0.2], [0, 0.1]], 0.04, [0.2, 1.9, -0.42])
  },
  chalupa(k, s) {
    for (const z of [1, -1]) for (const x of [0.4, -0.45]) leg(k, [x, 0.85, z * 0.3], [x * 1.7, 0, z * 0.72], 0.07, hull, iron, 0.3)
    const d = ship(k, 1.75, 0.75, 0.5, 0.7, linen, red); k.box(s, [0.5, 0.06, 0.62], [-0.45, d + 0.06, 0]).rod(navy, [-0.4, d, 0], [-0.4, d + 0.45, 0], 0.15, 0.12).ball(skin, 0.1, [-0.38, d + 0.55, 0]).lathe(linen, [[0.12, 0], [0.15, 0.04], [0, 0.09]], [-0.38, d + 0.6, 0]); k.rod(iron, [0.2, d, 0], [0.2, d + 0.3, 0], 0.06)
    k.part([0.2, d + 0.3, 0]); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.rod(steel, [0.05, d + 0.35 + Math.cos(a) * 0.07, Math.sin(a) * 0.07], [0.95, d + 0.38 + Math.cos(a) * 0.07, Math.sin(a) * 0.07], 0.025) } k.ring(brass, 0.1, 0.025, [0.8, d + 0.375, 0], [0, Math.PI / 2, 0]).box(iron, [0.3, 0.2, 0.28], [0.1, d + 0.36, 0]).end()
  },
  corbeta(k, s, alt) {
    for (const z of [1, -1]) for (const x of [-0.95, 0, 0.95]) leg(k, [x * 0.9, 1.5, z * 0.4], [x * 1.25, 0, z * 1.15], 0.13, hull, iron, 0.35)
    const d = ship(k, 3.5, 1.2, 0.95, 1.2, hull, red); k.box(linen, [0.75, 0.6, 0.7], [-0.45, d + 0.3, 0]).box(lens, [0.03, 0.16, 0.56], [-0.06, d + 0.42, 0]).box(navy, [0.85, 0.07, 0.8], [-0.45, d + 0.62, 0]).rod(navy, [-1.05, d, 0], [-1.05, d + 1.05, 0], 0.17, 0.15).rod(s, [-1.05, d + 0.62, 0], [-1.05, d + 0.85, 0], 0.18, 0.175).rod(steel, [-0.5, d + 0.6, 0], [-0.5, d + 1.7, 0], 0.03).plate(s, [[0, 0], [-0.6, -0.1], [-0.6, -0.38], [0, -0.42]], 0.02, [-0.5, d + 1.68, 0]).lathe(brass, [[0.12, 0], [0.09, 0.08], [0.04, 0.16]], [1.35, d + 0.2, 0]).rod(wood, [1.35, d, 0], [1.35, d + 0.2, 0], 0.03)
    if (alt) { turret(k, [0.55, d, 0], 0.28, hull, 3, 0.5); k.tube(iron, [[1.6, 1.7, 0.35], [1.9, 1.3, 0.5], [2.0, 0.9, 0.5]], 0.05, 0.05).ring(iron, 0.3, 0.07, [2.0, 0.62, 0.5]).rod(iron, [2.0, 1.0, 0.5], [2.0, 0.3, 0.5], 0.06) } else turret(k, [0.6, d, 0], 0.34, hull, 2, 0.8)
  },
  bombardera(k, s) {
    for (const z of [1, -1]) for (const x of [-0.85, 0.85]) leg(k, [x * 0.8, 1.05, z * 0.55], [x * 1.3, 0, z * 1.2], 0.17, hull, iron, 0.3)
    const d = ship(k, 3.1, 1.6, 0.8, 0.8, hull, red); k.lathe(iron, [[0.8, 0], [0.78, 0.1]], [0.1, d, 0]).part([0.1, d, 0]).lathe(iron, [[0.72, 0.1], [0.7, 0.2], [0.5, 0.24]], [0.1, d, 0]).rod(iron, [-0.15, d + 0.15, 0], [0.75, d + 1.5, 0], 0.42, 0.48, 16).ring(brass, 0.48, 0.07, [0.75, d + 1.5, 0], [0, Math.PI / 2, 0.98]).ball(tar, [0.38, 0.38, 0.38], [0.68, d + 1.4, 0]); for (const z of [1, -1]) k.box(hull, [0.75, 0.65, 0.14], [0.15, d + 0.4, z * 0.52]).box(s, [0.77, 0.17, 0.16], [0.15, d + 0.52, z * 0.52])
    k.end().box(linen, [0.5, 0.45, 0.8], [-1.0, d + 0.22, 0]).box(lens, [0.03, 0.12, 0.6], [-0.74, d + 0.3, 0]); for (const z of [0.4, 0, -0.4]) k.ball(iron, 0.17, [1.05, d + 0.15, z])
  },
  acorazado(k, s) {
    for (const z of [1, -1]) for (const x of [-1.5, -0.5, 0.5, 1.45]) leg(k, [x * 0.9, 1.6, z * 0.6], [x * 1.12, 0, z * 1.5], 0.18, hull, iron, 0.4)
    const d = ship(k, 4.7, 1.7, 1.25, 1.2, hull, red); turret(k, [1.2, d, 0], 0.44, hull, 2, 0.85); turret(k, [0.3, d + 0.35, 0], 0.4, hull, 2, 0.75); k.lathe(hull, [[0.45, 0], [0.42, 0.36]], [0.3, d, 0])
    k.box(hull, [0.95, 0.65, 1.05], [-0.65, d + 0.32, 0]).box(linen, [0.65, 0.5, 0.8], [-0.6, d + 0.88, 0]).box(lens, [0.03, 0.15, 0.7], [-0.26, d + 0.98, 0]).box(navy, [0.8, 0.07, 0.95], [-0.6, d + 1.15, 0]).rod(steel, [-0.65, d + 1.1, 0], [-0.65, d + 2.5, 0], 0.05, 0.03).rod(steel, [-0.65, d + 2.0, -0.4], [-0.65, d + 2.0, 0.4], 0.025).plate(s, [[0, 0], [-0.95, -0.12], [-0.95, -0.55], [0, -0.6]], 0.03, [-0.65, d + 2.48, 0]).ball(lamp, 0.1, [-0.25, d + 1.28, 0])
    for (const x of [-1.3, -1.75]) k.rod(navy, [x, d, 0], [x, d + 1.25, 0], 0.22, 0.2).rod(s, [x, d + 0.75, 0], [x, d + 1.0, 0], 0.23, 0.225); for (const z of [1, -1]) { for (let i = 0; i < 6; i++) k.ball(lens, [0.06, 0.06, 0.02], [-1.3 + i * 0.45, 2.0, z * 0.84]); k.ring(iron, 0.17, 0.04, [1.75, 1.85, z * 0.42], [0, 0.5 * z, 0]) }
  },
  /* ---------- Orden del Faro ---------- */
  farera(k, s) {
    const b = keeper(k, 2.0, 1.25, s); arm(k, b, 1, [0.42, 1.1, 0.42], bone, copper); arm(k, b, -1, [0.3, 1.45, -0.46], bone, copper); halberd(k, [0.3, 0.1, -0.46], 2.75, 1.3)
    k.rod(copper, [0.42, 1.1, 0.42], [0.42, 0.85, 0.42], 0.025).lathe(glassy, [[0.1, 0], [0.13, 0.14], [0.08, 0.27]], [0.42, 0.56, 0.42]).cone(copper, 0.13, 0.12, [0.42, 0.88, 0.42]); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; k.rod(brass, [b.head[0] - 0.1, b.head[1] + 0.16 + Math.sin(a) * 0.38, Math.cos(a) * 0.38], [b.head[0] - 0.1, b.head[1] + 0.16 + Math.sin(a) * 0.56, Math.cos(a) * 0.56], 0.02, 0.008, 4) } k.ring(brass, 0.38, 0.02, [b.head[0] - 0.1, b.head[1] + 0.16, 0], [0, Math.PI / 2, 0])
  },
  vidriero(k, s) {
    const b = keeper(k, 1.8, 1.05, s); arm(k, b, 1, [0.44, 1.05, 0.3], bone, copper); arm(k, b, -1, [0.36, 1.2, -0.36], bone, copper); k.rod(wood, [0.36, 1.2, -0.36], [1.0, 1.05, -0.3], 0.025).ball(glassy, [0.16, 0.13, 0.13], [1.08, 1.04, -0.3])
    k.box(wood, [0.3, 0.6, 0.62], [-0.4, 1.12, 0]); for (let i = 0; i < 6; i++) k.plate(i % 2 ? glassy : crystal, [[-0.06, 0], [0.06, 0], [0.03, 0.4], [-0.03, 0.34]], 0.03, [-0.4, 1.4, -0.24 + i * 0.095], [0, 0.4, 0])
  },
  vigilantes(k, s, alt) {
    const b = keeper(k, 1.7, 1.1, s)
    if (alt) { gun(k, b, copper, 0.55, 0.06, bone, { pad: copper, stock: iron }); const y = b.sh[1] - 0.11; k.ring(brass, 0.24, 0.035, [1.0, y, -0.1], [0, Math.PI / 2, 0]).ball(crystal, [0.05, 0.22, 0.22], [1.0, y, -0.1]).ring(brass, 0.15, 0.025, [0.75, y, -0.1], [0, Math.PI / 2, 0]) }
    else { arm(k, b, 1, [0.36, 1.05, 0.34], bone, copper); arm(k, b, -1, [0.42, 1.18, -0.3], bone, copper); k.hold(1); pole(k, [0.36, 0.03, 0.34], [0.36, 2.1, 0.34], 0.032, copper); k.ring(copper, 0.11, 0.025, [0.36, 2.2, 0.34]); k.release().hold(-1).box(copper, [0.26, 0.24, 0.2], [0.56, 1.2, -0.3]).ring(brass, 0.11, 0.03, [0.7, 1.2, -0.3], [0, Math.PI / 2, 0]).ball(glassy, [0.03, 0.09, 0.09], [0.7, 1.2, -0.3]) }
  },
  alabarderos(k, s) {
    const b = keeper(k, 1.85, 1.35, s); k.twoHands(b.sh); arm(k, b, 1, [0.5, 1.25, 0.12], bone, copper); arm(k, b, -1, [0.3, 0.95, -0.34], bone, copper); k.ball(copper, [0.24, 0.17, 0.24], [b.sh[0], b.sh[1] + 0.05, 0.3]).ball(copper, [0.24, 0.17, 0.24], [b.sh[0], b.sh[1] + 0.05, -0.3])
    k.rod(copper, [-0.05, 0.35, -0.72], [0.85, 2.0, 0.55], 0.035); k.plate(crystal, [[0, -0.12], [0.38, 0.05], [0.44, 0.5], [0.12, 0.62], [0, 0.3]], 0.045, [0.8, 1.88, 0.5], [0.5, -0.75, -0.2]); k.cone(crystal, 0.06, 0.5, [0.97, 2.22, 0.72], [0.6, 0, -0.4], 5)
  },
  atalayas(k, s) {
    const b = keeper(k, 1.6, 1.0, s), y = b.sh[1] - 0.1; gun(k, b, copper, 1.25, 0.03, bone, { stock: copper }); for (const x of [0.65, 1.0, 1.35]) k.ring(brass, 0.1, 0.018, [x, y, -0.1], [0, Math.PI / 2, 0]); k.ball(crystal, [0.03, 0.08, 0.08], [1.56, y, -0.1]); pole(k, [1.15, y - 0.02, -0.1], [1.25, 0, 0.14], 0.02, iron); pole(k, [1.15, y - 0.02, -0.1], [1.25, 0, -0.34], 0.02, iron)
  },
  zancudos(k, s) {
    // Guardián sobre zancos articulados.
    for (const z of [1, -1]) leg(k, [0, 1.35, z * 0.2], [z * 0.32, 0, z * 0.42], 0.06, copper, iron, 0.02)
    const top = new Array(3).fill(0); top.forEach((_, i) => k.lathe(cloak, [[0.42 - i * 0.05, 0], [0.24, 0.5]], [-0.05 - i * 0.06, 1.15 + i * 0.12, 0], [0, 0, 0.1 * i]))
    k.lathe(bone, [[0.22, 0], [0.25, 0.25], [0.29, 0.5], [0.14, 0.66]], [0, 1.45, 0], [0, 0, 0], [0.8, 1, 1.1]); const b: B = { sh: [0.03, 2.02, 0], w: 0.22, head: [0.05, 2.26, 0], h: 1.6 }; lantern(k, b); arm(k, b, 1, [0.5, 1.7, 0.3], bone, copper); arm(k, b, -1, [0.45, 1.75, -0.34], bone, copper)
    k.hold(1).rod(copper, [-0.4, 1.5, 0.3], [1.15, 1.92, 0.3], 0.03).tube(copper, [[1.15, 1.92, 0.3], [1.35, 1.95, 0.3], [1.38, 1.75, 0.3], [1.22, 1.68, 0.3]], 0.035, 0.01); k.release().hold(-1).box(copper, [0.26, 0.22, 0.2], [0.58, 1.77, -0.34]).ball(glassy, [0.03, 0.08, 0.08], [0.72, 1.77, -0.34]); k.release().plate(s, [[0, 0], [-0.5, -0.9], [-0.1, -0.95]], 0.03, [-0.2, 2.0, 0])
  },
  campanario(k, s) {
    for (const x of [1, -1]) for (const z of [1, -1]) leg(k, [x * 0.5, 1.5, z * 0.5], [x * 1.15, 0, z * 1.1], 0.14, copper, iron, 0.35)
    k.box(bone, [1.5, 0.35, 1.5], [0, 1.65, 0]).box(copper, [1.62, 0.12, 1.62], [0, 1.86, 0]); for (const x of [1, -1]) for (const z of [1, -1]) k.box(bone, [0.24, 1.7, 0.24], [x * 0.6, 2.75, z * 0.6]).rod(copper, [x * 0.6, 3.3, z * 0.6], [x * 0.1, 3.75, z * 0.6], 0.06).rod(copper, [x * 0.6, 3.3, z * 0.6], [x * 0.6, 3.75, z * 0.1], 0.06)
    k.box(bone, [1.55, 0.2, 1.55], [0, 3.68, 0]).add(new THREE.ConeGeometry(1.15, 1.0, 4), copper, [0, 4.28, 0], [0, Math.PI / 4, 0]).rod(brass, [0, 4.75, 0], [0, 5.25, 0], 0.03).ring(brass, 0.12, 0.03, [0, 5.1, 0])
    k.part([0, 3.55, 0]).lathe(brass, [[0.1, 1.05], [0.26, 1.0], [0.34, 0.6], [0.42, 0.28], [0.58, 0.02], [0.54, 0], [0.3, 0.3], [0.2, 0.9]], [0, 2.4, 0], [0, 0, 0], 1, 20).rod(iron, [0, 3.0, 0], [0.12, 2.25, 0], 0.03).ball(iron, 0.12, [0.12, 2.22, 0]).rod(brass, [0.35, 2.75, 0], [1.05, 2.85, 0], 0.1, 0.3).ring(copper, 0.31, 0.03, [1.05, 2.85, 0], [0, Math.PI / 2, 0]).end()
    k.plate(s, [[-0.35, 0], [0.35, 0], [0.35, -1.0], [0, -0.75], [-0.35, -1.0]], 0.04, [0.83, 1.8, 0], [0, Math.PI / 2, 0]).plate(s, [[-0.35, 0], [0.35, 0], [0.35, -1.0], [0, -0.75], [-0.35, -1.0]], 0.04, [-0.83, 1.8, 0], [0, Math.PI / 2, 0]); for (const z of [0.55, -0.55]) k.ball(glassy, 0.11, [0.8, 2.05, z])
  },
  gran_faro(k, s) {
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; leg(k, [Math.cos(a) * 0.75, 1.3, Math.sin(a) * 0.75], [Math.cos(a) * 1.75, 0, Math.sin(a) * 1.7], 0.16, copper, iron, 0.45) }
    k.lathe(iron, [[1.05, 1.0], [1.15, 1.25], [1.0, 1.5]], [0, 0, 0], [0, 0, 0], 1, 12); for (let i = 0; i < 4; i++) k.lathe(i % 2 ? s : bone, [[0.98 - i * 0.1, 0], [0.89 - i * 0.1, 0.66]], [0, 1.5 + i * 0.66, 0], [0, 0, 0], 1, 18)
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.3; k.box(tar, [0.06, 0.3, 0.16], [Math.cos(a) * (0.92 - i * 0.1), 1.9 + i * 0.66, Math.sin(a) * (0.92 - i * 0.1)], [0, -a, 0]) } k.box(wood, [0.06, 0.62, 0.36], [0.98, 1.75, 0])
    k.lathe(copper, [[0.55, 0], [0.92, 0.1], [0.92, 0.2], [0.5, 0.2]], [0, 4.1, 0], [0, 0, 0], 1, 16).ring(iron, 0.88, 0.02, [0, 4.6, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 12; i++) { const a = i * 0.5236; k.rod(iron, [Math.cos(a) * 0.88, 4.3, Math.sin(a) * 0.88], [Math.cos(a) * 0.88, 4.6, Math.sin(a) * 0.88], 0.015, 0.015, 4) }
    k.part([0, 4.3, 0]).lathe(glassy, [[0.3, 0], [0.34, 0.35], [0.3, 0.7]], [0, 4.32, 0]).ring(brass, 0.36, 0.05, [0.32, 4.67, 0], [0, Math.PI / 2, 0]).ball(crystal, [0.12, 0.33, 0.33], [0.32, 4.67, 0]).ring(brass, 0.2, 0.03, [0.44, 4.67, 0], [0, Math.PI / 2, 0]).box(copper, [0.2, 0.6, 0.7], [-0.32, 4.65, 0]).end()
    for (let i = 0; i < 6; i++) { const a = i * 1.047; k.rod(copper, [Math.cos(a) * 0.55, 4.3, Math.sin(a) * 0.55], [Math.cos(a) * 0.55, 5.05, Math.sin(a) * 0.55], 0.03, 0.03, 5) } k.lathe(copper, [[0.72, 0], [0.6, 0.12], [0.2, 0.42], [0.05, 0.5]], [0, 5.02, 0], [0, 0, 0], 1, 12).ball(brass, 0.08, [0, 5.56, 0]); for (const z of [1, -1]) k.box(copper, [0.4, 0.3, 0.3], [0.5, 1.35, z * 0.95]).ball(glassy, [0.04, 0.12, 0.12], [0.72, 1.35, z * 0.95])
  },
  /* ---------- Consorcio Meridiano ---------- */
  agrimensora(k, s) {
    const b = surveyor(k, 1.7, s, 0.34); arm(k, b, 1, [0.4, 1.0, 0.36], plum, china); arm(k, b, -1, [0.42, 1.4, -0.3], plum, china); k.rod(china, [0.32, 1.4, -0.3], [0.9, 1.5, -0.32], 0.05, 0.075).ball(iris, [0.02, 0.07, 0.07], [0.91, 1.5, -0.32])
    for (const d of [0.12, -0.12]) k.rod(brass, [0.4, 1.0, 0.36], [1.05, 0.45 + d, 0.4 + d], 0.028, 0.008); k.ball(brass, 0.06, [0.4, 1.0, 0.36]); armillary(k, [-0.25, 2.15, 0.45], 0.17)
  },
  contable(k, s) {
    const b = surveyor(k, 1.55, s, 0.26); arm(k, b, 1, [0.36, 1.0, 0.2], plum, china); arm(k, b, -1, [0.34, 1.08, -0.28], plum); k.box(leather, [0.34, 0.06, 0.44], [0.42, 1.02, 0.2], [0, 0, 0.35]).box(linen, [0.3, 0.07, 0.4], [0.42, 1.04, 0.2], [0, 0, 0.35]).rod(brass, [0.34, 1.08, -0.28], [0.5, 1.25, -0.12], 0.014); k.box(china, [0.24, 0.5, 0.46], [-0.33, 1.05, 0]); for (let i = 0; i < 4; i++) k.rod(linen, [-0.33, 1.25, -0.16 + i * 0.11], [-0.36, 1.62, -0.2 + i * 0.13], 0.045)
  },
  medidores(k, s, alt) {
    const b = surveyor(k, 1.45, s, 0.27), y = b.sh[1] - 0.11
    if (alt) { gun(k, b, china, 0.5, 0.07, plum, { stock: china }); k.add(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 3), iris, [0.95, y, -0.1], [Math.PI / 2, 0, 0]).ring(brass, 0.17, 0.02, [0.95, y, -0.1]) }
    else { gun(k, b, china, 0.8, 0.034, plum, { stock: china }); k.rod(brass, [0.25, y + 0.1, -0.1], [0.62, y + 0.1, -0.1], 0.035).ball(iris, [0.02, 0.035, 0.035], [0.63, y + 0.1, -0.1]).box(brass, [0.12, 0.05, 0.1], [0.75, y + 0.05, -0.1]) }
  },
  jaloneros(k, s) {
    const b = surveyor(k, 1.45, s, 0.2); arm(k, b, 1, [0.36, 1.1, 0.34], plum); arm(k, b, -1, [0.34, 0.98, -0.28], plum, china); k.hold(1); for (let i = 0; i < 6; i++) k.rod(i % 2 ? s : china, [0.36, i * 0.37, 0.34], [0.36, (i + 1) * 0.37, 0.34], 0.032); k.cone(brass, 0.05, 0.18, [0.36, 2.3, 0.34]); k.release().hold(-1).rod(china, [0.2, 1.0, -0.28], [0.75, 1.02, -0.28], 0.05).ring(brass, 0.12, 0.05, [0.36, 0.88, -0.28]); k.release().plate({ c: '#6d6f63', rough: 0.95 }, [[0, 0.05], [-0.1, -0.95], [0.16, -1.0], [0.2, 0]], 0.42, [-0.2, 1.2, 0])
  },
  plomadas(k, s) {
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; k.rod(china, [0.2, 1.0, 0], [0.2 + Math.cos(a) * 0.62, 0.03, Math.sin(a) * 0.62], 0.05, 0.03).ball(brass, 0.055, [0.2 + Math.cos(a) * 0.62, 0.04, Math.sin(a) * 0.62]) } k.rod(rope, [0.2, 0.95, 0], [0.2, 0.42, 0], 0.012).cone(brass, 0.09, 0.24, [0.2, 0.32, 0], [Math.PI, 0, 0])
    k.part([0.2, 1.05, 0]).lathe(brass, [[0.18, 0], [0.18, 0.1]], [0.2, 0.98, 0]).box(china, [0.7, 0.26, 0.24], [0.25, 1.22, 0]).rod(iron, [0.55, 1.26, 0], [1.55, 1.32, 0], 0.055, 0.045).rod(china, [0.6, 1.26, 0], [1.05, 1.29, 0], 0.09, 0.08).ring(brass, 0.08, 0.025, [1.5, 1.32, 0], [0, Math.PI / 2, 0]).rod(brass, [0.05, 1.46, 0], [0.5, 1.46, 0], 0.05).ball(iris, [0.02, 0.05, 0.05], [0.51, 1.46, 0]).end()
    k.lathe(plum, [[0.3, 0], [0.24, 0.35], [0.2, 0.75], [0.1, 0.95]], [-0.42, 0.1, 0.05]).ball(skin, 0.11, [-0.38, 1.18, 0.05]).lathe(china, [[0.26, 0], [0.2, 0.03], [0.1, 0.09], [0, 0.1]], [-0.38, 1.24, 0.05]).rod(plum, [-0.36, 0.95, -0.12], [0.02, 1.15, -0.12], 0.06).box(s, [0.05, 0.3, 0.22], [-0.63, 0.75, 0.05])
  },
  astrolabios(k, s) {
    const y = 1.35; k.rod({ c: '#b9b4cc', rough: 0.3 }, [0, 0.05, 0], [0, y - 0.3, 0], 0.022).ball(china, 0.2, [0, y, 0]).ring(s, 0.21, 0.03, [0, y, 0], [Math.PI / 2, 0, 0]).ball(iris, [0.06, 0.09, 0.09], [0.18, y, 0]); armillary(k, [0, y, 0], 0.4); for (const z of [1, -1]) k.rod(china, [0.05, y - 0.12, z * 0.2], [0.52, y - 0.1, z * 0.2], 0.035).ball(iris, [0.02, 0.03, 0.03], [0.53, y - 0.1, z * 0.2]); k.rod(brass, [0, y + 0.4, 0], [0, y + 0.72, 0], 0.012).ball(brass, 0.03, [0, y + 0.73, 0])
  },
  falua(k, s) {
    const y = 1.25; for (const x of [0.75, -0.75]) k.rod({ c: '#b9b4cc', rough: 0.3 }, [x, 0.05, 0], [x, y, 0], 0.04)
    k.plate(china, [[1.75, 0.02], [0.9, 0.5], [-1.2, 0.62], [-1.65, 0.3], [-1.65, -0.3], [-1.2, -0.62], [0.9, -0.5], [1.75, -0.02]], 0.26, [0, y + 0.13, 0], [-Math.PI / 2, 0, 0]).plate(plum, [[1.2, 0.02], [0.7, 0.36], [-1.0, 0.45], [-1.0, -0.45], [0.7, -0.36], [1.2, -0.02]], 0.16, [0, y + 0.3, 0], [-Math.PI / 2, 0, 0])
    for (const x of [0.6, -0.9]) for (const z of [1, -1]) k.lathe(brass, [[0.3, -0.1], [0.36, 0], [0.3, 0.12], [0.2, 0.02]], [x, y + 0.05, z * 0.85], [0, 0, 0], 1, 14).ring(iris, 0.24, 0.02, [x, y - 0.02, z * 0.85], [Math.PI / 2, 0, 0]).rod(iron, [x, y + 0.1, z * 0.45], [x, y + 0.05, z * 0.6], 0.05)
    k.part([0.15, y + 0.45, 0]).lathe(china, [[0.4, 0], [0.36, 0.2], [0, 0.32]], [0.15, y + 0.4, 0]); for (let i = 0; i < 5; i++) k.rod(iron, [0.4, y + 0.56 + (i % 2) * 0.12, -0.2 + i * 0.1], [1.25, y + 0.62 + (i % 2) * 0.12, -0.2 + i * 0.1], 0.04).ball(iris, [0.02, 0.035, 0.035], [1.26, y + 0.62 + (i % 2) * 0.12, -0.2 + i * 0.1]); k.end()
    k.box(china, [0.5, 0.5, 0.5], [-0.85, y + 0.6, 0]).box(iris, [0.02, 0.14, 0.36], [-0.59, y + 0.68, 0]).rod(brass, [-1.0, y + 0.85, 0], [-1.0, y + 1.7, 0], 0.025); armillary(k, [-1.0, y + 1.9, 0], 0.22); k.plate(s, [[0, 0], [-0.55, 0.35], [-0.55, 0.05]], 0.05, [-1.35, y + 0.35, 0])
  },
  teodolito(k, s) {
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + Math.PI / 3, x = Math.cos(a), z = Math.sin(a), n = [Math.cos(a + 1.57) * 0.16, Math.sin(a + 1.57) * 0.16]; for (const e of [1, -1]) k.rod(china, [x * 0.45 + n[0] * e, 3.0, z * 0.45 + n[1] * e], [x * 1.15 + n[0] * e * 0.8, 1.5, z * 1.15 + n[1] * e * 0.8], 0.085, 0.075); k.rod(iron, [x * 1.15, 1.6, z * 1.15], [x * 1.75, 0.1, z * 1.75], 0.09, 0.05).box(brass, [0.36, 0.3, 0.44], [x * 1.13, 1.52, z * 1.13], [0, -a, 0.42]).lathe(brass, [[0.26, 0], [0.22, 0.08], [0.06, 0.14]], [x * 1.75, 0, z * 1.75]).rod(steel, [x * 0.35, 2.4, z * 0.35], [x * 1.0, 1.75, z * 1.0], 0.04) }
    k.lathe(plum, [[0.4, 0], [0.62, 0.16], [0.62, 0.36], [0.45, 0.46]], [0, 2.8, 0], [0, 0, 0], 1, 18).ring(brass, 0.63, 0.04, [0, 3.06, 0], [Math.PI / 2, 0, 0]).rod(rope, [0, 2.8, 0], [0, 1.4, 0], 0.02).cone(brass, 0.2, 0.55, [0, 1.15, 0], [Math.PI, 0, 0], 14); for (let i = 0; i < 24; i++) { const a = i * 0.2618; k.box(brass, [0.05, 0.05, 0.02], [Math.cos(a) * 0.66, 3.1, Math.sin(a) * 0.66], [0, -a, 0]) }
    k.part([0, 3.3, 0]).box(china, [0.4, 1.15, 0.16], [0, 3.85, 0.56]).box(china, [0.4, 1.15, 0.16], [0, 3.85, -0.56]).box(china, [0.5, 0.18, 1.28], [0, 3.35, 0]).ring(brass, 0.5, 0.05, [0, 4.1, 0.67]).ring(brass, 0.5, 0.05, [0, 4.1, -0.67]).rod(china, [-0.8, 4.0, 0], [1.15, 4.22, 0], 0.32, 0.36, 18).rod(plum, [-0.1, 4.08, 0], [0.35, 4.13, 0], 0.4, 0.4, 18).rod(brass, [1.1, 4.21, 0], [1.3, 4.235, 0], 0.43, 0.46, 18).ball(iris, [0.07, 0.38, 0.38], [1.29, 4.235, 0]).rod(iron, [-0.8, 4.0, 0], [-1.05, 3.97, 0], 0.2, 0.16).rod(china, [-0.3, 4.5, 0], [0.5, 4.6, 0], 0.09).ball(iris, [0.02, 0.08, 0.08], [0.51, 4.6, 0]); for (const z of [0.72, -0.72]) k.rod(iron, [0.1, 3.5, z], [0.95, 3.52, z], 0.05); k.end()
    k.plate(s, [[-0.2, 0], [0.2, 0], [0.2, -0.7], [0, -0.55], [-0.2, -0.7]], 0.03, [0.66, 2.95, 0], [0, Math.PI / 2, 0])
  },
}
/** Modelos de reserva para facciones propias. */
const GENERIC: Record<UnitDef['tag'], Sculpt> = {
  lider(k, s) { const b = body(k, { h: 1.75, coat: s, skirt: 0.5 }); face(k, b); k.cone(brass, 0.14, 0.25, [b.head[0], b.head[1] + 0.2, 0]); arm(k, b, 1, [0.4, 1.0, 0.4], s, brass); arm(k, b, -1, [0.3, 1.5, -0.4], s, brass); blade(k, [0.3, 1.5, -0.4], [0.7, 2.3, -0.45]) },
  infanteria(k, s, alt) { const b = body(k, { coat: { c: '#8b8f7a' } }); hardhat(k, b, s); gun(k, b, alt ? brass : steel, alt ? 0.8 : 0.5, alt ? 0.08 : 0.045, { c: '#8b8f7a' }) },
  montada: SCULPTS.patinadoras, coloso: SCULPTS.corbeta,
}
/** Niveles de detalle: escaparate, cerca, media distancia y lejos. */
export const LODS = [{ detail: 2, min: 0.008 }, { detail: 1.3, min: 0.02 }, { detail: 0.85, min: 0.034 }, { detail: 0.5, min: 0.075 }] as const
export type { Lod }
/** Altura de los ojos de quien no tiene cabeza: cabina, puente o linterna. */
export const EYE: Record<string, number> = { grua: 2.5, tuneladora: 2.72, campanario: 2.95, gran_faro: 4.66 }
const cache = new Map<string, Model>()
const OWN = ['dique', 'sal', 'coro', 'flota', 'faro', 'meridiano']
export const hasSculpt = (id: string) => id in SCULPTS
export function modelFor(f: Faction, d: UnitDef, side: 0 | 1, alt: boolean, lod: Lod = 0, livery?: string, pose = 0, raw = false): Model {
  const own = OWN.includes(f.id) && hasSculpt(d.id)
  const art = own ? sculptureAt(d.id, lod, raw) : null
  const key = `${art ? `b${art.lod}${art.grade}` : ''}${own ? d.id : `gen-${d.tag}`}|${side}|${alt}|${art ? art.lod : lod}|${own ? livery ?? 'base' : ''}|${art ? 0 : pose}`
  let g = cache.get(key)
  if (!g && art) cache.set(key, (g = buildSculpture(art.s, art.lod, SIDE[side], alt, liveryMap(f.id, livery))))
  if (!g) {
    const k = new Kit({ ...LODS[lod], livery: own ? liveryMap(f.id, livery) : undefined, pose })
    ;(own ? SCULPTS[d.id] : GENERIC[d.tag])(k, { c: SIDE[side], rough: 0.55 }, alt)
    cache.set(key, (g = k.model()))
  }
  return g
}
const counts = new Map<string, number>()
/** Triángulos que costaría una figura. Con escultura no construye nada; sin ella, el nivel 0 se estima a partir del 1. */
export function trianglesOf(f: Faction, d: UnitDef, side: 0 | 1, alt: boolean, lod: Lod, livery?: string, raw = false): number {
  const own = OWN.includes(f.id) && hasSculpt(d.id), art = own ? sculptureAt(d.id, lod, raw) : null, key = `${own ? d.id : `gen-${d.tag}`}|${alt}|${art ? `b${art.lod}${art.grade}` : lod}`
  let n = counts.get(key)
  if (n === undefined) counts.set(key, (n = art ? sculptureTriangles(art.s, art.lod, alt) : lod === 0 ? modelFor(f, d, side, alt, 1, livery).triangles * 1.8 : modelFor(f, d, side, alt, lod, livery).triangles))
  return n
}
/** Libera un modelo que ya nadie dibuja. Se reconstruye si vuelve a hacer falta. */
export function releaseModel(m: Model) { for (const [k, x] of cache) if (x === m) cache.delete(k); for (const g of [m.body, ...m.aims.map(a => a.geo)]) g.dispose() }
/** Altura de los ojos sobre la peana: la misma en todos los niveles de detalle. */
export function eyeHeight(f: Faction, d: UnitDef, side: 0 | 1, livery?: string): number { const m = modelFor(f, d, side, false, 3, livery); return EYE[d.id] ?? m.eye ?? m.height * 0.867 }
/** Suelo de la peana: liso para las demás facciones, sillares mojados para el Faro y chapa de obra para el Dique. */
export type BaseStyle = 'lisa' | 'faro' | 'dique'
export const baseStyle = (faction: string): BaseStyle => (faction === 'faro' || faction === 'dique' ? faction : 'lisa')
/** Peana con canto biselado y placa de latón que marca el frente (+X). Radio 1; la altura se aplasta a 0,1″ al dibujar. */
export function baseGeometry(style: BaseStyle = 'lisa', fine = false) {
  const k = new Kit({ detail: fine ? 4 : 2 }), flat: P3 = [-Math.PI / 2, 0, 0], rnd = (i: number) => Math.abs((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1)
  k.lathe({ c: '#1c2022', metal: 0.3, rough: 0.7 }, [[1, 0], [1.005, 0.12], [1, 0.45], [0.985, 0.5], [0.985, 0.62], [0.955, 0.68], [0.92, 0.92], [0.86, 0.96], [0, 0.96]], [0, 0, 0])
  k.plate(brass, [[1.02, 0], [0.8, 0.2], [0.8, -0.2]], 0.25, [0, 1.0, 0], flat)
  if (!fine || style === 'lisa') return k.build()
  // Canto moleteado y tornillos en el bisel.
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; k.add(new THREE.BoxGeometry(0.02, 0.34, 0.05), iron, [Math.cos(a) * 1.0, 0.28, Math.sin(a) * 1.0], [0, -a, 0]) }
  const clear = (x: number, z: number) => x < 0.7 || Math.abs(z) > 0.24
  if (style === 'faro') {
    const stone: Paint[] = [{ c: '#6d6a60', rough: 0.72 }, { c: '#5b5d58', rough: 0.66 }, { c: '#7c7565', rough: 0.78 }]
    let id = 0
    for (const [r0, r1, n] of [[0.02, 0.3, 5], [0.32, 0.58, 9], [0.6, 0.85, 14]] as const) for (let i = 0; i < n; i++) {
      const a0 = ((i + 0.03 + rnd(id) * 0.05) / n) * 6.2832 + r1, a1 = ((i + 0.95) / n) * 6.2832 + r1, m = (a0 + a1) / 2, h = 0.1 + rnd(++id) * 0.14; if (!clear(Math.cos(m) * r1, Math.sin(m) * r1)) continue
      const pts: [number, number][] = [[Math.cos(a0) * r0, -Math.sin(a0) * r0], [Math.cos(a0) * r1, -Math.sin(a0) * r1], [Math.cos(m) * r1 * 1.01, -Math.sin(m) * r1 * 1.01], [Math.cos(a1) * r1, -Math.sin(a1) * r1], [Math.cos(a1) * r0, -Math.sin(a1) * r0]]
      k.plate(stone[id % 3], pts, h, [0, 0.96 + h / 2, 0], flat)
    }
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + 1, r = 0.5 + rnd(i + 40) * 0.3; if (clear(Math.cos(a) * r, Math.sin(a) * r)) k.add(new THREE.SphereGeometry(1, 12, 8), i % 3 ? pearl : { c: '#3f6a4e', rough: 0.9 }, [Math.cos(a) * r, 1.14, Math.sin(a) * r], [0, i, 0], i % 3 ? [0.035, 0.28, 0.03] : [0.09, 0.3, 0.07]) }
  } else {
    const plates: Paint[] = [{ c: '#4a4f50', metal: 0.75, rough: 0.5 }, { c: '#54524b', metal: 0.65, rough: 0.6 }]
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const x = i * 0.33, z = j * 0.33 + (i % 2 ? 0.16 : 0); if (Math.hypot(Math.abs(x) + 0.15, Math.abs(z) + 0.15) > 0.9 || !clear(x + 0.15, z)) continue
      k.box(plates[(i + j + 8) % 2], [0.31, 0.16, 0.31], [x, 1.02 + rnd(i * 7 + j) * 0.05, z]); for (const a of [0.12, -0.12]) for (const b of [0.12, -0.12]) k.add(new THREE.CylinderGeometry(0.018, 0.022, 0.12, 6), brass, [x + a, 1.15, z + b])
      for (let q = -1; q <= 1; q++) k.add(new THREE.BoxGeometry(0.13, 0.07, 0.018), steel, [x + q * 0.05, 1.12, z + q * 0.055], [0, 0.78, 0])
    }
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.74 + rnd(i) * 0.14, q = 0.03 + rnd(i + 9) * 0.035; if (clear(Math.cos(a) * r, Math.sin(a) * r)) k.add(new THREE.DodecahedronGeometry(1, 0), i % 4 ? tar : rust, [Math.cos(a) * r, 1.06, Math.sin(a) * r], [0, i * 2, 0], [q, q * 5, q]) }
  }
  return k.build()
}
