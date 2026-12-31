/** Las seis potencias de Bajamar. Contenido original; todo es dato, sin lógica. */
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
    { id: 'cuadrilla', name: 'Cuadrilla de Remachadores', tag: 'infanteria', blurb: 'La base de la Compañía: diez pares de manos y buena puntería.', move: 6, armor: 9, hp: 1, temple: 4, presence: 2, radius: 0.55, weapons: ['remachadora', 'llave'], abilities: [], sizes: [{ count: 10, points: 90 }, { count: 20, points: 170 }],
      options: [{ id: 'arpon', name: 'Arpones de obra', points: 20, weapons: ['arpon', 'llave'], perFive: 1, replaces: true }, { id: 'soplete', name: 'Sopletes', points: 15, weapons: ['soplete', 'llave'], perFive: 1, replaces: true }] },
    { id: 'escuderos', name: 'Escuderos de Compuerta', tag: 'infanteria', blurb: 'Avanzan tras puertas de esclusa arrancadas de sus goznes.', move: 5, armor: 12, hp: 2, temple: 5, presence: 2, radius: 0.6, weapons: ['percutor', 'escudo'], abilities: ab('parapeto'), sizes: [{ count: 5, points: 95 }, { count: 10, points: 185 }], options: [{ id: 'maza', name: 'Mazas hidráulicas', points: 20, weapons: ['maza'], perFive: 2, replaces: true }] },
    { id: 'buzos', name: 'Buzos de Campana', tag: 'infanteria', blurb: 'Salen del agua cuando ya nadie los espera.', move: 6, armor: 10, hp: 2, temple: 5, presence: 1, radius: 0.55, weapons: ['percutor', 'llave'], abilities: ab('anfibio', 'emboscada'), sizes: [{ count: 5, points: 85 }], options: [{ id: 'soplete', name: 'Sopletes', points: 15, weapons: ['soplete', 'llave'], perFive: 2, replaces: true }] },
    { id: 'morteros', name: 'Batería de Morteros', tag: 'infanteria', blurb: 'Lanzan escombro por encima de cualquier muro.', move: 4, armor: 9, hp: 3, temple: 4, presence: 1, radius: 0.9, weapons: ['mortero', 'llave'], abilities: [], sizes: [{ count: 3, points: 115 }], options: [] },
    { id: 'grua', name: 'Grúa Andante', tag: 'coloso', blurb: 'Coloca bloques. O los deja caer.', move: 8, armor: 14, hp: 10, temple: 6, presence: 3, radius: 1.6, weapons: ['bombarda', 'pinza'], abilities: ab('deflagra'), sizes: [{ count: 1, points: 160 }], options: [{ id: 'testigos', name: 'Cañón de testigos', points: 15, weapons: ['taladro_largo', 'pinza'], replaces: true }] },
    { id: 'tuneladora', name: 'Tuneladora «Paciencia»', tag: 'coloso', blurb: 'Cuarenta toneladas y ninguna prisa.', move: 6, armor: 16, hp: 16, temple: 8, presence: 4, radius: 2.1, weapons: ['taladro_largo', 'percutor', 'percutor', 'pinza'], abilities: ab('inquebrantable', 'deflagra', ['embestida', 4]), sizes: [{ count: 1, points: 230 }], options: [] },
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
    { id: 'matriarca', name: 'Matriarca del Viento', tag: 'lider', blurb: 'Lee la sal como otros leen mapas.', move: 9, armor: 10, hp: 5, temple: 6, presence: 1, radius: 0.7, weapons: ['carabina', 'sable'], abilities: ab('azote'), sizes: [{ count: 1, points: 65 }], options: [] },
    { id: 'vigia', name: 'Vigía del Espejismo', tag: 'lider', blurb: 'Está donde no miras.', move: 8, armor: 9, hp: 4, temple: 6, presence: 1, radius: 0.6, weapons: ['fusil_largo', 'hoz'], abilities: ab('sigiloso', 'guia'), sizes: [{ count: 1, points: 65 }], options: [] },
    { id: 'segadoras', name: 'Segadoras', tag: 'infanteria', blurb: 'Van a pie, pero nadie lo diría.', move: 8, armor: 9, hp: 1, temple: 4, presence: 2, radius: 0.5, weapons: ['honda', 'hoz'], abilities: [], sizes: [{ count: 10, points: 80 }, { count: 20, points: 150 }],
      options: [{ id: 'lanzasal', name: 'Lanzasales', points: 15, weapons: ['lanzasal', 'hoz'], perFive: 1, replaces: true }, { id: 'venablo', name: 'Venablos', points: 20, weapons: ['venablo', 'hoz'], perFive: 1, replaces: true }] },
    { id: 'danzantes', name: 'Danzantes de Guadaña', tag: 'infanteria', blurb: 'Cada giro abre un hueco en la línea.', move: 8, armor: 10, hp: 2, temple: 5, presence: 1, radius: 0.55, weapons: ['guadana'], abilities: ab('veloz'), sizes: [{ count: 5, points: 85 }, { count: 10, points: 170 }], options: [] },
    { id: 'tiradoras', name: 'Tiradoras de Horizonte', tag: 'infanteria', blurb: 'Un disparo, una lágrima de sal.', move: 7, armor: 9, hp: 1, temple: 4, presence: 1, radius: 0.5, weapons: ['fusil_largo'], abilities: ab('sigiloso', 'emboscada'), sizes: [{ count: 5, points: 70 }], options: [] },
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
    { id: 'marea_garras', name: 'Banco de Garras', tag: 'infanteria', blurb: 'Uno no asusta. Veinte no caben en la vista.', move: 7, armor: 8, hp: 1, temple: 4, presence: 1, radius: 0.5, weapons: ['puas', 'garra'], abilities: ab('anfibio'), sizes: [{ count: 10, points: 65 }, { count: 20, points: 115 }], options: [{ id: 'tinta', name: 'Glándulas de tinta', points: 15, weapons: ['tinta', 'garra'], perFive: 1, replaces: true }] },
    { id: 'nacarados', name: 'Nacarados', tag: 'infanteria', blurb: 'Caparazón de perla y ninguna prisa.', move: 5, armor: 11, hp: 3, temple: 5, presence: 2, radius: 0.7, weapons: ['quela'], abilities: ab('anfibio', ['regenera', 1]), sizes: [{ count: 5, points: 100 }, { count: 10, points: 185 }], options: [] },
    { id: 'agujas', name: 'Agujas de Coral', tag: 'infanteria', blurb: 'Parecen parte del arrecife hasta que disparan.', move: 5, armor: 9, hp: 2, temple: 4, presence: 1, radius: 0.6, weapons: ['aguja', 'garra'], abilities: ab('anfibio', 'parapeto'), sizes: [{ count: 5, points: 85 }], options: [] },
    { id: 'rayas', name: 'Rayas Errantes', tag: 'montada', blurb: 'Nadan en el aire como si aún hubiera mar.', move: 12, armor: 9, hp: 3, temple: 4, presence: 1, radius: 0.9, weapons: ['puas', 'quela'], abilities: ab('volador', 'anfibio'), sizes: [{ count: 3, points: 85 }, { count: 6, points: 155 }], options: [] },
    { id: 'kelpo', name: 'Ermitaño de Géiser', tag: 'coloso', blurb: 'Lleva a cuestas media chimenea volcánica.', move: 7, armor: 14, hp: 11, temple: 7, presence: 3, radius: 1.7, weapons: ['geiser', 'quela'], abilities: ab('anfibio', ['regenera', 1]), sizes: [{ count: 1, points: 150 }], options: [] },
    { id: 'antigua', name: 'La Que Espera', tag: 'coloso', blurb: 'Lleva siglos sin tener hambre. Hoy sí.', move: 8, armor: 15, hp: 16, temple: 9, presence: 4, radius: 2.2, weapons: ['tinta', 'tentaculo', 'mandibula'], abilities: ab('anfibio', 'inquebrantable', ['regenera', 1], ['embestida', 4]), sizes: [{ count: 1, points: 205 }], options: [] },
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

