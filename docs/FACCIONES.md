# Facciones propias

En **Opciones → Facciones propias** descarga la plantilla, edítala y vuelve a cargarla. El juego valida el archivo e indica qué falla.

- `id`: único, distinto de `dique`, `sal`, `coro` y `flota`.
- `glyph`: `muro`, `vela`, `coral`, `ancla` o `rosa`.
- `weapons`: `kind` es `fuego` o `choque`; `attacks` y `dmg` admiten un número o un dado (`"d5+1"`); `aim` va de 2 a 10.
- `units`: `tag` es `lider`, `infanteria`, `montada` o `coloso`. `radius` es el radio de la peana en pulgadas.
- `options`: equipo alternativo. `perFive` indica cuántas figuras de cada cinco lo llevan.
- `trait`, `doctrines` y `orders` usan `effects`: `aim`, `meleeAim`, `pen`, `meleePen`, `armor`, `move`, `run`, `charge`, `meleeAttacks`, `dmgReduction`, `rally`, `enemyRally`, `healTide`, `focusAim`, `cover`, `farCover`, `rerollOnes` y `runAndShoot`.
- Condiciones (`when`): `siempre`, `quieta`, `corriendo`, `marea`, `enFuente`, `cargando` y `coloso`.

Los rasgos de arma y las habilidades disponibles están en `src/data/glossary.ts`.
