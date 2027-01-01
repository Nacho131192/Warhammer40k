import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Session } from '../src/app/session'
import { store } from '../src/app/storage'
import { applyAction } from '../src/engine/game'
import { getUnit } from '../src/engine/query'
import { threatsTo } from '../src/engine/threat'
import { flat, put, rect, scene } from './helpers'

beforeEach(() => vi.useFakeTimers()); afterEach(() => vi.useRealTimers())
const u = (unitId: string, size = 1) => ({ unitId, size })
describe('consecuencias antes de confirmar', () => {
  const s = () => { const g = scene({ f: 'dique', units: [u('cuadrilla', 10)] }, { f: 'faro', units: [u('vigilantes', 5), u('alabarderos', 5)] }, { map: flat([{ id: 'r', kind: 'roca', poly: rect(24, 26, 3, 14) }]) }); put(g, '0-0', 10, 12); put(g, '1-0', 40, 33); put(g, '1-1', 30, 12); return g }
  it('las amenazas coinciden con lo que el motor deja hacer después', () => {
    for (const [x, y] of [[14, 12], [12, 33], [19, 12], [6, 5]] as const) {
      const g = s(), me = put(g, '0-0', x, y), th = threatsTo(g, me)
      for (const e of g.units.filter(v => v.owner === 1)) {
        const fire = { ...g, phase: 'fuego' as const, active: 1 as const }; let shot = true; try { applyAction(fire, { t: 'shoot', unit: e.id, target: '0-0' }) } catch { shot = false } expect(th.shoot.includes(e.id), `${e.id} dispara a ${x},${y}`).toBe(shot)
        const melee = { ...g, phase: 'choque' as const, active: 1 as const }; let charge = true; try { applyAction(melee, { t: 'charge', unit: e.id, target: '0-0' }) } catch { charge = false } expect(th.charge.some(c => c.id === e.id), `${e.id} carga a ${x},${y}`).toBe(charge)
      }
    }
  })
  it('la silueta fijada trae amenazas; la provisional no calcula cargas', () => {
    const g = new Session(s()); g.stop(); g.select('0-0'); g.preview({ x: 15, y: 12 }, false); expect(g.ghost!.threats!.charge).toEqual([]); g.preview({ x: 18, y: 12 }, true); expect(g.ghost!.threats!.charge[0].id).toBe('1-1')
  })
})
describe('flujo de órdenes', () => {
  const fire = () => { const g = scene({ f: 'dique', units: [u('cuadrilla', 10), u('capataz')] }, { f: 'sal', units: [u('segadoras', 10), u('yate')] }, { phase: 'fuego' }); put(g, '0-0', 20, 20); put(g, '0-1', 10, 5); put(g, '1-0', 34, 20); put(g, '1-1', 36, 32); return new Session(g) }
  it('ordena los objetivos por rendimiento y se recorren con el teclado', () => {
    const g = fire(); g.stop(); g.select('0-0'); const l = g.ranked(); expect(l).toHaveLength(2); expect(l[0].dmg).toBeGreaterThanOrEqual(l[1].dmg); g.aimAt(0); expect(g.targetId).toBe(l[0].unit.id); g.aimAt(1, true); expect(g.targetId).toBe(l[1].unit.id); g.aimAt(1, true); expect(g.targetId).toBe(l[0].unit.id); expect(g.aimAt(8)).toBeNull()
  })
  it('deshacer dice qué deshace, y deja de ofrecerse cuando hay dados de por medio', () => {
    const save = vi.spyOn(store, 'saveGame').mockImplementation(() => {}), g = fire(); g.stop(); g.select('0-0'); g.act({ t: 'order', unit: '0-0', order: 'lectura' }); expect(g.undoLabel).toBe('orden a Cuadrilla de Remachadores'); g.undo(); expect(getUnit(g.state, '0-0')!.orderId).toBeNull()
    g.select('0-0'); g.aimAt(0); g.confirm(); expect(g.canUndo).toBe(false); expect(g.undoLabel).toBe(''); save.mockRestore()
  })
  it('acelerar el turno rival no cambia el resultado, solo el ritmo', () => {
    const run = (fast: boolean) => { const g = scene({ f: 'dique', units: [u('cuadrilla', 10)] }, { f: 'sal', units: [u('segadoras', 10), u('vigia')] }); put(g, '0-0', 10, 20); put(g, '1-0', 40, 20); put(g, '1-1', 45, 30); g.players[1].ai = 'normal'; const q = new Session(g); q.persist = false; q.act({ t: 'endPhase' }); let ms = 0; while (!q.myTurn && ms < 60_000) { if (fast) q.hurry(); vi.advanceTimersByTime(20); ms += 20 } q.stop(); return { ms, units: JSON.stringify(q.state.units) } }
    const a = run(false), b = run(true); expect(b.units).toBe(a.units); expect(b.ms).toBeLessThan(a.ms * 0.5)
  })
})
