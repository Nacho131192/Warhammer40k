/** Audio sintetizado con WebAudio, sin archivos: buses separados de efectos y música, y desbloqueo por gesto. */
import { store } from './storage'

interface Rig { c: AudioContext; master: GainNode; sfx: GainNode; music: GainNode; echo: ConvolverNode; noise: AudioBuffer }
let rig: Rig | null = null, unlocked = false, last: Record<string, number> = {}
function build(): Rig | null {
  if (typeof AudioContext === 'undefined') return null
  const c = new AudioContext(), g = () => c.createGain(), master = g(), sfx = g(), music = g(), wet = g(), echo = c.createConvolver(), lim = c.createDynamicsCompressor()
  lim.threshold.value = -12; lim.ratio.value = 8
  const buf = (sec: number, ch: number, f: (t: number) => number) => { const b = c.createBuffer(ch, c.sampleRate * sec, c.sampleRate); for (let k = 0; k < ch; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * f(i / d.length) } return b }
  echo.buffer = buf(2.2, 2, t => (1 - t) ** 3); wet.gain.value = 0.35
  sfx.connect(master); music.connect(master); echo.connect(wet).connect(master); master.connect(lim).connect(c.destination)
  return { c, master, sfx, music, echo, noise: buf(2, 1, () => 1) }
}
/** Lleva los ajustes a los buses con una rampa corta, sin chasquidos. */
function mix() {
  if (!rig) return
  const s = store.settings, t = rig.c.currentTime, set = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, 0.05)
  set(rig.master.gain, s.sound ? 1 : 0); set(rig.sfx.gain, s.volume); set(rig.music.gain, s.music * 0.5)
}
/** Los navegadores solo dejan sonar tras un gesto. Escucha hasta que el contexto arranca de verdad. */
export function installAudio(): () => void {
  const wake = () => {
    if (!unlocked && !store.settings.sound) return
    rig ??= build()
    if (!rig) return
    void rig.c.resume().then(() => { if (rig?.c.state === 'running') { unlocked = true; mix(); score() } }).catch(() => {})
  }
  const hide = () => { if (rig && unlocked) void (document.hidden ? rig.c.suspend() : rig.c.resume()) }
  const evs = ['pointerup', 'touchend', 'keydown'] as const
  evs.forEach(e => addEventListener(e, wake, { passive: true })); document.addEventListener('visibilitychange', hide)
  const off = store.subscribe(mix)
  return () => { evs.forEach(e => removeEventListener(e, wake)); document.removeEventListener('visibilitychange', hide); off(); stopScore() }
}
export const audioState = () => ({ unlocked, state: rig?.c.state ?? 'sin iniciar', mood, bar })

