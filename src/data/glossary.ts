import type { AbilityKey, WeaponTraitKey } from '../engine/types'

const v = (n?: number) => n ?? 1
export const TRAIT_TEXT: Record<WeaponTraitKey, { name: string; text: (n?: number) => string }> = {
  rafaga: { name: 'Ráfaga', text: n => `+${v(n)} ataque por figura a la mitad del alcance o menos.` },
  explosiva: { name: 'Explosiva', text: () => '+1 ataque por cada cinco figuras del objetivo.' },
  pesada: { name: 'Pesada', text: () => '+1 a impactar si la unidad mantuvo la posición.' },
  asalto: { name: 'Asalto', text: () => 'Puede dispararse después de correr.' },
  perforante: { name: 'Perforante', text: () => 'Un 10 al impactar suma 4 a la penetración.' },
  demoledora: { name: 'Demoledora', text: () => '+2 de penetración contra colosos.' },
  abrasadora: { name: 'Abrasadora', text: () => 'Impacta siempre e ignora la cobertura.' },
  indirecta: { name: 'Indirecta', text: () => 'Dispara sin línea de visión, con −2 a impactar. Si el objetivo tiene cobertura propia, también cuenta.' },
  supresora: { name: 'Supresora', text: () => 'Si impacta, causa 1 de presión adicional.' },
  acoplada: { name: 'Acoplada', text: () => 'Repite los impactos fallidos una vez.' },
  drenante: { name: 'Drenante', text: () => 'Si causa daño, la unidad recupera 1 de aguante.' },
}
export const ABILITY_TEXT: Record<AbilityKey, { name: string; text: (n?: number) => string }> = {
  anfibio: { name: 'Anfibia', text: () => 'Ignora los canales y la marea.' },
  volador: { name: 'Voladora', text: () => 'Se mueve por encima del terreno y de las figuras enemigas.' },
  sigiloso: { name: 'Sigilosa', text: () => 'No se le puede disparar a más de 12″.' },
  emboscada: { name: 'Emboscada', text: () => 'Despliega en cualquier punto a más de 9″ del enemigo.' },
  inquebrantable: { name: 'Inquebrantable', text: () => 'Recibe la mitad de presión de cualquier origen, redondeando hacia abajo.' },
  regenera: { name: 'Regenera', text: n => `Recupera ${v(n)} de aguante al empezar cada ronda.` },
  guia: { name: 'Guía', text: () => '+1 a impactar al disparar para las unidades propias a 6″.' },
  azote: { name: 'Azote', text: () => '+1 de penetración en choque para las unidades propias a 6″.' },
  sereno: { name: 'Serena', text: () => 'Las unidades propias a 6″ se quitan 1 de presión más por ronda.' },
  medico: { name: 'Curandera', text: () => 'Las unidades propias a 6″ recuperan 1 de aguante por ronda.' },
  embestida: { name: 'Embestida', text: n => `Al cargar, ${v(n)} golpes automáticos de penetración 6.` },
  parapeto: { name: 'Parapeto', text: () => 'Cuenta como a cubierto si mantuvo la posición.' },
  deflagra: { name: 'Deflagra', text: () => 'Al ser destruida, causa d5 de daño a cada unidad a 6″.' },
  veloz: { name: 'Veloz', text: () => 'Puede disparar después de correr.' },
}
export const TERRAIN_TEXT = {
  roca: { name: 'Roca', text: 'Corta la visión y el paso. Solo las voladoras la cruzan, y nadie termina encima.' },
  pecio: { name: 'Pecio', text: 'No se ve a través. Dentro hay cobertura. Moverse cuesta 1,5 veces más; los colosos no entran.' },
  coral: { name: 'Coral', text: 'Da cobertura a lo que hay dentro o detrás. Moverse cuesta 1,5 veces más.' },
  espigon: { name: 'Espigón', text: 'Da cobertura a quien está detrás. Quien se pega a él dispara por encima. Cruzarlo cuesta el doble.' },
  canal: { name: 'Canal', text: 'Seco con marea baja. Moverse cuesta el doble con marea media y el triple con pleamar, que además da 2 de presión a quien empiece la ronda dentro.' },
} as const
export const TIDE_NAME = ['Marea baja', 'Marea media', 'Pleamar'] as const
export const TAG_NAME = { lider: 'Líder', infanteria: 'Infantería', montada: 'Montada', coloso: 'Coloso' } as const
export const PHASES = [
  { id: 'maniobra', name: 'Maniobra', hint: 'Mueve cada unidad una vez' },
  { id: 'fuego', name: 'Fuego', hint: 'Dispara con cada unidad una vez' },
  { id: 'choque', name: 'Choque', hint: 'Carga y lucha cuerpo a cuerpo' },
] as const

