# Arquitectura

```
src/engine   Reglas. TypeScript puro, sin DOM ni React.
src/data     Contenido: facciones, mapas, escenarios, órdenes y textos.
src/app      Sesión (selección, vista previa, deshacer, turno de la IA), guardado y sonido.
src/render   Contrato del tablero y carta 2D.
src/render3d Tablero 3D.
src/account  Perfil, estadísticas y sincronización. El servidor está detrás de la interfaz Backend.
src/ui       Pantallas y HUD en React.
```

Las dependencias van en un solo sentido: `ui → app/render → engine`. La excepción es que el motor importa de `data` las órdenes comunes.

## Motor

- `applyAction(estado, acción)` devuelve un estado nuevo y una lista de sucesos. No modifica el anterior.
- El azar sale de una semilla guardada en el estado: la misma semilla y las mismas acciones dan la misma partida.
- La IA (`ai.ts`) solo devuelve acciones. Pasa por las mismas validaciones que una persona.
- Rasgos, doctrinas y órdenes son datos (`Effects`), no código por facción.
- Deshacer vuelve a la decisión anterior mientras no se hayan tirado dados.

## Gráficos

La interfaz habla con el tablero mediante `BoardRenderer` (`src/render/types.ts`). Hay dos implementaciones:

- `src/render/canvas2d.ts`: carta náutica 2D. Es también el recurso si WebGL falla o se pierde.
- `src/render3d/`: Three.js, en un paquete aparte que solo se descarga si se usa.
  - `kit.ts`: piezas con aristas achaflanadas y material PBR único (color, metal, rugosidad, emisión y desgaste por vértice).
  - `models.ts`: 48 miniaturas en cuatro niveles de detalle, con torretas articuladas. `liveries.ts`: esquemas de color.
  - `sculpts.ts`: carga las 32 esculturas de Blender de `sculpts/`: líderes y colosos de todas las facciones y las 16 unidades del Faro y del Dique. Si una no llega, se usa la versión hecha por código.
  - `tiers.ts` y `lod.ts`: topes de cada perfil y reparto del nivel de detalle. No dependen de Three.js.
  - `bones.ts` y `actions.ts`: esqueleto en la GPU y gesto que hace cada unidad con cada arma.
  - `terrain.ts`: suelo húmedo, canales y escenografía. Las alturas son solo visuales.
  - `fx.ts`: ceniza, humo, ondas, columnas de energía, dados, oclusión ambiental y etalonaje.
  - `table.ts`: mesa de guerra, objetos de campaña, faroles, cielo y horizonte. Usa seis texturas WebP (80 KB) generadas desde `arte/mesa.tx.js`.
  - `overlay.ts`: alcance, zonas y mediciones pintados sobre el suelo.
  - `board3d.ts`: cámara, luces, animación, calidades y rótulos.

**Dirección de arte.** Lecho marino industrial y oscuro: latón, óxido, alquitrán y ladrillo sobre barro, con lámparas de sodio. El suelo queda en valores medios y las tropas llevan aristas claras y contraluz frío. El magenta y el azul se reservan para los bandos, que además se distinguen en la interfaz por la forma de su marca.

**Por qué no hay glTF, Draco ni KTX2.** Comprimen archivos descargados, y aquí mallas y materiales se generan por código: no hay modelos que bajar, y las únicas texturas son las seis de la mesa. Si algún día se añaden modelos esculpidos, entran por `modelFor`, que devuelve cuerpo, partes articuladas y altura.

**Instancias y LOD.** Cada modelo y nivel de detalle es una malla instanciada. En cada fotograma `planLods` da a cada unidad un nivel según los píxeles que ocupa una pulgada, con un margen para que no parpadee en la frontera. Si la suma pasa del presupuesto del perfil, recorta primero lo más lejano; la unidad elegida, la última. Lo que queda fuera del encuadre usa el nivel 3, porque aún proyecta sombra.

| Perfil | Triángulos de miniaturas | Memoria de mallas | Nivel más fino | Carga progresiva |
| --- | --- | --- | --- | --- |
| Bajo | 160 000 | 60 MB | 2 | No |
| Medio | 420 000 | 110 MB | 1 | No |
| Alto | 1 200 000 | 220 MB | 0 | Sí |
| Ultra | 3 000 000 | 420 MB | 0 | Sí |
| Máximo | 7 000 000 | 800 MB | 0 | Sí |
| Sin límite | 18 000 000 | 1800 MB | 0, con la malla de referencia | Sí |

El nivel 0 (`<id>.hd.bin`) se descarga cuando una unidad lo necesita, de dos en dos, y mientras tanto se ve el 1. Se libera a los 20 segundos sin usarse, o antes si se pasa de la memoria de mallas. Si el equipo no llega ni bajando la resolución, el presupuesto también se recorta. El panel **Gráficos** de la partida (tecla G) enseña todo esto en directo; la memoria es una estimación, porque el navegador no da la cifra real.

| Calidad | Resolución máxima | Sombras | Material con desgaste | Ceniza y humo | Posproceso |
| --- | --- | --- | --- | --- | --- |
| Bajo | 1× | De contacto | No | No | No |
| Medio | 1,5× | 1536 px | Sí | Sí | No |
| Alto | 1,75× | 2560 px | Sí | Sí | Resplandor, etalonaje y antialias 4× |
| Ultra | 2× | 4096 px | Sí | Sí | Lo anterior y oclusión ambiental |
| Máximo | 3×, con sobremuestreo de 1,5 | 8192 px | Sí | Sí | Lo anterior con más muestras |

Cada calidad tiene un tope de megapíxeles. Si se pierde el contexto gráfico, se baja un nivel antes de recurrir a la carta 2D.

