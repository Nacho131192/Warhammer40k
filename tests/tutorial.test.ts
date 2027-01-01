import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAPTERS, CREW, FOE, STEPS, Tutorial, TUTORIAL_MAP } from '../src/app/tutorial'
import { store } from '../src/app/storage'
import { Session } from '../src/app/session'
import { getUnit, sightBetween } from '../src/engine/query'
import { shootingVolley } from '../src/engine/combat'
import { RULES } from '../src/data/glossary'

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('crypto', { randomUUID: () => 'x' }) }); afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
describe('tutorial', () => {
  it('se completa de principio a fin con acciones legales del motor', () => {
    const t = new Tutorial(), seen: string[] = []
    for (let n = 0; n < 60 && !t.last; n++) { seen.push(t.step.id); if (t.reading) t.next(); else { t.step.solve!(t); expect(t.passed, `«${t.step.id}» no se da por hecho: ${t.session.notice?.text ?? ''}`).toBe(true); vi.advanceTimersByTime(3000) } }
    expect(t.last).toBe(true); expect(seen).toEqual(STEPS.slice(0, -1).map(s => s.id)); t.stop()
  })
  it('cubre todo lo que hay que saber', () => { expect(CHAPTERS).toEqual(['Bienvenida', 'Despliegue', 'Maniobra', 'Línea de visión', 'Fuego', 'Choque', 'Victoria']); for (const id of ['desplegar', 'medir', 'mover', 'deshacer', 'cobertura', 'vision', 'ojos', 'orden', 'disparar', 'cargar', 'luchar', 'puntuar']) expect(STEPS.some(s => s.id === id), id).toBe(true); for (const s of STEPS) { if (s.done) { expect(s.hint, s.id).toBeTruthy(); expect(s.solve, s.id).toBeTruthy() } expect(s.text.length, s.id).toBeLessThan(300) } expect(RULES.length).toBeGreaterThan(5) })
  it('se puede saltar y reiniciar cualquier paso sin romper nada', () => {
    for (let i = 0; i < STEPS.length; i++) { const t = new Tutorial(i); expect(t.step.id).toBe(STEPS[i].id); t.restart(); expect(t.step.id).toBe(STEPS[i].id); if (t.step.done) { expect(t.passed, t.step.id).toBe(false); t.step.solve!(t); expect(t.passed, `${t.step.id} tras saltar`).toBe(true) } else if (!t.last) { t.skip(); expect(t.i).toBeGreaterThan(i) } t.stop() }
  })
  it('bloquea lo que no toca, explica por qué y da la pista', () => {
    const t = new Tutorial(STEPS.findIndex(s => s.id === 'mover')), before = t.session.state
    t.session.act({ t: 'hold', unit: CREW }); expect(t.session.state).toBe(before); expect(t.session.notice!.text).toContain('Cuadrilla'); expect(t.hinting).toBe(true)
    t.session.act({ t: 'move', unit: CREW, to: { x: 10, y: 9 }, formation: 'linea' }); expect(t.session.state).toBe(before); expect(t.passed).toBe(false); t.stop()
  })
  it('las lecciones enseñan la verdad: la roca oculta y el coral cubre', () => {
    const t = new Tutorial(STEPS.findIndex(s => s.id === 'vision')), s = t.session.state, me = getUnit(s, CREW)!.figures, hid = getUnit(s, '1-1')!; expect(hid.figures.every(f => me.every(m => sightBetween(s, m.pos, f.pos, 0.5) === 'nada'))).toBe(true); t.stop()
    const c = new Tutorial(STEPS.findIndex(x => x.id === 'comparar')), g = c.session.state, a = getUnit(g, CREW)!, open = shootingVolley(g, a, getUnit(g, FOE)!).groups, cov = shootingVolley(g, a, getUnit(g, '1-1')!).groups; expect(open.every(x => !x.covered)).toBe(true); expect(cov.every(x => x.covered)).toBe(true); expect(cov[0].need).toBe(open[0].need + 1); c.stop()
  })
  it('el coral está a distancia de avanzar y de verdad cubre a la unidad', () => {
    const t = new Tutorial(STEPS.findIndex(s => s.id === 'cobertura')), m = t.step.marks!(t.session.state)[0]; t.session.select(CREW); t.session.preview(m.pos, true); const g = t.session.ghost!
    expect(g.plan!.runs).toBe(false); expect(g.threats!.shoot.length).toBeGreaterThan(0); expect(g.threats!.covered).toEqual(g.threats!.shoot); t.stop()
  })
  it('en la carta 2D omite la vista subjetiva', () => { const t = new Tutorial(); t.flat = true; t.begin(STEPS.findIndex(s => s.id === 'ojos')); expect(t.step.id).toBe('orden'); t.stop() })
  it('no pisa la partida guardada ni cuenta en el perfil', () => {
    const save = vi.spyOn(store, 'saveGame'), fin = vi.fn(), old = Session.onFinish; Session.onFinish = fin
    const t = new Tutorial(); while (!t.last) { if (t.reading) t.next(); else { t.step.solve!(t); vi.advanceTimersByTime(3000) } } expect(save).not.toHaveBeenCalled(); expect(fin).not.toHaveBeenCalled(); Session.onFinish = old; save.mockRestore(); t.stop()
  })
  it('avisa con una pista si se tarda', () => { const t = new Tutorial(1); expect(t.hinting).toBe(false); vi.advanceTimersByTime(17_000); expect(t.hinting).toBe(true); t.stop() })
  it('el mapa de prácticas deja libres las fuentes', () => { const s = new Tutorial(0).session.state; for (const f of s.fuentes) for (const z of TUTORIAL_MAP.terrain) if (z.kind === 'roca') expect(z.poly.every(p => Math.hypot(p.x - f.pos.x, p.y - f.pos.y) > 1)).toBe(true) })
})
