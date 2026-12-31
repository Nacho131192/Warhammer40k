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
  - `terrain.ts`: suelo húmedo, canales y escenografía. Las alturas son solo visuales.
  - `fx.ts`: ceniza, humo, ondas, columnas de energía, dados, oclusión ambiental y etalonaje.
  - `table.ts`: mesa de guerra, objetos de campaña, faroles, cielo y horizonte. Usa seis texturas WebP (80 KB) generadas desde `arte/mesa.tx.js`.
  - `overlay.ts`: alcance, zonas y mediciones pintados sobre el suelo.
  - `board3d.ts`: cámara, luces, animación, calidades y rótulos.

**Dirección de arte.** Lecho marino industrial y oscuro: latón, óxido, alquitrán y ladrillo sobre barro, con lámparas de sodio. El suelo queda en valores medios y las tropas llevan aristas claras y contraluz frío. El magenta y el azul se reservan para los bandos, que además se distinguen en la interfaz por la forma de su marca.

**Por qué no hay glTF, Draco ni KTX2.** Comprimen archivos descargados, y aquí mallas y materiales se generan por código: no hay modelos que bajar, y las únicas texturas son las seis de la mesa. Si algún día se añaden modelos esculpidos, entran por `modelFor`, que devuelve cuerpo, partes articuladas y altura.

**Instancias y LOD.** Cada modelo y nivel de detalle es una malla instanciada. El nivel depende de los píxeles que ocupa una pulgada en pantalla.

| Calidad | Resolución máxima | Sombras | Material con desgaste | Ceniza y humo | Posproceso |
| --- | --- | --- | --- | --- | --- |
| Bajo | 1× | De contacto | No | No | No |
| Medio | 1,5× | 1536 px | Sí | Sí | No |
| Alto | 1,75× | 2560 px | Sí | Sí | Resplandor, etalonaje y antialias 4× |
| Ultra | 2× | 4096 px | Sí | Sí | Lo anterior y oclusión ambiental |
| Máximo | 3×, con sobremuestreo de 1,5 | 8192 px | Sí | Sí | Lo anterior con más muestras |

Cada calidad tiene un tope de megapíxeles. Si se pierde el contexto gráfico, se baja un nivel antes de recurrir a la carta 2D.

La resolución interna baja sola hasta el 55 % si caen los fotogramas y se recupera después. `__board.benchmark()` mide el coste por fotograma en modo desarrollo.

**Caché.** `public/sw.js` guarda los recursos con hash; las páginas se piden siempre primero a la red.

## Equivalencias temporales

`src/data/equivalencias.ts` añade a los nombres una comparación entre paréntesis («≈»). Se decora la facción al leerla, así que los datos originales no cambian. Se apaga en Opciones. Para retirarla, borra ese archivo y su uso en `storage.ts`.

## Movimiento de las miniaturas

Cada vértice lleva un hueso (`rig`: pivote, vaivén de tela y giro) y cada instancia, la intensidad del paso (`iAnim`). Todo se calcula en la GPU, también en las sombras. La infantería tiene hasta tres poses según la calidad.

## Campo de visión

`src/engine/vision.ts` muestrea el tablero con `pointSight`, la misma función que usa el disparo, así que el dibujo no puede inventarse otra regla. `useVision.ts` lo calcula en tandas de 6 ms y guarda los 24 últimos resultados. La lista de enemigos se comprueba aparte con todas las figuras. La visión es de 360°: las reglas no tienen frente, y la placa de la peana es solo un adorno. El humo es visual y no afecta a las reglas.

La vista subjetiva es la misma escena con otra cámara (`setEyes`, `look` y `eyesInfo` en `BoardRenderer`).

## Audio

`src/app/audio.ts` sintetiza todo con WebAudio, sin archivos. Hay un bus de efectos y otro de música, con limitador. El contexto arranca con el primer gesto del usuario y se suspende al ocultar la pestaña.

## Límites conocidos

- Las peanas son circulares y el tablero es plano: no hay alturas.
- El movimiento se mide desde la figura guía, no figura a figura.
