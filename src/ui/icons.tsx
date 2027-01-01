import type { Faction } from '../engine/types'
const P = {
  atras: 'M15 5l-7 7 7 7', deshacer: 'M9 7L4 12l5 5M4 12h10a6 6 0 010 12', regla: 'M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2', encajar: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  grafica: 'M3 7h18v10H3zM9 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5M15 10h3M15 14h3M6 17v3M11 17v3',
  plegar: 'M6 14l6-6 6 6', desplegar: 'M6 10l6 6 6-6',
  ayuda: 'M9 9a3 3 0 116 0c0 2-3 2.300-3 4.500M12 17v.5M12 3a9 9 0 100 18 9 9 0 000-18', rapido: 'M4 6l7 6-7 6zM13 6l7 6-7 6z', diana: 'M12 4a8 8 0 100 16 8 8 0 000-16M12 9a3 3 0 100 6 3 3 0 000-6M12 2v4M12 18v4M2 12h4M18 12h4',
  ojo: 'M2 12c4-7 16-7 20 0-4 7-16 7-20 0M12 9a3 3 0 100 6 3 3 0 000-6',
  visor: 'M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4M12 8v8M8 12h8',
  lupa: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13M15.500 15.500L21 21',
  audio: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11',
  mudo: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
  camara: 'M12 3v5M12 16v5M3 12h5M16 12h5M12 9a3 3 0 100 6 3 3 0 000-6',
  registro: 'M5 5h14M5 10h14M5 15h9M5 20h6', menu: 'M4 7h16M4 12h16M4 17h16', cerrar: 'M6 6l12 12M18 6L6 18', mas: 'M12 5v14M5 12h14', menos: 'M5 12h14',
  basura: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', aviso: 'M12 4l9 16H3zM12 10v4M12 17v.5', ok: 'M5 13l4 4L19 7', dado: 'M12 3l8 6-3 11H7L4 9zM4 9h16M12 3v6l-5 11M12 9l5 11', orden: 'M6 21V4l12 4-12 5',
  grupo: 'M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01', linea: 'M12 4h.01M12 9h.01M12 14h.01M12 19h.01', columna: 'M4 12h.01M9 12h.01M14 12h.01M19 12h.01', abajo: 'M6 9l6 6 6-6', copiar: 'M8 8h12v12H8zM4 16V4h12', reloj: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
}
export type IconName = keyof typeof P
export function Icon({ n, s = 20 }: { n: IconName; s?: number }) {
  return <svg width={s} height={s} viewBox={n === 'deshacer' ? '0 2 24 24' : '0 0 24 24'} fill="none" stroke="currentColor" strokeWidth={n === 'grupo' || n === 'linea' || n === 'columna' ? 4 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
}
const G: Record<Faction['glyph'], string> = {
  muro: 'M5 12h38v10H5zM5 22h38v10H5zM5 32h38v8H5zM18 12v10M31 12v10M12 22v10M25 22v10M37 22v10M18 32v8M31 32v8',
  vela: 'M23 6v28M23 6c12 7 16 16 16 25H23M23 12c-7 5-11 12-12 19h12M7 37h34l-5 6H12z',
  coral: 'M24 44V22M24 30c-9 0-12-5-12-13M24 26c8 0 12-4 12-11M24 22c0-6-3-8-3-15M12 24c-4 0-6-3-6-7M36 21c4 0 6-2 6-6M17 13V8M31 17V9',
  ancla: 'M24 14v29M24 14a4.500 4.500 0 100-9 4.500 4.500 0 000 9M15 20h18M8 29c1 9 8 14 16 14s15-5 16-14M8 29l-3 5M8 29l5 4M40 29l3 5M40 29l-5 4',
  faro: 'M18 20h12l4 23H14zM16 20h16M19 20v-9h10v9M17 11h14l-7-6zM8 8l6 4M40 8l-6 4M6 17h7M42 17h-7M17 30h14',
  meridiano: 'M24 6a18 18 0 100 36 18 18 0 000-36M24 2v44M24 6c-9 8-9 28 0 36M24 6c9 8 9 28 0 36M6 24h36',
  rosa: 'M24 4l5 15 15 5-15 5-5 15-5-15-15-5 15-5zM24 4v40M4 24h40',
}
export function Glyph({ g, s = 48 }: { g: Faction['glyph']; s?: number }) {
  return <svg width={s} height={s} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={G[g]} /></svg>
}
