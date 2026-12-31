/**
 * Equivalencias TEMPORALES con Warhammer 40.000, solo como comparación para orientarse.
 * Bajamar es un juego distinto, sin relación con Games Workshop. Para retirarlas del todo:
 * borra este archivo, su uso en src/app/storage.ts y el ajuste «equivalencias».
 */
import type { Faction } from '../engine/types'
import { ABILITY_TEXT, PHASES, RULES, TAG_NAME, TERRAIN_TEXT, TRAIT_TEXT } from './glossary'
import { COMMON_ORDERS, MANDATES } from './orders'

type Names = Record<string, string>
interface Eq { name: string; trait: string; doctrines: Names; orders: Names; units: Names; weapons: Names }
const FACTION: Record<string, Eq> = {
  dique: { name: 'Astra Militarum / Votann', trait: 'regla de ejército', doctrines: { avanzada: 'destacamento de tiro', relevo: 'destacamento de moral' }, orders: { apuntalar: 'estratagema defensiva', barrena: 'estratagema de tiro' },
    units: { capataz: 'Comandante Cadiano', aparejadora: 'médica de mando', cuadrilla: 'Tropas de Choque Cadianas', escuderos: 'Hearthkyn / Ogretes con escudo', buzos: 'Ratlings o Scions infiltrados', morteros: 'equipo de morteros', grua: 'Sentinel pesado', tuneladora: 'Baneblade / Land Fortress' },
    weapons: { remachadora: 'fusil láser', percutor: 'bólter', arpon: 'cañón láser', soplete: 'lanzallamas', mortero: 'mortero', bombarda: 'cañón de batalla', taladro_largo: 'cañón Vanquisher', pistola_jefe: 'pistola bólter', llave: 'arma cuerpo a cuerpo', maza: 'martillo de trueno', escudo: 'golpe de escudo', pinza: 'garra de potencia' } },
  sal: { name: 'Aeldari / Drukhari', trait: 'regla de ejército', doctrines: { blanca: 'destacamento de sigilo', filo: 'destacamento de asalto' }, orders: { torbellino: 'estratagema de combate', racha: 'estratagema de movimiento' },
    units: { matriarca: 'Autarca', vigia: 'Exploradora en solitario', segadoras: 'Guardianes de asalto / Cabalitas', danzantes: 'Banshees Aullantes', tiradoras: 'Exploradores con rifle largo', patinadoras: 'Motojets', cometas: 'Halcones Cazadores', yate: 'Raider / Vyper' },
    weapons: { honda: 'pistola shuriken', carabina: 'catapulta shuriken', lanzasal: 'lanzallamas', fusil_largo: 'rifle largo', venablo: 'lanza láser', balista: 'lanza brillante', hoz: 'arma cuerpo a cuerpo', guadana: 'espada de energía', sable: 'espada estelar', patin: 'cuchillas de motojet', ariete: 'ariete' } },
  coro: { name: 'Tiránidos', trait: 'regla de ejército', doctrines: { crecida: 'destacamento de avance', espora: 'destacamento de sombra' }, orders: { brote: 'estratagema de curación', coraza: 'estratagema defensiva' },
    units: { cantor: 'Neurotirano', madre: 'Tervigón pequeño', marea_garras: 'Termagantes / Hormagantes', nacarados: 'Guerreros Tiránidos', agujas: 'Guardia de Colmena', rayas: 'Gárgolas', kelpo: 'Exocrino', antigua: 'Tirano / Carnifex enorme' },
    weapons: { puas: 'perforacarne', tinta: 'escupeveneno', aguja: 'cañón empalador', resonancia: 'grito psíquico', geiser: 'cañón de bioplasma', garra: 'garras afiladas', quela: 'garras desgarradoras', tentaculo: 'látigo orgánico', mandibula: 'garras aplastantes' } },
  flota: { name: 'Caballeros Imperiales / Astra Militarum', trait: 'regla de ejército', doctrines: { zafarrancho: 'destacamento móvil', cascos: 'destacamento blindado' }, orders: { todoavante: 'estratagema de movimiento', salva: 'estratagema de tiro' },
    units: { almirante: 'oficial de alto mando', contramaestre: 'Comisario', marineria: 'infantería básica', abordaje: 'Kasrkin de asalto', chalupa: 'Sentinels ligeros', corbeta: 'Armiger', bombardera: 'Basilisk', acorazado: 'Caballero Imperial' },
    weapons: { mosqueton: 'fusil láser', trabuco: 'escopeta', torpedo: 'lanzamisiles', multiple: 'bólter pesado', canon_naval: 'autocañón', obus: 'cañón Estremecedor', pistola_oficial: 'pistola láser', bayoneta: 'bayoneta', hacha: 'hacha de energía', espada: 'espada de energía', ancla: 'espada sierra segadora', pata: 'pies titánicos' } },
  faro: { name: 'Marines Espaciales / Custodes', trait: 'regla de ejército', doctrines: { romeria: 'destacamento de asalto', cristal: 'destacamento defensivo' }, orders: { destello: 'estratagema de puntería', juramento: 'estratagema defensiva' },
    units: { farera: 'Capitán', vidriero: 'Apotecario', vigilantes: 'Intercessors', alabarderos: 'Bladeguard / Guardia Custodia', atalayas: 'Eliminators', zancudos: 'Outriders', campanario: 'Dreadnought', gran_faro: 'Redemptor / Repulsor' },
    weapons: { linterna: 'rifle bólter', lente: 'cañón de fusión', haz: 'rifle láser de precisión', candil: 'pistola bólter', tanido: 'lanzallamas pesado', haz_mayor: 'cañón láser pesado', baston: 'arma cuerpo a cuerpo', alabarda: 'lanza guardiana', garfio: 'espada sierra', zancada: 'puño de Dreadnought' } },
  meridiano: { name: "Imperio T'au", trait: 'regla de ejército', doctrines: { deriva: 'destacamento móvil', espejismo: 'destacamento de sigilo' }, orders: { parabola: 'estratagema de tiro', repliegue: 'estratagema de movimiento' },
    units: { agrimensora: 'Comandante', contable: 'Etéreo', medidores: 'Guerreros del Fuego', jaloneros: 'Rastreadores / Stealth', plomadas: 'Broadsides', astrolabios: 'drones', falua: 'Hammerhead / Piraña', teodolito: 'Riptide' },
    weapons: { nivel: 'rifle de pulsos', prisma: 'fusil acelerador', cinta: 'carabina de pulsos', espejuelo: 'carabina de dron', plomo: 'acelerador pesado', bateria: 'cañón de iones', cenital: 'cañón acelerador pesado', jalon: 'arma cuerpo a cuerpo', compas: 'arma cuerpo a cuerpo', pata: 'pisotón' } },
}
const TERMS = {
  trait: { rafaga: 'Fuego Rápido', explosiva: 'Área', pesada: 'Pesada', asalto: 'Asalto', perforante: 'Impactos Letales', demoledora: 'Anti-vehículo / Fusión', abrasadora: 'Torrente', indirecta: 'Fuego Indirecto', supresora: 'supresión', acoplada: 'Acoplada', drenante: 'robo de vida' } as Names,
  ability: { anfibio: 'ignora terreno acuático', volador: 'Vuelo', sigiloso: 'Agente Solitario', emboscada: 'Infiltradores', inquebrantable: 'moral de acero', regenera: 'reanimación', guia: 'aura de Capitán', azote: 'aura de combate', sereno: 'aura de moral', medico: 'Apotecario', embestida: 'impacto de carga', parapeto: 'escudo de tormenta', deflagra: 'Muerte Explosiva', veloz: 'avanzar y disparar' } as Names,
  terrain: { roca: 'terreno impasable', pecio: 'ruinas', coral: 'bosque', espigon: 'barricada', canal: 'terreno difícil' } as Names,
  tag: { lider: 'Personaje', infanteria: 'Infantería', montada: 'Montada / Motos', coloso: 'Vehículo o Monstruo' } as Names,
  phase: { maniobra: 'Movimiento', fuego: 'Disparo', choque: 'Carga y Combate' } as Names,
  order: { dientes: 'Valor Insano', lectura: 'Repetición de Mando', alerta: 'Fuego Defensivo', esfuerzo: 'repetir carga', tierra: 'Cuerpo a Tierra' } as Names,
  mandate: { caza: 'No Prisioneros', capitan: 'Asesinato', sondeo: 'Enfrentar en Todos los Frentes', baluarte: 'Asegurar Terreno', incursion: 'Tras las Líneas Enemigas', colosos: 'Derribarlos' } as Names,
  rule: { objetivo: 'misión primaria y objetivos', ronda: 'ronda de batalla', reservas: 'Reservas Estratégicas', maniobra: 'fase de Movimiento', fuego: 'fase de Disparo', choque: 'fases de Carga y Combate', presion: 'Acobardamiento', marea: 'regla propia de Bajamar', ordenes: 'Estratagemas' } as Names,
}
/** Palabras sueltas de la interfaz. */
export const WORD: Names = { PM: 'CP', PV: 'VP', Encargos: 'secundarias', Fuentes: 'objetivos', Doctrina: 'destacamento', Órdenes: 'estratagemas', Presión: 'acobardamiento', Aguante: 'heridas', Mov: 'M', Bli: 'R y salvación', Agu: 'H', Tem: 'L', Pre: 'OC', Imp: 'HP', Pen: 'F y FP' }