export const RULES: { id: string; title: string; body: string[] }[] = [
  { id: 'objetivo', title: 'Cómo se gana', body: ['La partida dura cinco rondas. Gana quien suma más puntos de victoria (PV), o quien deja al rival sin unidades.', 'Los PV salen de controlar fuentes al final de cada ronda y de cumplir los dos encargos que eliges antes de empezar. Cada encargo da 12 PV como máximo.', 'Controla una fuente quien suma más presencia a 3″ de ella. Las unidades quebradas no cuentan.'] },
  { id: 'ronda', title: 'La ronda', body: ['Cada ronda tiene tres fases: Maniobra, Fuego y Choque. Dentro de cada una, los jugadores activan una unidad cada vez, por turnos.', 'Desde la segunda ronda, tiene la iniciativa quien va perdiendo. En caso de empate, cambia de manos.', 'Al empezar la ronda ganas 2 puntos de mando (PM), y 1 más si conservas algún líder. Puedes guardar hasta 6.'] },
  { id: 'maniobra', title: 'Maniobra', body: ['Se mide desde la figura guía. El resto termina en formación a su alrededor, a 2″ o menos de un compañero.', 'Avanzar usa el movimiento de la unidad. Correr añade 4″, pero esa ronda no podrá disparar ni cargar, salvo reglas propias.', 'Nadie termina a 1″ o menos de un enemigo si no es cargando.', 'Una unidad trabada puede retirarse: gana 1 de presión y esa ronda no dispara ni carga.', 'Mantener la posición activa las armas pesadas, los parapetos y algunos rasgos.'] },
  { id: 'reservas', title: 'Reservas', body: ['Durante el despliegue puedes dejar en reserva hasta la mitad de tus unidades.', 'Entran en la fase de Maniobra de las rondas 2 y 3, a 6″ de tu borde o de los laterales de tu mitad, y a más de 9″ del enemigo. Las unidades con Emboscada entran por cualquier punto a más de 9″.', 'La ronda en que entran pueden disparar, pero no cargar. Lo que siga fuera al acabar la ronda 3 se pierde y cuenta como destruido.'] },
  { id: 'fuego', title: 'Fuego', body: ['Cada figura dispara si el objetivo está a la vista y a su alcance.', 'Impacto: 1d10 por ataque, igual o mayor que la puntería. La cobertura resta 1. El 1 siempre falla y el 10 siempre acierta. Los modificadores se suman hasta un máximo de +2 y un mínimo de −3.', 'Penetración: 1d10 más la penetración del arma, igual o mayor que el blindaje. También aquí el 1 falla y el 10 acierta.', 'El daño se aplica primero a la figura herida. Lo que sobra al eliminar una figura se pierde.', 'Una unidad con varias armas puede repartir el fuego: elige qué armas disparan a cada objetivo antes de pasar la activación.', 'No se dispara desde un combate ni contra unidades trabadas.'] },
  { id: 'choque', title: 'Choque', body: ['Puedes cargar contra un enemigo a 12″ o menos. Llegas si 3 más 1d10 iguala la distancia del camino. Si no llegas, la unidad no se mueve.', 'Luchan las figuras a 2″ de un enemigo. Primero golpea quien se activa; después responde el rival, si no ha luchado ya en esta fase.', 'Una unidad que ya respondió no puede activarse: atacar en grupo agota al defensor.'] },
  { id: 'presion', title: 'Presión', body: ['Una unidad gana 1 de presión cada vez que un ataque la impacta, y 1 más si ese ataque elimina una cuarta parte de sus figuras iniciales.', 'Con presión igual o mayor que su temple, queda quebrada: −1 a impactar, no corre, no carga, no controla fuentes y no cuenta para los encargos.', 'Al empezar la ronda, cada unidad se quita 1 de presión, o 2 si saca 6 o más en 1d10.'] },
  { id: 'marea', title: 'La marea', body: ['Cada escenario tiene su tabla de mareas, visible desde el principio. La marea solo cambia los canales.', 'Con marea media, moverse por un canal cuesta el doble. Con pleamar cuesta el triple, y quien empieza la ronda dentro gana 2 de presión.', 'Mira siempre la ronda siguiente antes de terminar un movimiento en el agua.'] },
  { id: 'ordenes', title: 'Órdenes', body: ['Se pagan con puntos de mando durante tu activación, sobre una unidad que aún no haya actuado en la fase, tenga o no objetivos. Cada unidad recibe una como máximo por ronda.', 'La alerta es la única que termina la activación: la unidad espera y dispara cuando el enemigo se acerca.'] },
]
