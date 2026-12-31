# Cuentas con Supabase

El juego no necesita servidor. Sin estas variables funciona en **modo invitado**: perfil, listas, historial y medallas se guardan en el navegador.

## Activarlas

1. Crea un proyecto en Supabase.
2. En **SQL Editor**, ejecuta `supabase/migrations/20261231000000_cuentas.sql`.
3. En **Authentication → URL Configuration**, pon como Site URL y como Redirect URL `https://nacho131192.github.io/Warhammer40k/`. Para probar en local, añade `http://localhost:5173/`.
4. En **Project Settings → API Keys**, copia la clave *publishable*.
5. En GitHub, **Settings → Secrets and variables → Actions → Variables**, crea las variables de la tabla y vuelve a lanzar el workflow. En local, copia `.env.example` como `.env.local`.

| Variable | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | URL del proyecto |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave publicable (`sb_publishable_…`) |
| `VITE_SUPABASE_OAUTH` | Opcional. Proveedores activados en Supabase, como `google,github` |

La URL y la clave publicable acaban en el navegador por diseño: la protección la dan las políticas RLS. **No uses nunca la clave secreta** (`sb_secret_…` o `service_role`); si la pones por error, el juego la ignora, pero ya habría quedado publicada en el paquete y tendrías que cambiarla.

El servicio de correo de prueba de Supabase tiene un límite muy bajo. Para abrir el registro a más gente, configura un SMTP propio.

## Datos

| Tabla | Contenido | Permisos de cada cuenta |
| --- | --- | --- |
| `profiles` | Nombre, emblema, facción favorita y ajustes | Leer, crear y cambiar la suya |
| `matches` | Una fila por partida terminada | Leer y añadir; no se editan |
| `armies` | Listas guardadas | Leer, crear, cambiar y borrar las suyas |
| `player_stats` | Vista con el resumen | Leer la suya |

- Las medallas y la racha se calculan del historial, así que no hay tabla de logros.
- `delete_my_account()` borra la cuenta y, en cascada, sus datos.
- Cada cuenta tiene un tope de 5000 partidas y 300 listas.
- `tests/sql.test.ts` aplica la migración en un Postgres real e intenta saltarse las políticas.

## Cómo se comporta

- Se puede jugar sin cuenta. Al entrar, el juego ofrece pasar a ella lo jugado como invitado.
- Cada cuenta guarda sus datos aparte en el navegador: en un equipo compartido no se mezclan.
- Sin conexión todo sigue funcionando y se sube al volver.
- Si dos dispositivos cambian lo mismo, gana el cambio más reciente. Las partidas se suman.
- Los paquetes privados no se suben. Sus partidas aparecen como «Facción privada».

Los resultados los calcula el navegador, así que una persona podría falsear **sus propias** estadísticas. No sirven para una clasificación pública sin validarlos en un servidor.
