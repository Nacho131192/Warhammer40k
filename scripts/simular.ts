/** Simula partidas IA contra IA. Uso: npm run simular -- [partidas por cruce] [puntos] [porción/total]
 *  La porción (p. ej. 1/4) permite repartir el trabajo entre procesos. */
import { applyAction, createGame } from '../src/engine/game'
import { chooseAction } from '../src/engine/ai'
import { randomArmy } from '../src/engine/army'
import { Rng } from '../src/engine/rng'
import { BUILTIN } from '../src/data/factions'
import { boardFor, buildMap, MAP_DEFS, SCENARIOS } from '../src/data/maps'
import { MANDATES } from '../src/data/orders'

const n = Number(process.argv[2] ?? 6), limit = Number(process.argv[3] ?? 1000)
const factions = Object.fromEntries(BUILTIN.map(f => [f.id, f]))
const win: Record<string, [number, number]> = {}
const [part, parts] = (process.argv[4] ?? '1/1').split('/').map(Number)
let index = 0
let games = 0, ms = 0, worst = 0, first = 0, decided = 0, vp = 0, wiped = 0, steps = 0
for (const A of BUILTIN) for (const B of BUILTIN) {
  if (A.id === B.id) continue
  for (let k = 0; k < n; k++) {
    const g = index++
    if (g % parts !== part - 1) continue
    const seed = g * 101 + 7, r = new Rng(seed)
    const m = () => { const i = r.die(6) - 1; return [MANDATES[i].id, MANDATES[(i + 1 + r.die(4)) % 6].id] }
    let s = createGame({
      seed, map: buildMap(MAP_DEFS[k % 3].id, boardFor(limit)), scenario: SCENARIOS[(k + g) % 3], factions,
      players: [{ name: A.name, ai: 'normal', army: randomArmy(A, limit, () => r.next()), mandates: m() }, { name: B.name, ai: 'normal', army: randomArmy(B, limit, () => r.next()), mandates: m() }],
    })
    const start = s.initiative
    const t0 = performance.now()
    let i = 0
    for (; s.phase !== 'fin' && i < 1500; i++) {
      const t = performance.now(); const a = chooseAction(s); worst = Math.max(worst, performance.now() - t)
      try { s = applyAction(s, a).state } catch (e) { console.error('FALLO', seed, s.phase, s.round, JSON.stringify(a), (e as Error).message); process.exit(1) }
    }
    if (s.phase !== 'fin') { console.error('Partida sin fin', seed); process.exit(1) }
    ms += performance.now() - t0; games++; steps += i
    if (s.round < 5) wiped++
    vp += s.players[0].vp + s.players[1].vp
    const pts = s.winner === 'empate' ? 0.5 : s.winner === 0 ? 1 : 0
    if (s.winner !== 'empate') { decided++; if (s.winner === start) first++ }
    ;(win[A.id] ??= [0, 0])[0] += pts; win[A.id][1]++
    ;(win[B.id] ??= [0, 0])[0] += 1 - pts; win[B.id][1]++
  }
}
console.log(`${games} partidas a ${limit} pts. ${(ms / games).toFixed(0)} ms/partida, ${(steps / games).toFixed(0)} acciones, peor decisión ${worst.toFixed(0)} ms`)
console.log(`INICIO ${first} ${decided}`)
console.log(`PV medio ${(vp / games / 2).toFixed(1)}; aniquilación antes de la ronda 5: ${wiped}; gana quien empieza: ${((first / decided) * 100).toFixed(0)}%`)
for (const [f, [w, t]] of Object.entries(win)) console.log(`${f.padEnd(6)} ${((w / t) * 100).toFixed(0)}% (${w}/${t})`)
