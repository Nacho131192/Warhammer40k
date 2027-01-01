# Bajamar

Wargame táctico por turnos para navegador, en PC y móvil. El océano se retiró en una noche y cuatro potencias se disputan las fuentes del lecho marino. Juego, reglas, facciones y arte originales.

**Jugar:** https://nacho131192.github.io/Warhammer40k/

Tutorial guiado, tablero 3D con seis calidades gráficas, vista desde los ojos de cada unidad (o carta 2D), IA con tres niveles, dos jugadores en la misma pantalla, constructor de ejércitos y facciones propias en JSON.

## Ejecutar

Requiere Node 22 o posterior.

```
npm install
npm run dev
```

Abre http://localhost:5173. Para jugar desde el móvil en la misma red wifi, usa la dirección «Network» que muestra la terminal.

| Orden | Qué hace |
| --- | --- |
| `npm run build` | Comprueba tipos y genera `dist/`, que se puede publicar en cualquier hosting estático |
| `npm run preview` | Sirve `dist/` en local |
| `npm test` | Pruebas del motor, contenido, modelos 3D y 24 partidas completas |
| `npm run simular -- 6 1000` | Partidas IA contra IA (6 por cruce, 1000 puntos) para medir el equilibrio |
| `sh scripts/simular-paralelo.sh 14 1000` | Lo mismo, repartido en 8 procesos |

## Cuentas en la nube (opcional)

Sin configurar nada, el juego funciona en modo invitado y guarda el perfil en el navegador. Para activar las cuentas con Supabase, sigue [docs/CUENTAS.md](docs/CUENTAS.md).

## Controles

| Acción | Ratón y teclado | Táctil |
| --- | --- | --- |
| Seleccionar, elegir destino u objetivo | Clic | Toque |
| Mover | Clic en el destino, o arrastrar la unidad | Igual |
| Confirmar | Botón, Intro o segundo clic | Botón o segundo toque |
| Desplazar y acercar | Arrastrar el fondo y rueda | Un dedo y pellizco |
| Girar la cámara | Botón derecho, o Q y R | Girar dos dedos |
| Mover la cámara | Flechas | Un dedo |
| Elegir objetivo | 1 a 9, o T para el siguiente | Lista de objetivos |
| Acelerar el turno rival | Espacio | Botón |
| Controles y lecciones | ? | Botón |
| Vista cenital | V | Botón |
| Campo de visión | L | Botón |
| Ojos de la unidad | O, y Esc para volver | Botón |
| Plegar la ficha de unidad | C | Botón de la ficha |
| Gráficos y diagnóstico | G | Botón |
| Siguiente unidad / Mantener / Fin de fase | Tab o N / H / E | Botones |
| Silenciar | S | Botón de sonido |
| Deshacer / Medir / Encajar / Cancelar | Z / M / F / Esc | Botones |

Cada envío a `main` pasa las pruebas y se publica en GitHub Pages (`.github/workflows/pages.yml`).

Más información: [arquitectura](docs/ARQUITECTURA.md) y [paquetes de datos privados](docs/FACCIONES.md). Las reglas completas están dentro del juego.