`governor.ts` mide lo que tarda la GPU (o el ritmo de fotogramas, si el navegador no lo permite). Por encima de 33 ms baja la resolución interna hasta el 55 % y después el presupuesto de triángulos hasta el 30 %. Solo los sube cuando el coste previsto deja margen. `__board.benchmark()` mide el coste por fotograma en modo desarrollo.

**Caché.** `public/sw.js` guarda los recursos con hash; las páginas se piden siempre primero a la red.

## Equivalencias temporales

`src/data/equivalencias.ts` añade a los nombres una comparación entre paréntesis («≈»). Se decora la facción al leerla, así que los datos originales no cambian. Se apaga en Opciones. Para retirarla, borra ese archivo y su uso en `storage.ts`.

## Movimiento de las miniaturas

Cada vértice lleva su hueso y dos articulaciones (`rigA`, `rigB`: cadera y rodilla, hombro y codo) con un peso que dobla la piel poco a poco. Cada instancia lleva `iAnim`: paso, fase, acción y avance de 0 a 1. Los ángulos se calculan en el sombreador de vértices (`bones.ts`), también en las sombras. Lo que empuña una mano usa el hueso de su antebrazo.

Hay trece acciones: disparo, cañonazo, chorro, lanzamiento, tajo, barrido, estocada, mordisco, embestida, pisotón, orden (definida, aún sin usar), impacto y caída. `TIMING` fija su duración y el momento del golpe; las chispas, los dados y las bajas esperan a ese momento. `actions.ts` elige el gesto. Nada de esto influye en las reglas.

## Esculturas de Blender

El código fuente está en `arte/blender/`: `taller.py` (arcilla con campos de distancia y OpenVDB, piezas biseladas, exportador), `humano.py` (anatomía), `lideres.py`, `colosos.py`, `blindaje.py` (hombreras, grebas, sellos y armas), `tropas.py` (infantería y montada) y `refuerzos.py` (segunda pasada y triángulos por nivel de las 16 unidades del Faro y del Dique). Para rehacer una o varias:

```
EXPORTAR=1 bash arte/blender/ver.sh <carpeta de vistas previas> capataz,grua almirante
```

Los argumentos separados por espacios se procesan en paralelo. Cada unidad produce `<id>.bin` (tres niveles, para la mesa) y `<id>.hd.bin` (escaparate). Es un formato propio: gzip con cabecera JSON y vértices de 12 bytes, con oclusión ambiental y desgaste horneados. `tests/sculpts.test.ts` comprueba geometría, huesos, peso y número de triángulos.

**Sin límite.** Las 16 unidades del Faro y del Dique tienen además `<id>.uhd.bin`: la escultura rehecha con más densidad (`DENSIDAD=1.6`), de 217 000 a 374 000 triángulos. Solo la descargan ese perfil y el visor de miniaturas.

```
ILIMITADA=1 DENSIDAD=1.6 bash arte/blender/ver.sh <carpeta> vigilantes alabarderos
```

Cada una gasta bastante memoria: mejor en tandas de seis.

**Microrrelieve.** `detail.ts` dibuja en la GPU una textura en cuatro capas (metal, tela, cuero y pintura) con pendiente, altura y rugosidad. Se proyecta por los tres ejes del modelo en reposo, así que no necesita UV ni descargas y sigue a los huesos. WebGL 2 no tiene teselación, y el relieve simulado no cambia la silueta: por eso el volumen es malla real y la textura solo pone el grano. El brillo se suaviza donde la normal cambia más rápido que los píxeles.

**Bocas de arma.** La cabecera de cada escultura guarda `boca`; `muzzle` la lleva al mundo, con el giro de la torreta, para colocar fogonazo y proyectiles.

## Consecuencias antes de confirmar

`src/engine/threat.ts` dice quién podrá disparar o cargar a una unidad en su destino, con las mismas funciones que usa el motor (`tests/flow.test.ts` lo comprueba ejecutando las acciones). `Session.ranked` ordena los objetivos por daño medio esperado.

## Tutorial

`src/app/tutorial.ts` contiene los pasos como datos: texto, pista, partida inicial, qué señalar, qué acciones admitir y cuándo está hecho. Usa una `Session` normal con tres ganchos: `gate` filtra acciones, `brain` sustituye a la IA y `persist = false` evita tocar la partida guardada y el perfil. Cada paso tiene `solve`, que lo resuelve con acciones legales: sirve para saltarlo y para que las pruebas recorran el tutorial entero. `src/ui/Coach.tsx` es la tarjeta y el señalador.

## Campo de visión

`src/engine/vision.ts` muestrea el tablero con `pointSight`, la misma función que usa el disparo, así que el dibujo no puede inventarse otra regla. `useVision.ts` lo calcula en tandas de 6 ms y guarda los 24 últimos resultados. La lista de enemigos se comprueba aparte con todas las figuras. La visión es de 360°: las reglas no tienen frente, y la placa de la peana es solo un adorno. El humo es visual y no afecta a las reglas.

La vista subjetiva es la misma escena con otra cámara (`setEyes`, `look` y `eyesInfo` en `BoardRenderer`). La altura de los ojos sale de `eyeHeight`: el centro de la cabeza de la escultura o, en los colosos, la cabina o la linterna. Es la misma en todos los niveles de detalle.

## Audio

`src/app/audio.ts` sintetiza todo con WebAudio, sin archivos. Hay un bus de efectos y otro de música, con limitador. El contexto arranca con el primer gesto del usuario y se suspende al ocultar la pestaña.

## Límites conocidos

- Las peanas son circulares y el tablero es plano: no hay alturas.
- El movimiento se mide desde la figura guía, no figura a figura.
