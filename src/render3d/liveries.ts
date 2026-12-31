/** Esquemas de color por facción. Cada mapa cambia pinturas base; el color de bando no se toca. */
export interface Livery { id: string; name: string; map: Record<string, string> }
const base = (name: string): Livery => ({ id: 'base', name, map: {} })
export const LIVERIES: Record<string, Livery[]> = {
  dique: [base('Impermeable'), { id: 'alquitran', name: 'Brigada de alquitrán', map: { '#b5832a': '#43474a', '#c2ab7d': '#8a7d66' } }, { id: 'minio', name: 'Taller de minio', map: { '#b5832a': '#94402a' } }],
  sal: [base('Lino y óxido'), { id: 'ocaso', name: 'Tribu del ocaso', map: { '#c9bea4': '#6e4a52', '#a3472a': '#d08a3c' } }, { id: 'luto', name: 'Viudas negras', map: { '#c9bea4': '#4a4b50', '#a3472a': '#b9ad94' } }],
  coro: [base('Fosa azul'), { id: 'sangre', name: 'Fosa roja', map: { '#246f70': '#7a2f3a', '#123b45': '#3a1620', '#c9614b': '#d9a441' } }, { id: 'ceniza', name: 'Coral muerto', map: { '#246f70': '#7d8076', '#123b45': '#3c403c', '#c9614b': '#8a6a7c' } }],
  flota: [base('Gris de guerra'), { id: 'negra', name: 'Escuadra negra', map: { '#5d6a72': '#34383d', '#2b3b4e': '#1f2226' } }, { id: 'arsenal', name: 'Arsenal verde', map: { '#5d6a72': '#59634c', '#2b3b4e': '#3a4432' } }],
  faro: [base('Cardenillo y hueso'), { id: 'brea', name: 'Faro apagado', map: { '#d3c8ae': '#3a3d40', '#4d8a78': '#8a6a35' } }, { id: 'coral', name: 'Costa roja', map: { '#4d8a78': '#a04a34', '#43324a': '#2c3a44' } }],
  meridiano: [base('Porcelana y ciruela'), { id: 'cobalto', name: 'Sección cobalto', map: { '#5e3d6b': '#28518c' } }, { id: 'pizarra', name: 'Turno de noche', map: { '#dfe0da': '#474e55', '#5e3d6b': '#b8893a' } }],
}
export const liveryMap = (faction: string, id?: string) => LIVERIES[faction]?.find(l => l.id === id)?.map ?? {}