const faro: Faction = {
  id: 'faro', name: 'Orden del Faro', glyph: 'faro', motto: 'Que nadie apague la luz.',
  blurb: 'Cuando se fue el mar, los faros dejaron de tener a quién avisar. Sus guardianes se pusieron el farol por cabeza y salieron a buscar barcos.',
  style: 'Élite. Muy pocas figuras, duras y buenas en todo.',
  trait: { name: 'Guardia eterna', desc: 'Todas las unidades se quitan 1 de presión más por ronda. +1 de blindaje junto a una fuente (3″).', passives: [{ when: 'siempre', effects: { rally: 1 } }, { when: 'enFuente', effects: { armor: 1 } }] },
  doctrines: [
    { id: 'romeria', name: 'Romería', desc: '+1″ de movimiento y +1″ a la distancia de carga.', passives: [{ when: 'siempre', effects: { move: 1, charge: 1 } }] },
    { id: 'cristal', name: 'Cristal templado', desc: 'A más de 18″, la unidad siempre está a cubierto.', passives: [{ when: 'siempre', effects: { farCover: true } }] },
  ],
  orders: [
    { id: 'destello', name: 'Destello', cost: 1, desc: '+1 a impactar, al disparar y en choque, esta ronda.', phases: ['fuego', 'choque'], effects: { aim: 1, meleeAim: 1 } },
    { id: 'juramento', name: 'Juramento de la luz', cost: 2, desc: 'Reduce en 1 el daño de cada impacto (mínimo 1) y +1 de blindaje esta ronda.', phases: ['maniobra', 'fuego', 'choque'], effects: { dmgReduction: 1, armor: 1 } },
  ],
  weapons: [
    gun('linterna', 'Linterna de guardia', 24, 2, 4, 6, 1, ['rafaga', 1]),
    gun('lente', 'Lente de quemar', 30, 1, 4, 9, 'd5+2', 'demoledora', 'pesada'),
    gun('haz', 'Haz fino', 36, 1, 3, 8, 2, 'perforante', 'pesada'),
    gun('candil', 'Candil de mano', 12, 2, 3, 6, 1, 'asalto'),
    gun('tanido', 'Tañido', 18, 'd5+4', 2, 5, 1, 'abrasadora', 'supresora'),
    gun('haz_mayor', 'Haz mayor', 48, 3, 3, 10, 'd5+2', 'perforante', 'demoledora'),
    blade('baston', 'Bastón de ronda', 2, 4, 6, 1),
    blade('alabarda', 'Alabarda de cristal', 3, 3, 8, 2),
    blade('garfio', 'Garfio de farol', 3, 4, 7, 1),
    blade('zancada', 'Zancada', 4, 4, 8, 2),
  ],
  units: [
    { id: 'farera', name: 'Farera Mayor', tag: 'lider', blurb: 'Lleva encendida la primera llama. No ha dormido desde entonces.', move: 6, armor: 12, hp: 6, temple: 8, presence: 1, radius: 0.75, weapons: ['candil', 'alabarda'], abilities: ab('guia', 'inquebrantable'), sizes: [{ count: 1, points: 95 }], options: [] },
    { id: 'vidriero', name: 'Vidriero', tag: 'lider', blurb: 'Recoge los cristales rotos y devuelve guardianes enteros.', move: 6, armor: 11, hp: 5, temple: 7, presence: 1, radius: 0.7, weapons: ['candil', 'baston'], abilities: ab('medico', 'sereno'), sizes: [{ count: 1, points: 65 }], options: [] },
    { id: 'vigilantes', name: 'Vigilantes', tag: 'infanteria', blurb: 'Cinco luces en fila bastan para que un ejército dé un rodeo.', move: 6, armor: 11, hp: 2, temple: 6, presence: 2, radius: 0.62, weapons: ['linterna', 'baston'], abilities: [], sizes: [{ count: 5, points: 95 }, { count: 10, points: 180 }], options: [{ id: 'lente', name: 'Lentes de quemar', points: 20, weapons: ['lente', 'baston'], perFive: 1, replaces: true }] },
    { id: 'alabarderos', name: 'Alabarderos del Alba', tag: 'infanteria', blurb: 'La última luz que ve quien se acerca demasiado.', move: 7, armor: 12, hp: 3, temple: 7, presence: 1, radius: 0.68, weapons: ['alabarda'], abilities: ab('inquebrantable'), sizes: [{ count: 5, points: 135 }], options: [] },
    { id: 'atalayas', name: 'Atalayas', tag: 'infanteria', blurb: 'Miran una hora. Disparan una vez.', move: 5, armor: 11, hp: 2, temple: 6, presence: 1, radius: 0.62, weapons: ['haz', 'baston'], abilities: ab('emboscada'), sizes: [{ count: 3, points: 75 }], options: [] },
    { id: 'zancudos', name: 'Zancudos', tag: 'montada', blurb: 'Cruzan el fango sin mojarse el manto.', move: 11, armor: 11, hp: 3, temple: 6, presence: 2, radius: 0.85, weapons: ['linterna', 'garfio'], abilities: ab('anfibio', ['embestida', 2]), sizes: [{ count: 3, points: 105 }], options: [] },
    { id: 'campanario', name: 'Campanario Errante', tag: 'coloso', blurb: 'Toca a niebla aunque no la haya.', move: 7, armor: 14, hp: 12, temple: 8, presence: 3, radius: 1.7, weapons: ['tanido', 'zancada'], abilities: ab('sereno'), sizes: [{ count: 1, points: 150 }], options: [] },
    { id: 'gran_faro', name: 'El Último Faro', tag: 'coloso', blurb: 'Se cansó de esperar en el acantilado.', move: 6, armor: 16, hp: 16, temple: 9, presence: 4, radius: 2.1, weapons: ['haz_mayor', 'linterna', 'linterna', 'zancada'], abilities: ab('inquebrantable', 'guia'), sizes: [{ count: 1, points: 265 }], options: [] },
  ],
}

