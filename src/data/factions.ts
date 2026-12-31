/** Las cuatro potencias de Bajamar. Contenido original; todo es dato, sin lógica. */
import type { Faction } from '../engine/types'
import { ab, blade, gun } from './build'

const dique: Faction = {
  id: 'dique', name: 'Compañía del Dique', glyph: 'muro', motto: 'Lo que se levanta, se defiende.',
  blurb: 'Obreros, buzos y artilleros que cobran por mantener seco el fondo del mar. Donde plantan un muro, nace una ciudad.',
  style: 'Línea sólida. Mejor cuanto menos se mueve.',
  trait: { name: 'Muro firme', desc: 'Las unidades que mantienen la posición en Maniobra ganan +1 de blindaje esa ronda.', passives: [{ when: 'quieta', effects: { armor: 1 } }] },
  doctrines: [
    { id: 'avanzada', name: 'Obra avanzada', desc: '+1 a impactar al disparar desde una fuente (3″).', passives: [{ when: 'enFuente', effects: { aim: 1 } }] },
    { id: 'relevo', name: 'Turno de relevo', desc: 'Todas las unidades se quitan 1 de presión más por ronda y ganan +1″ de movimiento.', passives: [{ when: 'siempre', effects: { rally: 1, move: 1 } }] },
  ],
  orders: [
    { id: 'apuntalar', name: 'Apuntalar', cost: 1, desc: '+2 de blindaje hasta el final de la ronda.', phases: ['maniobra', 'fuego', 'choque'], effects: { armor: 2 } },
    { id: 'barrena', name: 'Munición de barrena', cost: 2, desc: '+2 de penetración al disparar esta ronda.', phases: ['fuego'], effects: { pen: 2 } },
  ],
  weapons: [
    gun('remachadora', 'Remachadora', 24, 2, 5, 4, 1),
    gun('percutor', 'Percutor doble', 18, 3, 5, 5, 1, ['rafaga', 1]),
    gun('arpon', 'Arpón de obra', 36, 1, 5, 9, 'd5+1', 'pesada', 'demoledora'),
    gun('soplete', 'Soplete', 12, 'd5', 2, 5, 1, 'abrasadora'),
    gun('mortero', 'Mortero de grava', 48, 'd5+1', 5, 4, 1, 'indirecta', 'explosiva', 'supresora'),
    gun('bombarda', 'Bombarda de dique', 36, 'd5+2', 4, 7, 2, 'explosiva', 'pesada'),
    gun('taladro_largo', 'Cañón de testigos', 48, 2, 4, 10, 'd5+2', 'pesada', 'demoledora'),
    gun('pistola_jefe', 'Clavadora de capataz', 12, 3, 3, 6, 1, 'asalto'),
    blade('llave', 'Llaves y palancas', 1, 6, 4, 1),
    blade('maza', 'Maza hidráulica', 3, 4, 8, 2),
    blade('escudo', 'Canto de escudo', 2, 5, 5, 1),
    blade('pinza', 'Pinza de carga', 4, 5, 9, 3),
  ],
  units: [
    { id: 'capataz', name: 'Capataz de Obra', tag: 'lider', blurb: 'Lleva el plano, el silbato y la última palabra.', move: 6, armor: 11, hp: 5, temple: 6, presence: 1, radius: 0.7, weapons: ['pistola_jefe', 'maza'], abilities: ab('guia'), sizes: [{ count: 1, points: 75 }], options: [] },
    { id: 'aparejadora', name: 'Aparejadora', tag: 'lider', blurb: 'Reparte vendas, café y calma.', move: 6, armor: 10, hp: 4, temple: 6, presence: 1, radius: 0.7, weapons: ['pistola_jefe', 'llave'], abilities: ab('medico', 'sereno'), sizes: [{ count: 1, points: 60 }], options: [] },
    { id: 'cuadrilla', name: 'Cuadrilla de Remachadores', tag: 'infanteria', blurb: 'La base de la Compañía: diez pares de manos y buena puntería.', move: 6, armor: 9, hp: 1, temple: 4, presence: 2, radius: 0.55, weapons: ['remachadora', 'llave'], abilities: [], sizes: [{ count: 10, points: 95 }, { count: 20, points: 180 }],
      options: [{ id: 'arpon', name: 'Arpones de obra', points: 20, weapons: ['arpon', 'llave'], perFive: 1, replaces: true }, { id: 'soplete', name: 'Sopletes', points: 15, weapons: ['soplete', 'llave'], perFive: 1, replaces: true }] },
    { id: 'escuderos', name: 'Escuderos de Compuerta', tag: 'infanteria', blurb: 'Avanzan tras puertas de esclusa arrancadas de sus goznes.', move: 5, armor: 12, hp: 2, temple: 5, presence: 2, radius: 0.6, weapons: ['percutor', 'escudo'], abilities: ab('parapeto'), sizes: [{ count: 5, points: 100 }, { count: 10, points: 195 }], options: [{ id: 'maza', name: 'Mazas hidráulicas', points: 20, weapons: ['maza'], perFive: 2, replaces: true }] },
    { id: 'buzos', name: 'Buzos de Campana', tag: 'infanteria', blurb: 'Salen del agua cuando ya nadie los espera.', move: 6, armor: 10, hp: 2, temple: 5, presence: 1, radius: 0.55, weapons: ['percutor', 'llave'], abilities: ab('anfibio', 'emboscada'), sizes: [{ count: 5, points: 85 }], options: [{ id: 'soplete', name: 'Sopletes', points: 15, weapons: ['soplete', 'llave'], perFive: 2, replaces: true }] },
    { id: 'morteros', name: 'Batería de Morteros', tag: 'infanteria', blurb: 'Lanzan escombro por encima de cualquier muro.', move: 4, armor: 9, hp: 3, temple: 4, presence: 1, radius: 0.9, weapons: ['mortero', 'llave'], abilities: [], sizes: [{ count: 3, points: 115 }], options: [] },
    { id: 'grua', name: 'Grúa Andante', tag: 'coloso', blurb: 'Coloca bloques. O los deja caer.', move: 8, armor: 14, hp: 10, temple: 6, presence: 3, radius: 1.6, weapons: ['bombarda', 'pinza'], abilities: ab('deflagra'), sizes: [{ count: 1, points: 160 }], options: [{ id: 'testigos', name: 'Cañón de testigos', points: 15, weapons: ['taladro_largo', 'pinza'], replaces: true }] },
    { id: 'tuneladora', name: 'Tuneladora «Paciencia»', tag: 'coloso', blurb: 'Cuarenta toneladas y ninguna prisa.', move: 6, armor: 16, hp: 16, temple: 8, presence: 4, radius: 2.1, weapons: ['taladro_largo', 'percutor', 'percutor', 'pinza'], abilities: ab('inquebrantable', 'deflagra', ['embestida', 4]), sizes: [{ count: 1, points: 245 }], options: [] },
  ],
}

