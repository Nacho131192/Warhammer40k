import type { VisionField } from '../engine/vision'
const cache = new WeakMap<VisionField, { n: number; cv: HTMLCanvasElement }>()
const RGBA = [[5, 10, 14, 158], [232, 160, 32, 62], [120, 240, 210, 30]]
/** Pinta el campo de visión en pulgadas. Se guarda en un lienzo pequeño y se amplía con suavizado. */
export function paintVision(g: CanvasRenderingContext2D, f: VisionField, stamp = 1) {
  let c = cache.get(f)
  if (!c || c.n !== stamp) {
    const cv = c?.cv ?? document.createElement('canvas'); cv.width = f.cols; cv.height = f.rows
    const x = cv.getContext('2d')!, d = x.createImageData(f.cols, f.rows)
    for (let i = 0; i < f.data.length; i++) d.data.set(RGBA[f.data[i]], i * 4)
    x.putImageData(d, 0, 0); cache.set(f, (c = { n: stamp, cv }))
  }
  const old = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c.cv, 0, 0, f.cols, f.rows, 0, 0, f.cols * f.cell, f.rows * f.cell); g.imageSmoothingEnabled = old
}
