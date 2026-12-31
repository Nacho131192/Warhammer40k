# Arquitectura

```
src/engine   Reglas. TypeScript puro, sin DOM ni React.
src/data     Contenido: facciones, mapas, escenarios, órdenes y textos.
src/app      Sesión (selección, vista previa, deshacer, turno de la IA), guardado y sonido.
src/render   Contrato del tablero y carta 2D.
src/render3d Tablero 3D.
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
  - `kit.ts`: piezas básicas y material PBR único, con color, metal, rugosidad y emisión por vértice.
  - `models.ts`: las 32 miniaturas. Las facciones propias usan un modelo genérico por tipo de unidad.
  - `terrain.ts`: suelo, canales, agua y escenografía. Las alturas son solo visuales.
  - `overlay.ts`: alcance, zonas y mediciones pintados sobre el suelo.
  - `board3d.ts`: cámara, luces, animación, efectos y rótulos.

Cada modelo es una malla instanciada, así que el número de llamadas de dibujo depende de los tipos de unidad y no de las figuras.

| Calidad | Resolución máxima | Sombras | Luz ambiental | Posproceso |
| --- | --- | --- | --- | --- |
| Bajo | 1× | No | No | No |
| Medio | 1,5× | 1536 px | Sí | No |
| Alto | 2× | 3072 px | Sí | Resplandor y antialias 4× |

Si durante la acción caen los fotogramas, la resolución interna baja sola hasta el 60 %.

## Límites conocidos

- Las peanas son circulares y el tablero es plano: no hay alturas.
- El movimiento se mide desde la figura guía, no figura a figura.