const sal: Faction = {
  id: 'sal', name: 'Hijas de la Sal', glyph: 'vela', motto: 'Llegar antes. Irse antes.',
  blurb: 'Nómadas de la llanura blanca. Corren con velas y patines sobre la costra de sal y no duermen dos noches en el mismo sitio.',
  style: 'Velocidad y carga. Frágil si la atrapan.',
  trait: { name: 'Viento a favor', desc: '+2″ al correr y +1″ a la distancia de carga. La unidad que corre cuenta como a cubierto esa ronda.', passives: [{ when: 'siempre', effects: { run: 2, charge: 1 } }, { when: 'corriendo', effects: { cover: true } }] },
  doctrines: [
    { id: 'blanca', name: 'Tormenta blanca', desc: 'A más de 18″, la unidad siempre está a cubierto.', passives: [{ when: 'siempre', effects: { farCover: true } }] },
    { id: 'filo', name: 'Filo de sal', desc: '+1 a la penetración de choque en la ronda en que carga.', passives: [{ when: 'cargando', effects: { meleePen: 1 } }] },
  ],
  orders: [
    { id: 'torbellino', name: 'Torbellino', cost: 1, desc: '+1 ataque de choque por figura esta ronda.', phases: ['choque'], effects: { meleeAttacks: 1 } },
    { id: 'racha', name: 'Racha', cost: 1, desc: '+3″ de movimiento, y puede disparar aunque corra.', phases: ['maniobra'], effects: { move: 3, runAndShoot: true } },
  ],
  weapons: [
    gun('honda', 'Honda de cristal', 18, 1, 5, 4, 1, 'asalto', ['rafaga', 1]),
    gun('carabina', 'Carabina de espejo', 24, 2, 4, 4, 1, 'asalto'),
    gun('lanzasal', 'Lanzasal', 12, 'd5+1', 2, 4, 1, 'abrasadora', 'supresora'),
    gun('fusil_largo', 'Fusil de horizonte', 36, 1, 3, 7, 2, 'perforante', 'pesada'),
    gun('venablo', 'Venablo de vela', 18, 1, 4, 9, 'd5+1', 'demoledora', 'asalto'),
    gun('balista', 'Balista de quilla', 36, 2, 4, 9, 'd5+2', 'demoledora'),
    blade('hoz', 'Hoz de sal', 2, 4, 5, 1),
    blade('guadana', 'Guadaña de viento', 3, 4, 7, 1, 'perforante'),
    blade('sable', 'Sable doble', 5, 3, 7, 2),
    blade('patin', 'Patines afilados', 2, 4, 6, 1),
    blade('ariete', 'Proa reforzada', 5, 4, 8, 2),
  ],
  units: [
    { id: 'matriarca', name: 'Matriarca del Viento', tag: 'lider', blurb: 'Lee la sal como otros leen mapas.', move: 9, armor: 10, hp: 5, temple: 6, presence: 1, radius: 0.7, weapons: ['carabina', 'sable'], abilities: ab('azote'), sizes: [{ count: 1, points: 75 }], options: [] },
    { id: 'vigia', name: 'Vigía del Espejismo', tag: 'lider', blurb: 'Está donde no miras.', move: 8, armor: 9, hp: 4, temple: 6, presence: 1, radius: 0.6, weapons: ['fusil_largo', 'hoz'], abilities: ab('sigiloso', 'guia'), sizes: [{ count: 1, points: 75 }], options: [] },
    { id: 'segadoras', name: 'Segadoras', tag: 'infanteria', blurb: 'Van a pie, pero nadie lo diría.', move: 8, armor: 9, hp: 1, temple: 4, presence: 2, radius: 0.5, weapons: ['honda', 'hoz'], abilities: [], sizes: [{ count: 10, points: 80 }, { count: 20, points: 150 }],
      options: [{ id: 'lanzasal', name: 'Lanzasales', points: 15, weapons: ['lanzasal', 'hoz'], perFive: 1, replaces: true }, { id: 'venablo', name: 'Venablos', points: 20, weapons: ['venablo', 'hoz'], perFive: 1, replaces: true }] },
    { id: 'danzantes', name: 'Danzantes de Guadaña', tag: 'infanteria', blurb: 'Cada giro abre un hueco en la línea.', move: 8, armor: 10, hp: 2, temple: 5, presence: 1, radius: 0.55, weapons: ['guadana'], abilities: ab('veloz'), sizes: [{ count: 5, points: 90 }, { count: 10, points: 175 }], options: [] },
    { id: 'tiradoras', name: 'Tiradoras de Horizonte', tag: 'infanteria', blurb: 'Un disparo, una lágrima de sal.', move: 7, armor: 9, hp: 1, temple: 4, presence: 1, radius: 0.5, weapons: ['fusil_largo'], abilities: ab('sigiloso', 'emboscada'), sizes: [{ count: 5, points: 80 }], options: [] },
    { id: 'patinadoras', name: 'Patinadoras', tag: 'montada', blurb: 'Vela corta, cuchillas largas.', move: 12, armor: 10, hp: 2, temple: 4, presence: 2, radius: 0.8, weapons: ['carabina', 'patin'], abilities: ab('veloz', ['embestida', 2]), sizes: [{ count: 3, points: 70 }, { count: 6, points: 135 }], options: [{ id: 'venablo', name: 'Venablos', points: 20, weapons: ['venablo', 'patin'], replaces: true }] },
    { id: 'cometas', name: 'Cometeras', tag: 'montada', blurb: 'Cuelgan de una cometa y no miran abajo.', move: 14, armor: 9, hp: 2, temple: 4, presence: 1, radius: 0.7, weapons: ['lanzasal', 'hoz'], abilities: ab('volador'), sizes: [{ count: 3, points: 85 }], options: [] },
    { id: 'yate', name: 'Yate de Sal', tag: 'coloso', blurb: 'Una quilla, dos patines y mucha fe.', move: 12, armor: 13, hp: 10, temple: 6, presence: 3, radius: 1.7, weapons: ['balista', 'carabina', 'carabina', 'ariete'], abilities: ab('veloz', ['embestida', 5]), sizes: [{ count: 1, points: 155 }], options: [] },
  ],
}