const meridiano: Faction = {
  id: 'meridiano', name: 'Consorcio Meridiano', glyph: 'meridiano', motto: 'Medir es poseer.',
  blurb: 'Topógrafos, ópticos y contables. Han trazado el lecho marino palmo a palmo y cobran por cada línea que alguien cruza.',
  style: 'Disparo preciso y movilidad. Se deshace en el cuerpo a cuerpo.',
  trait: { name: 'Medir dos veces', desc: 'Repite siempre los unos al impactar.', passives: [{ when: 'siempre', effects: { rerollOnes: true } }] },
  doctrines: [
    { id: 'deriva', name: 'Deriva calculada', desc: 'Las unidades pueden disparar aunque corran.', passives: [{ when: 'siempre', effects: { runAndShoot: true } }] },
    { id: 'espejismo', name: 'Espejismo', desc: 'A más de 18″, la unidad siempre está a cubierto. +1″ de movimiento.', passives: [{ when: 'siempre', effects: { farCover: true, move: 1 } }] },
  ],
  orders: [
    { id: 'parabola', name: 'Parábola resuelta', cost: 2, desc: '+1 a impactar y +1 de penetración al disparar esta ronda.', phases: ['fuego'], effects: { aim: 1, pen: 1 } },
    { id: 'repliegue', name: 'Repliegue', cost: 1, desc: '+4″ de movimiento esta ronda.', phases: ['maniobra'], effects: { move: 4 } },
  ],
  weapons: [
    gun('nivel', 'Fusil de nivel', 30, 1, 4, 6, 1),
    gun('prisma', 'Prisma cortante', 30, 1, 4, 10, 'd5+1', 'demoledora'),
    gun('cinta', 'Carabina de cinta', 18, 2, 4, 5, 1, 'asalto'),
    gun('espejuelo', 'Espejuelo', 18, 2, 5, 5, 1, 'supresora', 'asalto'),
    gun('plomo', 'Lanzaplomos', 36, 2, 4, 8, 2, 'pesada'),
    gun('bateria', 'Batería de prismas', 30, 5, 4, 7, 1, ['rafaga', 2]),
    gun('cenital', 'Lente cenital', 60, 2, 3, 11, 'd5+3', 'demoledora', 'perforante', 'pesada'),
    blade('jalon', 'Jalón', 1, 6, 4, 1),
    blade('compas', 'Compás de vara', 3, 4, 6, 1),
    blade('pata', 'Trípode', 3, 5, 7, 2),
  ],
  units: [
    { id: 'agrimensora', name: 'Agrimensora Jefe', tag: 'lider', blurb: 'Ya sabe dónde vas a morir. Lo tiene acotado.', move: 7, armor: 10, hp: 4, temple: 6, presence: 1, radius: 0.65, weapons: ['cinta', 'compas'], abilities: ab('guia', 'sigiloso'), sizes: [{ count: 1, points: 90 }], options: [] },
    { id: 'contable', name: 'Contable de Campaña', tag: 'lider', blurb: 'Apunta las bajas en la columna de gastos.', move: 6, armor: 10, hp: 4, temple: 6, presence: 1, radius: 0.65, weapons: ['cinta', 'jalon'], abilities: ab('sereno'), sizes: [{ count: 1, points: 60 }], options: [] },
    { id: 'medidores', name: 'Medidores', tag: 'infanteria', blurb: 'Un ojo en la mira y otro en el reloj.', move: 6, armor: 9, hp: 1, temple: 4, presence: 2, radius: 0.55, weapons: ['nivel', 'jalon'], abilities: [], sizes: [{ count: 10, points: 110 }, { count: 20, points: 215 }], options: [{ id: 'prisma', name: 'Prismas cortantes', points: 25, weapons: ['prisma', 'jalon'], perFive: 1, replaces: true }] },
    { id: 'jaloneros', name: 'Jaloneros', tag: 'infanteria', blurb: 'Clavan la estaca donde mañana estará el frente.', move: 7, armor: 9, hp: 1, temple: 5, presence: 2, radius: 0.55, weapons: ['cinta', 'jalon'], abilities: ab('sigiloso', 'emboscada'), sizes: [{ count: 5, points: 85 }], options: [] },
    { id: 'plomadas', name: 'Plomadas', tag: 'infanteria', blurb: 'Tres patas en el suelo y una idea muy recta.', move: 5, armor: 10, hp: 3, temple: 5, presence: 1, radius: 0.85, weapons: ['plomo', 'jalon'], abilities: [], sizes: [{ count: 3, points: 135 }], options: [] },
    { id: 'astrolabios', name: 'Astrolabios', tag: 'montada', blurb: 'Zumban, giran y nunca pierden el norte.', move: 11, armor: 10, hp: 2, temple: 5, presence: 1, radius: 0.6, weapons: ['espejuelo'], abilities: ab('volador', 'veloz'), sizes: [{ count: 4, points: 95 }, { count: 6, points: 140 }], options: [] },
    { id: 'falua', name: 'Falúa de Nivel', tag: 'coloso', blurb: 'No toca el suelo. El suelo es para los demás.', move: 12, armor: 13, hp: 10, temple: 6, presence: 2, radius: 1.6, weapons: ['bateria', 'pata'], abilities: ab('volador', 'veloz'), sizes: [{ count: 1, points: 185 }], options: [] },
    { id: 'teodolito', name: 'Gran Teodolito', tag: 'coloso', blurb: 'Lo que mira deja de ser un problema.', move: 7, armor: 15, hp: 14, temple: 8, presence: 3, radius: 2.0, weapons: ['cenital', 'nivel', 'nivel', 'pata'], abilities: ab('inquebrantable', 'guia', 'deflagra'), sizes: [{ count: 1, points: 280 }], options: [] },
  ],
}

export const BUILTIN: Faction[] = [dique, sal, coro, flota, faro, meridiano]