const SEP = ' (≈ ', plus = (n: string, e?: string) => (e && e !== n ? `${n}${SEP}${e})` : n)
/** Quita la equivalencia de un nombre, para guardarlo limpio. */
export const plain = (n: string) => n.replace(/ \(≈ [^)]*\)/g, '')
let on = false
export const word = (w: string) => (on ? plus(w, WORD[w]) : w)

const cache = new WeakMap<Faction, Faction>()
/** Copia de la facción con las equivalencias en sus nombres. Todo lo que muestra un nombre lo hereda de aquí. */
export function withEquivalents(f: Faction): Faction {
  const e = FACTION[f.id]
  if (!on || !e) return f
  let g = cache.get(f)
  if (!g) cache.set(f, (g = { ...f, name: plus(f.name, e.name), trait: { ...f.trait, name: plus(f.trait.name, e.trait) }, doctrines: f.doctrines.map(d => ({ ...d, name: plus(d.name, e.doctrines[d.id]) })), orders: f.orders.map(o => ({ ...o, name: plus(o.name, e.orders[o.id]) })), units: f.units.map(u => ({ ...u, name: plus(u.name, e.units[u.id]) })), weapons: f.weapons.map(w => ({ ...w, name: plus(w.name, e.weapons[w.id]) })) }))
  return g
}
const originals = new Map<object, string>()
function rename(o: { name: string } | { title: string }, eq?: string) {
  const x = o as Record<string, string>, k = 'name' in o ? 'name' : 'title'
  if (!originals.has(o)) originals.set(o, x[k])
  x[k] = on ? plus(originals.get(o)!, eq) : originals.get(o)!
}
const TAGS = { ...TAG_NAME } as Names
/** Activa o quita las equivalencias de los términos comunes. */
export function setEquivalents(v: boolean) {
  on = v
  for (const [map, eq] of [[TRAIT_TEXT, TERMS.trait], [ABILITY_TEXT, TERMS.ability], [TERRAIN_TEXT, TERMS.terrain]] as const) for (const [k, o] of Object.entries(map)) rename(o as { name: string }, eq[k])
  for (const p of PHASES) (p as { eq?: string }).eq = on ? TERMS.phase[p.id] : undefined
  for (const o of COMMON_ORDERS) rename(o, TERMS.order[o.id]); for (const m of MANDATES) rename(m, TERMS.mandate[m.id]); for (const r of RULES) rename(r, TERMS.rule[r.id])
  for (const k of Object.keys(TAGS)) (TAG_NAME as Names)[k] = on && TERMS.tag[k] !== TAGS[k] ? plus(TAGS[k], TERMS.tag[k]) : TAGS[k]
}
export const EQUIVALENTS = { FACTION, TERMS }