const coro: Faction = {
  id: 'coro', name: 'Coro Abisal', glyph: 'coral', motto: 'El agua volverá. Nosotros somos el agua.',
  blurb: 'Lo que vivía en la fosa no se fue con el mar. Aprendió a respirar arena y canta para llamar a la marea.',
  style: 'Resistencia y desgaste. Crece con la marea.',
  trait: { name: 'Marea viva', desc: 'Al empezar la ronda, cada unidad recupera 1 de aguante con marea media y 2 con pleamar.', passives: [{ when: 'siempre', effects: { healTide: 1 } }] },
  doctrines: [
    { id: 'crecida', name: 'Crecida', desc: '+2″ de movimiento y +1″ de carga mientras haya marea.', passives: [{ when: 'marea', effects: { move: 2, charge: 1 } }] },
    { id: 'espora', name: 'Canto de fosa', desc: 'Los enemigos a 6″ se quitan 1 de presión menos por ronda.', passives: [{ when: 'siempre', effects: { enemyRally: 1 } }] },
  ],
  orders: [
    { id: 'brote', name: 'Brote', cost: 1, desc: 'Recupera 3 de aguante y elimina la presión.', phases: ['maniobra', 'fuego', 'choque'], heal: 3, clearPressure: true },
    { id: 'coraza', name: 'Coraza de nácar', cost: 1, desc: 'Reduce en 1 el daño de cada impacto (mínimo 1) y +1 de blindaje.', phases: ['maniobra', 'fuego', 'choque'], effects: { dmgReduction: 1, armor: 1 } },
  ],
  weapons: [
    gun('puas', 'Púas', 12, 2, 5, 4, 1, 'asalto'),
    gun('tinta', 'Chorro de tinta', 12, 'd5+1', 2, 3, 1, 'abrasadora', 'supresora'),
    gun('aguja', 'Aguja abisal', 30, 1, 4, 8, 'd5', 'perforante'),
    gun('resonancia', 'Resonancia', 24, 'd5+1', 4, 6, 1, 'supresora', 'acoplada'),
    gun('geiser', 'Géiser', 30, 'd5+1', 4, 8, 2, 'explosiva'),
    blade('garra', 'Garras', 2, 5, 4, 1),
    blade('quela', 'Quelas', 3, 4, 7, 1, 'drenante'),
    blade('tentaculo', 'Tentáculos', 6, 4, 7, 2, 'drenante'),
    blade('mandibula', 'Mandíbula', 5, 4, 10, 'd5+1', 'demoledora'),
  ],
  units: [
    { id: 'cantor', name: 'Cantor de Fosa', tag: 'lider', blurb: 'Su voz se oye con los huesos.', move: 6, armor: 10, hp: 6, temple: 7, presence: 1, radius: 0.8, weapons: ['resonancia', 'quela'], abilities: ab('anfibio', 'sereno', 'guia'), sizes: [{ count: 1, points: 80 }], options: [] },
    { id: 'madre', name: 'Madre de Pólipos', tag: 'lider', blurb: 'Lo que ella toca, cicatriza.', move: 5, armor: 10, hp: 7, temple: 7, presence: 1, radius: 0.9, weapons: ['tinta', 'garra'], abilities: ab('anfibio', 'medico', 'inquebrantable'), sizes: [{ count: 1, points: 65 }], options: [] },
    { id: 'marea_garras', name: 'Banco de Garras', tag: 'infanteria', blurb: 'Uno no asusta. Veinte no caben en la vista.', move: 7, armor: 8, hp: 1, temple: 4, presence: 1, radius: 0.5, weapons: ['puas', 'garra'], abilities: ab('anfibio'), sizes: [{ count: 10, points: 60 }, { count: 20, points: 115 }], options: [{ id: 'tinta', name: 'Glándulas de tinta', points: 15, weapons: ['tinta', 'garra'], perFive: 1, replaces: true }] },
    { id: 'nacarados', name: 'Nacarados', tag: 'infanteria', blurb: 'Caparazón de perla y ninguna prisa.', move: 5, armor: 11, hp: 3, temple: 5, presence: 2, radius: 0.7, weapons: ['quela'], abilities: ab('anfibio', ['regenera', 1]), sizes: [{ count: 5, points: 105 }, { count: 10, points: 200 }], options: [] },
    { id: 'agujas', name: 'Agujas de Coral', tag: 'infanteria', blurb: 'Parecen parte del arrecife hasta que disparan.', move: 5, armor: 9, hp: 2, temple: 4, presence: 1, radius: 0.6, weapons: ['aguja', 'garra'], abilities: ab('anfibio', 'parapeto'), sizes: [{ count: 5, points: 85 }], options: [] },
    { id: 'rayas', name: 'Rayas Errantes', tag: 'montada', blurb: 'Nadan en el aire como si aún hubiera mar.', move: 12, armor: 9, hp: 3, temple: 4, presence: 1, radius: 0.9, weapons: ['puas', 'quela'], abilities: ab('volador', 'anfibio'), sizes: [{ count: 3, points: 85 }, { count: 6, points: 165 }], options: [] },
    { id: 'kelpo', name: 'Ermitaño de Géiser', tag: 'coloso', blurb: 'Lleva a cuestas media chimenea volcánica.', move: 7, armor: 14, hp: 11, temple: 7, presence: 3, radius: 1.7, weapons: ['geiser', 'quela'], abilities: ab('anfibio', ['regenera', 1]), sizes: [{ count: 1, points: 155 }], options: [] },
    { id: 'antigua', name: 'La Que Espera', tag: 'coloso', blurb: 'Lleva siglos sin tener hambre. Hoy sí.', move: 8, armor: 15, hp: 16, temple: 9, presence: 4, radius: 2.2, weapons: ['tinta', 'tentaculo', 'mandibula'], abilities: ab('anfibio', 'inquebrantable', ['regenera', 1], ['embestida', 4]), sizes: [{ count: 1, points: 225 }], options: [] },
  ],
}

