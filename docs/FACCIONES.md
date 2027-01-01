# Paquetes de datos privados

En **Opciones → Paquetes de datos privados** descarga la plantilla, edítala y cárgala. El juego valida el archivo e indica qué falla.

- El paquete se guarda en el `localStorage` de ese navegador. No se envía a ningún servidor.
- Para llevarlo a otro dispositivo, copia el JSON y vuelve a cargarlo allí.
- Guarda tus archivos en `datos-locales/` o con la extensión `.paquete.json`: git los ignora.

```json
{
  "formato": "bajamar-paquete", "version": 1, "id": "mi-paquete", "name": "Mi paquete",
  "factions": [], "scenarios": [],
  "notes": [{ "title": "Título", "body": "Texto", "source": "Procedencia del dato" }]
}
```

- `scenarios`: `tide` lleva un valor de 0 a 2 por ronda y fija cuántas rondas se juegan. `x` e `y` de cada fuente van de 0 a 1.
- `notes`: aparecen en Reglas y facciones, con su procedencia. Son de consulta y no cambian las reglas.
- También se acepta un archivo con una sola facción.

## Facciones

- `id`: único, distinto de `dique`, `sal`, `coro`, `flota`, `faro` y `meridiano`.
- `glyph`: `muro`, `vela`, `coral`, `ancla`, `faro`, `meridiano` o `rosa`.
- `weapons`: `kind` es `fuego` o `choque`; `attacks` y `dmg` admiten un número o un dado (`"d5+1"`); `aim` va de 2 a 10.
- `units`: `tag` es `lider`, `infanteria`, `montada` o `coloso`. `radius` es el radio de la peana en pulgadas.
- `options`: equipo alternativo. `perFive` (de 1 a 5) indica cuántas figuras de cada cinco lo llevan; `replaces` es `true` o `false`.
- `value` de rasgos y habilidades: entero de 1 a 20.
- `trait`, `doctrines` y `orders` usan `effects`: `aim`, `meleeAim`, `pen`, `meleePen`, `armor`, `move`, `run`, `charge`, `meleeAttacks`, `dmgReduction`, `rally`, `enemyRally`, `healTide`, `focusAim`, `cover`, `farCover`, `rerollOnes` y `runAndShoot`.
- Condiciones (`when`): `siempre`, `quieta`, `corriendo`, `marea`, `enFuente`, `cargando` y `coloso`.

Los rasgos de arma y las habilidades disponibles están en `src/data/glossary.ts`.
