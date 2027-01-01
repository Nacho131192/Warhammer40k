/** Perfiles de calidad. Aparte del tablero para que la interfaz pueda mostrarlos sin descargar Three.js. */
export type Quality = 'bajo' | 'medio' | 'alto' | 'ultra' | 'maximo'
/** ss: sobremuestreo; mpx: tope de megapíxeles por fotograma; lod: nivel más fino permitido; lodPx: píxeles por pulgada desde los que se usa cada nivel; tris: triángulos para todas las miniaturas; meshMB: memoria de mallas a partir de la que se sueltan las de máximo detalle; stream: carga progresiva del nivel ultra. */
export const TIERS = {
  bajo: { tris: 160_000, meshMB: 60, stream: false, poses: 1, dpr: 1, ss: 1, mpx: 2.5, shadow: 0, detail: 0.6, tex: 12, env: false, micro: false, hd: false, post: false, ao: 0, bits: 120, lod: 2, lodPx: [999, 60, 26], dust: 0, smoke: 0, dice: 6 },
  medio: { tris: 420_000, meshMB: 110, stream: false, poses: 1, dpr: 1.5, ss: 1, mpx: 4, shadow: 1536, detail: 0.85, tex: 18, env: true, micro: false, hd: false, post: false, ao: 0, bits: 220, lod: 1, lodPx: [999, 46, 17], dust: 140, smoke: 60, dice: 10 },
  alto: { tris: 1_200_000, meshMB: 220, stream: true, poses: 2, dpr: 1.75, ss: 1, mpx: 7, shadow: 2560, detail: 1, tex: 26, env: true, micro: true, hd: false, post: true, ao: 0, bits: 360, lod: 0, lodPx: [150, 34, 13], dust: 300, smoke: 110, dice: 14 },
  ultra: { tris: 3_000_000, meshMB: 420, stream: true, poses: 3, dpr: 2, ss: 1, mpx: 9, shadow: 4096, detail: 1.4, tex: 32, env: true, micro: true, hd: true, post: true, ao: 9, bits: 480, lod: 0, lodPx: [92, 22, 9], dust: 560, smoke: 170, dice: 14 },
  maximo: { tris: 7_000_000, meshMB: 800, stream: true, poses: 3, dpr: 3, ss: 1.5, mpx: 14, shadow: 8192, detail: 1.8, tex: 44, env: true, micro: true, hd: true, post: true, ao: 14, bits: 640, lod: 0, lodPx: [58, 14, 6], dust: 800, smoke: 220, dice: 14 },
} as const
