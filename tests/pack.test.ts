import { describe, expect, it } from 'vitest'
import { packToJson, parsePack, type Pack } from '../src/engine/pack'
import { BUILTIN } from '../src/data/factions'
import { SCENARIOS } from '../src/data/maps'

const free = { factions: [], scenarios: [] }
const make = (): Pack => ({ id: 'p', name: 'P', factions: [{ ...structuredClone(BUILTIN[1]), id: 'mia' }], scenarios: [{ ...structuredClone(SCENARIOS[0]), id: 'esc' }], notes: [{ title: 'T', body: 'B', source: 'S' }] })
describe('paquetes privados', () => {
  it('exportar e importar conserva todo', () => { expect(parsePack(packToJson(make()), free)).toEqual({ pack: make(), errors: [] }) })
  it('acepta una facción suelta', () => { expect(parsePack(JSON.stringify(make().factions[0]), free).pack?.factions).toHaveLength(1) })
  it('rechaza choques de identificador con el juego', () => { const p = make(); p.factions[0].id = 'sal'; p.scenarios[0].id = 'fuentes'; expect(parsePack(packToJson(p), { factions: ['sal'], scenarios: ['fuentes'] }).errors).toHaveLength(2) })
  it('explica los errores sin lanzar', () => {
    for (const bad of ['', '[]', 'null', '{}', '{"formato":"bajamar-paquete"}', '{"formato":"bajamar-paquete","id":"a","name":"b","factions":5}', '{"formato":"bajamar-paquete","id":"a","name":"b","scenarios":[null],"notes":[3],"factions":[null]}']) expect(parsePack(bad, free).errors.length, bad).toBeGreaterThan(0)
    const p = make(); p.scenarios[0].tide = [0, 7]; p.scenarios[0].fuentes[0].x = 3
    expect(parsePack(packToJson(p), free).errors).toHaveLength(2)
  })
})
