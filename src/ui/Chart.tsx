import { useEffect, useRef } from 'react'
import { isoSegments, relief } from '../render/contours'
import { useStore } from './hooks'

const COLS = 200, ROWS = 125
/** Carta batimétrica viva: el nivel del mar sube y baja, y la costa cambia con él. */
export function Chart() {
  const ref = useRef<HTMLCanvasElement>(null), st = useStore()
  const motion = st.settings.motion
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!
    const v = new Float32Array((COLS + 1) * (ROWS + 1))
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) v[j * (COLS + 1) + i] = relief(i / 27 + 3.4, j / 27 + 1.2, 41)
    const get = (i: number, j: number) => v[j * (COLS + 1) + i]
    const lines = (l: number) => { const p = new Path2D(); for (const [a, b] of isoSegments(get, COLS + 1, ROWS + 1, l, 1)) { p.moveTo(a.x, a.y); p.lineTo(b.x, b.y) } return p }
    const contours = Array.from({ length: 13 }, (_, i) => ({ l: 0.22 + i * 0.045, p: lines(0.22 + i * 0.045) }))
    const img = document.createElement('canvas'); img.width = COLS * 3; img.height = ROWS * 3
    const ig = img.getContext('2d')!, data = ig.createImageData(img.width, img.height), hi = new Float32Array(img.width * img.height)
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) hi[y * img.width + x] = relief(x / 81 + 3.4, y / 81 + 1.2, 41)
    const water = [[104, 172, 204], [143, 200, 221], [184, 221, 232], [214, 236, 240]], dry = [[190, 211, 160], [208, 221, 175], [236, 217, 160]]
    let raf = 0, last = 0
    const draw = (t: number) => {
      const sea = 0.475 + 0.085 * Math.sin(t / 7000 - 0.6)
      for (let k = 0; k < hi.length; k++) {
        const d = hi[k] - sea
        const c = d < 0 ? water[Math.max(0, 3 - Math.floor(-d / 0.055))] : dry[Math.min(2, Math.floor(d / 0.1))]
        data.data[k * 4] = c[0]; data.data[k * 4 + 1] = c[1]; data.data[k * 4 + 2] = c[2]; data.data[k * 4 + 3] = 255
      }
      ig.putImageData(data, 0, 0)
      const w = cv.width, h = cv.height, s = Math.max(w / COLS, h / ROWS)
      g.setTransform(s, 0, 0, s, (w - COLS * s) / 2, (h - ROWS * s) / 2)
      g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, COLS, ROWS)
      g.lineWidth = 1.1 * devicePixelRatio / s
      for (const c of contours) { g.strokeStyle = c.l < sea ? 'rgba(17,79,148,.4)' : 'rgba(76,92,44,.42)'; g.stroke(c.p) }
      g.strokeStyle = '#14303b'; g.lineWidth = 2.4 * devicePixelRatio / s; g.lineCap = 'round'; g.stroke(lines(sea))
    }
    const size = () => { cv.width = cv.clientWidth * devicePixelRatio; cv.height = cv.clientHeight * devicePixelRatio; draw(last) }
    const loop = (t: number) => { if (t - last > 60) { last = t; draw(t) } raf = requestAnimationFrame(loop) }
    const ro = new ResizeObserver(size); ro.observe(cv); size()
    if (motion) raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [motion])
  return <canvas ref={ref} className="chart" aria-hidden="true" />
}
