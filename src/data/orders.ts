import type { Mandate, OrderDef } from '../engine/types'

export const COMMON_ORDERS: OrderDef[] = [
  { id: 'dientes', name: 'Apretar los dientes', cost: 1, desc: 'Elimina toda la presión de la unidad.', phases: ['maniobra', 'fuego', 'choque'], clearPressure: true },
  { id: 'lectura', name: 'Segunda lectura', cost: 1, desc: 'Repite los unos al impactar hasta el final de la ronda.', phases: ['fuego', 'choque'], effects: { rerollOnes: true } },
  { id: 'alerta', name: 'Alerta', cost: 1, desc: 'La unidad no maniobra. Dispara, con −2 a impactar, al primer enemigo que acabe un movimiento o una carga a 12″ y a la vista.', phases: ['maniobra'], alert: true },
  { id: 'esfuerzo', name: 'Último esfuerzo', cost: 1, desc: '+2″ a la distancia de carga esta ronda.', phases: ['choque'], effects: { charge: 2 } },
  { id: 'tierra', name: 'Cuerpo a tierra', cost: 1, desc: 'La unidad cuenta como a cubierto hasta el final de la ronda.', phases: ['maniobra', 'fuego'], effects: { cover: true } },
]
export const MANDATES: Mandate[] = [
  { id: 'caza', name: 'Caza mayor', desc: '2 PV por cada unidad enemiga destruida en la ronda, hasta 4.' },
  { id: 'capitan', name: 'Sin capitán', desc: '8 PV al final si no queda ningún líder enemigo.' },
  { id: 'sondeo', name: 'Sondeo', desc: 'Al acabar la ronda, 3 PV con unidades en tres cuartos del tablero, 4 PV en los cuatro. No cuenta a menos de 6″ del centro.' },
  { id: 'baluarte', name: 'Baluarte', desc: '2 PV por ronda si controlas una fuente de tu lado.' },
  { id: 'incursion', name: 'Incursión', desc: '4 PV por ronda con una unidad entera dentro de la zona de despliegue enemiga.' },
  { id: 'colosos', name: 'Desguace', desc: '4 PV por cada coloso enemigo destruido.' },
]
