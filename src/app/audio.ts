/** Efectos breves sintetizados con WebAudio. Sin archivos. */
import { store } from './storage'
let ctx: AudioContext | null = null
function ready(): AudioContext | null {
  if (!store.settings.sound || typeof AudioContext === 'undefined') return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}
function noise(c: AudioContext, at: number, len: number, freq: number, q: number, gain: number) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain * store.settings.volume
  s.connect(f).connect(g).connect(c.destination); s.start(at)
}
function tone(c: AudioContext, at: number, f0: number, f1: number, len: number, gain: number, type: OscillatorType = 'triangle') {
  const o = c.createOscillator(), g = c.createGain()
  o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len)
  g.gain.setValueAtTime(gain * store.settings.volume, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  o.connect(g).connect(c.destination); o.start(at); o.stop(at + len)
}
export type Sound = 'tap' | 'move' | 'dice' | 'shot' | 'clash' | 'kill' | 'order' | 'round' | 'error'
export function play(s: Sound) {
  const c = ready(); if (!c) return
  const t = c.currentTime
  switch (s) {
    case 'tap': return tone(c, t, 520, 420, 0.05, 0.12)
    case 'error': return tone(c, t, 180, 120, 0.14, 0.25)
    case 'move': noise(c, t, 0.22, 420, 1, 0.35); return noise(c, t + 0.12, 0.2, 340, 1, 0.3)
    case 'dice': for (let i = 0; i < 6; i++) noise(c, t + i * 0.045 + Math.random() * 0.02, 0.04, 1900 + Math.random() * 1400, 5, 0.7); return
    case 'shot': noise(c, t, 0.25, 700, 0.6, 0.9); return tone(c, t, 150, 45, 0.2, 0.4)
    case 'clash': noise(c, t, 0.3, 3200, 9, 1); return noise(c, t + 0.08, 0.2, 2300, 8, 0.8)
    case 'kill': return tone(c, t, 220, 55, 0.4, 0.4)
    case 'order': tone(c, t, 660, 660, 0.12, 0.18); return tone(c, t + 0.1, 880, 880, 0.2, 0.18)
    case 'round': tone(c, t, 392, 392, 0.9, 0.22, 'sine'); return tone(c, t, 784, 784, 0.6, 0.08, 'sine')
  }
}
