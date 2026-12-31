import type { Faction } from '../engine/types'
import { Glyph } from './icons'

export const EMBLEMS: Faction['glyph'][] = ['rosa', 'muro', 'vela', 'coral', 'ancla', 'faro', 'meridiano']
export const TONES: Record<string, [string, string]> = { laton: ['#a87832', '#fffef9'], magenta: ['#a8125f', '#fffef9'], azul: ['#114f94', '#fffef9'], abismo: ['#123b45', '#7dffd8'], oxido: ['#8a3a20', '#ffe3c4'], sal: ['#dcebee', '#14303b'] }
export function Avatar({ id, s = 44 }: { id: string; s?: number }) {
  const [g, t] = id.split('-'), [bg, fg] = TONES[t] ?? TONES.laton
  return <span className="avatar" style={{ width: s, height: s, background: bg, color: fg }}><Glyph g={EMBLEMS.includes(g as Faction['glyph']) ? (g as Faction['glyph']) : 'rosa'} s={s * 0.68} /></span>
}