/* ---------- Piezas ---------- */
function env(at: number, len: number, peak: number, out: AudioNode, attack = 0.004) { const g = rig!.c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(out); return g }
function hiss(at: number, len: number, f0: number, f1: number, q: number, peak: number, type: BiquadFilterType = 'bandpass', wet = 0) {
  const r = rig!, s = r.c.createBufferSource(), f = r.c.createBiquadFilter(), g = env(at, len, peak, r.sfx)
  s.buffer = r.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len)
  if (wet) { const w = r.c.createGain(); w.gain.value = wet * store.settings.volume; g.connect(w).connect(r.echo) }
  s.connect(f).connect(g); s.start(at, Math.random() * 1.2, len + 0.05)
}
function tone(at: number, f0: number, f1: number, len: number, peak: number, type: OscillatorType = 'triangle', out: AudioNode = rig!.sfx, attack = 0.004) {
  const o = rig!.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len); o.connect(env(at, len, peak, out, attack)); o.start(at); o.stop(at + len + 0.02)
}
export type Sound = 'tap' | 'move' | 'heavy' | 'dice' | 'shot' | 'cannon' | 'spray' | 'impact' | 'clash' | 'kill' | 'order' | 'phase' | 'round' | 'win' | 'error' | 'turn' | 'step'
/** Vibración corta en móviles. Solo en momentos con peso: confirmar, golpear y fallar. */
export function buzz(p: number | number[]) { if (store.settings.vibracion && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(p) }
export function play(s: Sound) {
  if (!rig || !unlocked || !store.settings.sound || !store.settings.volume) return
  const t = rig.c.currentTime + 0.005
  if (t - (last[s] ?? -1) < 0.03) return // evita apilar el mismo sonido
  last[s] = t
  switch (s) {
    case 'tap': return tone(t, 620, 480, 0.06, 0.14)
    case 'error': tone(t, 190, 150, 0.12, 0.2, 'square'); return tone(t + 0.1, 150, 110, 0.16, 0.2, 'square')
    case 'move': for (let i = 0; i < 4; i++) hiss(t + i * 0.095, 0.08, 520 - (i % 2) * 120, 260, 1.2, 0.35); return
    case 'heavy': for (let i = 0; i < 3; i++) { tone(t + i * 0.2, 85, 42, 0.17, 0.5, 'sine'); hiss(t + i * 0.2, 0.13, 900, 280, 0.8, 0.25) } return
    case 'dice': for (let i = 0; i < 7; i++) hiss(t + i * 0.042 + Math.random() * 0.02, 0.035, 2100 + Math.random() * 1600, 1500, 6, 0.65); return
    case 'shot': for (let i = 0; i < 4; i++) { const a = t + i * 0.07; hiss(a, 0.1, 2400, 500, 0.7, 0.5, 'bandpass', 0.2); tone(a, 210, 70, 0.07, 0.25) } return
    case 'cannon': hiss(t, 0.5, 1300, 120, 0.4, 0.95, 'lowpass', 0.6); return tone(t, 130, 32, 0.45, 0.75, 'sine')
    case 'spray': hiss(t, 0.65, 700, 2600, 0.8, 0.5, 'bandpass', 0.25); return hiss(t + 0.05, 0.6, 380, 900, 1, 0.3)
    case 'impact': hiss(t, 0.14, 1700, 300, 1.2, 0.55); return tone(t, 170, 60, 0.12, 0.35)
    case 'clash': for (const [i, f] of [1870, 2790, 3520].entries()) tone(t + i * 0.055, f, f * 0.97, 0.22, 0.1, 'triangle'); return hiss(t, 0.18, 4200, 1800, 3, 0.5, 'bandpass', 0.3)
    case 'kill': tone(t, 200, 44, 0.5, 0.5); return hiss(t + 0.05, 0.4, 600, 110, 0.6, 0.4, 'lowpass', 0.4)
    case 'order': tone(t, 587, 587, 0.14, 0.17); return tone(t + 0.11, 880, 880, 0.26, 0.17)
    case 'phase': return bell(t, 440, 0.22)
    case 'turn': tone(t, 440, 440, 0.12, 0.13, 'sine'); return tone(t + 0.1, 659.3, 659.3, 0.22, 0.13, 'sine')
    case 'step': [523.3, 659.3, 784].forEach((f, i) => tone(t + i * 0.075, f, f, 0.2, 0.12)); return
    case 'round': bell(t, 293.7, 0.3); return bell(t + 0.42, 440, 0.24)
    case 'win': [293.7, 370, 440, 587.3].forEach((f, i) => bell(t + i * 0.17, f, 0.24)); return
  }
}
/** Campana de boya: parciales inarmónicos con cola larga. */
function bell(t: number, f: number, peak: number) { for (const [m, g, l] of [[1, 1, 1.7], [2.02, 0.5, 1.1], [2.98, 0.3, 0.7], [4.21, 0.15, 0.4]]) tone(t, f * m, f * m * 0.998, l, peak * g, 'sine') }

/* ---------- Música generativa ---------- */
export type Mood = 'calma' | 'tension'
let mood: Mood = 'calma', bar = 0, next = 0, timer: ReturnType<typeof setInterval> | null = null, surf: AudioBufferSourceNode | null = null
export const setMood = (m: Mood) => { mood = m }
const BAR = 5.2, hz = (n: number) => 146.83 * 2 ** (n / 12)
// Progresión propia en re dórico; semitonos desde re.
const CHORDS = [[0, 7, 14, 17], [-2, 5, 12, 16], [3, 10, 15, 19], [-5, 2, 9, 14]], SCALE = [12, 14, 15, 17, 19, 21, 24]
/** Programa los compases con antelación: el reloj del audio manda, no el temporizador. */
function score() {
  if (timer || !rig) return
  const r = rig; next = r.c.currentTime + 0.3
  surf = r.c.createBufferSource(); surf.buffer = r.noise; surf.loop = true
  const f = r.c.createBiquadFilter(), g = r.c.createGain(), lfo = r.c.createOscillator(), amt = r.c.createGain()
  f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0.05; lfo.frequency.value = 0.11; amt.gain.value = 0.03; lfo.connect(amt).connect(g.gain); surf.connect(f).connect(g).connect(r.music); surf.start(); lfo.start()
  timer = setInterval(() => {
    if (r.c.state !== 'running') return
    if (next < r.c.currentTime - 1) next = r.c.currentTime + 0.2
    while (next < r.c.currentTime + 1.5) { if (store.settings.sound && store.settings.music > 0) measure(next); next += BAR; bar++ }
  }, 400)
}
function stopScore() { if (timer) clearInterval(timer); timer = null; try { surf?.stop() } catch { /* ya parado */ } surf = null }
function measure(t: number) {
  const r = rig!, ch = CHORDS[Math.floor(bar / 2) % CHORDS.length], tense = mood === 'tension'
  for (const [i, n] of ch.entries()) for (const det of [-0.05, 0.05]) tone(t, hz(n + det), hz(n + det), BAR * 1.25, 0.05 - i * 0.007, i ? 'triangle' : 'sine', r.music, BAR * 0.35)
  tone(t, hz(ch[0] - 12), hz(ch[0] - 12), BAR, 0.11, 'sine', r.music, 0.6)
  if (tense) for (let i = 0; i < 8; i++) tone(t + (i * BAR) / 8, hz(ch[0] - 12) * 1.02, hz(ch[0] - 24), 0.28, i % 4 ? 0.07 : 0.15, 'sine', r.music)
  const notes = tense ? 3 : Math.random() < 0.75 ? 2 : 0
  for (let i = 0; i < notes; i++) { const n = hz(SCALE[Math.floor(Math.random() * SCALE.length)]), at = t + ((1 + Math.floor(Math.random() * 7)) * BAR) / 8; tone(at, n, n, 2.2, 0.045, 'sine', r.music, 0.03); tone(at, n * 2.01, n * 2, 1.1, 0.012, 'sine', r.music, 0.02); tone(at + BAR / 8, n, n, 1.8, 0.015, 'sine', r.music, 0.05) }
}
