import type { DiceExpr } from './types'

/** Generador determinista (mulberry32). El estado vive en la partida: misma semilla, misma partida. */
export class Rng {
  constructor(public state: number) {}
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  die(sides: number): number { return 1 + Math.floor(this.next() * sides) }
  d10(): number { return this.die(10) }
  roll(e: DiceExpr): number {
    const d = parseDice(e)
    let total = d.plus
    for (let i = 0; i < d.n; i++) total += this.die(d.sides)
    return total
  }
}

export function parseDice(e: DiceExpr): { n: number; sides: number; plus: number } {
  if (typeof e === 'number') return { n: 0, sides: 0, plus: e }
  const m = /^(\d*)d(\d+)(?:\+(\d+))?$/.exec(e.trim())
  if (!m) {
    if (/^\d+$/.test(e.trim())) return { n: 0, sides: 0, plus: Number(e) }
    throw new Error(`Expresión de dados no válida: ${e}`)
  }
  return { n: Number(m[1] || 1), sides: Number(m[2]), plus: Number(m[3] ?? 0) }
}
export function meanDice(e: DiceExpr): number {
  const d = parseDice(e)
  return d.plus + (d.n * (d.sides + 1)) / 2
}