const flota: Faction = {
  id: 'flota', name: 'Flota Varada', glyph: 'ancla', motto: 'Ningún barco se abandona.',
  blurb: 'Cuando el mar se fue, la Armada se quedó. Pusieron patas a los cascos, engrasaron los cañones y siguieron pasando lista.',
  style: 'Cañones y colosos. Pocas figuras, mucho calibre.',
  trait: { name: 'Andanada', desc: '+1 a impactar contra una unidad que ya ha recibido disparos en esta fase.', passives: [{ when: 'siempre', effects: { focusAim: 1 } }] },
  doctrines: [
    { id: 'zafarrancho', name: 'Zafarrancho', desc: 'Los colosos pueden disparar aunque corran.', passives: [{ when: 'coloso', effects: { runAndShoot: true } }] },
    { id: 'cascos', name: 'Cascos reforzados', desc: 'Los colosos reducen en 1 el daño de cada impacto (mínimo 1).', passives: [{ when: 'coloso', effects: { dmgReduction: 1 } }] },
  ],
  orders: [
    { id: 'todoavante', name: 'Todo avante', cost: 1, desc: '+3″ de movimiento esta ronda.', phases: ['maniobra'], effects: { move: 3 } },
    { id: 'salva', name: 'Salva coordinada', cost: 2, desc: '+1 a impactar y +1 de penetración al disparar esta ronda.', phases: ['fuego'], effects: { aim: 1, pen: 1 } },
  ],
  weapons: [
    gun('mosqueton', 'Mosquetón naval', 24, 1, 4, 5, 1, ['rafaga', 1]),
    gun('trabuco', 'Trabuco de abordaje', 12, 3, 4, 5, 1, 'asalto'),
    gun('torpedo', 'Torpedo de hombro', 24, 1, 4, 10, 'd5+2', 'demoledora'),
    gun('multiple', 'Ametralladora múltiple', 30, 6, 5, 5, 1, 'supresora'),
    gun('canon_naval', 'Cañón naval', 42, 2, 4, 9, 'd5+1', 'perforante'),
    gun('obus', 'Obús de cubierta', 48, 'd5+2', 5, 7, 2, 'indirecta', 'explosiva'),
    gun('pistola_oficial', 'Pistola de oficial', 12, 2, 3, 5, 1, 'asalto'),
    blade('bayoneta', 'Bayoneta', 1, 5, 4, 1),
    blade('hacha', 'Hacha de abordaje', 3, 4, 6, 1),
    blade('espada', 'Espada de almirante', 4, 3, 7, 2),
    blade('ancla', 'Ancla de cadena', 4, 4, 9, 3),
    blade('pata', 'Patas de acero', 3, 5, 7, 2),
  ],
  units: [
    { id: 'almirante', name: 'Almirante en Tierra', tag: 'lider', blurb: 'Conserva el uniforme, el catalejo y las malas noticias.', move: 6, armor: 10, hp: 5, temple: 7, presence: 1, radius: 0.7, weapons: ['pistola_oficial', 'espada'], abilities: ab('guia', 'sereno'), sizes: [{ count: 1, points: 90 }], options: [] },
    { id: 'contramaestre', name: 'Contramaestre', tag: 'lider', blurb: 'Grita más que los motores.', move: 6, armor: 11, hp: 5, temple: 6, presence: 1, radius: 0.7, weapons: ['trabuco', 'hacha'], abilities: ab('azote'), sizes: [{ count: 1, points: 65 }], options: [] },
    { id: 'marineria', name: 'Marinería', tag: 'infanteria', blurb: 'Pasan lista cada mañana, aunque falte el mar.', move: 6, armor: 9, hp: 1, temple: 4, presence: 2, radius: 0.55, weapons: ['mosqueton', 'bayoneta'], abilities: [], sizes: [{ count: 10, points: 90 }, { count: 20, points: 170 }], options: [{ id: 'torpedo', name: 'Torpedos de hombro', points: 25, weapons: ['torpedo', 'bayoneta'], perFive: 1, replaces: true }] },
    { id: 'abordaje', name: 'Trozo de Abordaje', tag: 'infanteria', blurb: 'Los primeros en saltar. Siempre.', move: 7, armor: 10, hp: 2, temple: 5, presence: 1, radius: 0.55, weapons: ['trabuco', 'hacha'], abilities: ab('veloz'), sizes: [{ count: 5, points: 90 }, { count: 10, points: 175 }], options: [] },
    { id: 'chalupa', name: 'Chalupas de Patas', tag: 'montada', blurb: 'Botes salvavidas con demasiadas rodillas.', move: 10, armor: 11, hp: 4, temple: 5, presence: 2, radius: 1.0, weapons: ['multiple', 'pata'], abilities: ab('anfibio'), sizes: [{ count: 2, points: 90 }, { count: 3, points: 135 }], options: [] },
    { id: 'corbeta', name: 'Corbeta Andante', tag: 'coloso', blurb: 'Seis patas, dos cañones y una campana.', move: 9, armor: 14, hp: 11, temple: 7, presence: 3, radius: 1.7, weapons: ['canon_naval', 'multiple', 'pata'], abilities: ab('deflagra'), sizes: [{ count: 1, points: 175 }], options: [{ id: 'ancla', name: 'Ancla de cadena', points: 10, weapons: ['multiple', 'multiple', 'ancla'], replaces: true }] },
    { id: 'bombardera', name: 'Bombardera', tag: 'coloso', blurb: 'No ve lo que rompe, pero lo oye.', move: 6, armor: 13, hp: 10, temple: 6, presence: 2, radius: 1.7, weapons: ['obus', 'pata'], abilities: ab('deflagra'), sizes: [{ count: 1, points: 145 }], options: [] },
    { id: 'acorazado', name: 'Acorazado «Última Orden»', tag: 'coloso', blurb: 'La orden era resistir. Nadie ha dado otra.', move: 6, armor: 16, hp: 18, temple: 9, presence: 4, radius: 2.3, weapons: ['canon_naval', 'canon_naval', 'multiple', 'pata'], abilities: ab('inquebrantable', 'deflagra'), sizes: [{ count: 1, points: 275 }], options: [] },
  ],
}

export const BUILTIN: Faction[] = [dique, sal, coro, flota]
