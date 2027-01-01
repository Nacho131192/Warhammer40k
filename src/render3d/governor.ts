/** Mantiene la fluidez: decide la resolución interna y el recorte de geometría a partir de lo que tarda la GPU. Sin Three.js. */
export interface Load { /** Resolución interna, de 0,55 a 1. */ res: number; /** Parte del presupuesto de triángulos, de 0,3 a 1. */ relief: number }
export const MIN_RES = 0.55, MIN_RELIEF = 0.3
/** Por encima de esto no se llega a unos 30 fotogramas por segundo. */
export const SLOW_MS = 33
const STEP = 0.15
/** Siguiente ajuste, o el mismo objeto si no hay que tocar nada. Solo sube si el coste previsto deja margen, para no oscilar. */
export function govern(l: Load, gpuMs: number): Load {
  if (gpuMs > SLOW_MS) {
    if (l.res > MIN_RES) return { ...l, res: Math.max(MIN_RES, +(l.res - STEP).toFixed(2)) }
    return l.relief > MIN_RELIEF ? { ...l, relief: Math.max(MIN_RELIEF, l.relief * 0.75) } : l
  }
  if (l.relief < 1) return gpuMs < SLOW_MS * 0.55 ? { ...l, relief: Math.min(1, l.relief / 0.75) } : l
  if (l.res < 1) { const res = Math.min(1, +(l.res + STEP).toFixed(2)); return gpuMs * (res / l.res) ** 2 < SLOW_MS * 0.8 ? { ...l, res } : l }
  return l
}
/** Cronómetro de la GPU. Si el navegador no lo ofrece, `ms` se queda en null y se usa el ritmo de fotogramas. */
export class GpuTimer {
  ms: number | null = null
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private q: WebGLQuery | null = null; private open = false; private n = 0; private bag: number[] = []
  constructor(private gl: WebGL2RenderingContext) { this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') }
  get ok() { return !!this.ext }
  begin() { if (!this.ext || this.q || this.n++ % 4) return; this.q = this.gl.createQuery(); if (this.q) { this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.q); this.open = true } }
  end() { if (this.open) { this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT); this.open = false } }
  /** Devuelve la mediana de cinco medidas nuevas, o null si aún no las hay. */
  poll(): number | null {
    const { gl, q, ext } = this; if (!q || !ext || this.open || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return null
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.bag.push((gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6)
    gl.deleteQuery(q); this.q = null
    if (this.bag.length < 5) return null
    this.ms = this.bag.sort((a, b) => a - b)[2]; this.bag = []; return this.ms
  }
  reset() { this.bag = [] }
  dispose() { if (this.q) this.gl.deleteQuery(this.q); this.q = null }
}
