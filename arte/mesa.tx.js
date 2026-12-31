// Texturas originales de la mesa de guerra. Generar: node <loom>/bin/loom.js build arte/mesa.tx.js
pal({ oakD: "#33241a", oak: "#5a3f2a", oakL: "#7d5a3b", tarry: "#17120e", steelD: "#3a4144", steel: "#5b6467", steelL: "#80898a", rust: "#7b4022", rustD: "#48261a" })

const p = planks({ rows: 6, seed: 4 })
const g = noise({ scale: 20, octaves: 4, seed: 2 }), big = noise({ scale: 3, octaves: 3, seed: 8 })
const hW = p.mask.mul(0.8).add(p.grain.mul(0.14)).add(g.mul(0.06))
const grimeW = hW.cavity(0.008, 16).max(big.levels(0.55, 0.85, 0, 0.8)).as("grime")
for (const [sfx, size] of [["", 512], ["_hd", 1024]]) material("mesa_madera" + sfx, { size, depth: 0.02 }, {
  height: hW,
  color: ramp(p.id.mix(p.grain, 0.5), ["oakD", "oak", "oakL"]).mix("tarry", grimeW.mul(0.7)).mix("tarry", p.mask.invert()),
  rough: p.grain.levels(0, 1, 0.5, 0.75).add(grimeW.mul(0.15)),
})

const t = tiles({ rows: 2, cols: 2, gap: 0.012, bevel: 0.012, seed: 5 })
const n = noise({ scale: 7, octaves: 5, seed: 11 }), f = noise({ scale: 40, octaves: 3, seed: 12 })
const riv = dots({ scale: 16, radius: 0.2, jitter: 0, seed: 1 }).mul(t.dist.levels(0.05, 0.2, 1, 0).threshold(0.35, 0.1)).as("rivets")
const hS = t.mask.mul(0.6).add(riv.mul(0.35)).add(f.mul(0.05))
const rust = n.levels(0.5, 0.72, 0, 1).max(hS.cavity(0.008, 14).mul(0.8)).as("rust")
for (const [sfx, size] of [["", 512], ["_hd", 1024]]) material("mesa_acero" + sfx, { size, depth: 0.018 }, {
  height: hS.add(rust.mul(0.05)),
  color: ramp(t.id.mix(f, 0.5), ["steelD", "steel", "steelL"]).mix(ramp(f, ["rustD", "rust"]), rust),
  rough: f.levels(0, 1, 0.34, 0.5).mix(0.88, rust),
  metal: rust.threshold(0.45, 0.15).invert(),
})
