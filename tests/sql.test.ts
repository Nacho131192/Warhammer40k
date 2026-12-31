/** Ejecuta la migración en un Postgres real (PGlite) e intenta saltarse las políticas. */
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', M = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
let db: PGlite
const as = async (who: string | null, sql: string) => {
  await db.exec(`reset role; select set_config('request.uid', '${who ?? ''}', false); set role ${who ? 'authenticated' : 'anon'};`)
  try { return (await db.query<Record<string, unknown>>(sql)).rows } finally { await db.exec('reset role') }
}
const game = (user: string, n: number, result = 'victoria') => `insert into public.matches (user_id, id, played_at, result, vp, rival_vp, faction) values ('${user}', '${M(n)}', now(), '${result}', 20, 10, 'sal')`
beforeAll(async () => {
  db = new PGlite()
  // Lo mínimo que Supabase ya trae: roles, esquema auth y auth.uid(). Concede todo por defecto, como hace Supabase.
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;`)
  await db.exec(readFileSync('supabase/migrations/20261231000000_cuentas.sql', 'utf8'))
  await db.exec(`insert into auth.users values ('${A}', '{"username":"Nerea"}'), ('${B}', '{"username":"x"}')`)
})
describe('esquema y RLS', () => {
  it('crea el perfil al registrarse y corrige nombres no válidos', async () => { expect(await as(A, 'select username from public.profiles')).toEqual([{ username: 'Nerea' }]); expect(await as(B, 'select username from public.profiles')).toEqual([{ username: 'Marea' }]) })
  it('cada cuenta solo ve y toca lo suyo', async () => {
    await as(A, game(A, 1)); await as(A, `insert into public.armies (id, data, updated_at) values ('l', '{}', now())`)
    expect(await as(B, 'select * from public.matches')).toHaveLength(0); expect(await as(B, 'select * from public.armies')).toHaveLength(0)
    await expect(as(B, game(A, 2))).rejects.toThrow(/row-level security/)
    await as(B, `update public.profiles set username = 'Robado' where id = '${A}'`); await as(B, 'delete from public.armies')
    expect(await as(A, 'select username from public.profiles')).toEqual([{ username: 'Nerea' }]); expect(await as(A, 'select id from public.armies')).toHaveLength(1)
    await expect(as(A, `update public.armies set user_id = '${B}'`)).rejects.toThrow(/row-level security/)
  })
  it('sin sesión no se accede a nada', async () => { for (const t of ['profiles', 'matches', 'armies', 'player_stats']) await expect(as(null, `select * from public.${t}`), t).rejects.toThrow(/permission denied/); await expect(as(null, 'select public.delete_my_account()')).rejects.toThrow(/permission denied/) })
  it('el historial no se puede editar ni borrar', async () => { await expect(as(A, 'update public.matches set vp = 99')).rejects.toThrow(/permission denied/); await expect(as(A, 'delete from public.matches')).rejects.toThrow(/permission denied/) })
  it('rechaza datos fuera de rango', async () => { await expect(as(A, game(A, 3, 'trampa'))).rejects.toThrow(/check/); await expect(as(A, `update public.profiles set username = 'ab'`)).rejects.toThrow(/check/); await expect(as(A, `update public.profiles set settings = '[]'`)).rejects.toThrow(/check/) })
  it('la vista de estadísticas respeta las políticas', async () => { await as(B, game(B, 9, 'derrota')); await as(A, game(A, 4, 'derrota')); const r = await as(A, 'select * from public.player_stats'); expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ user_id: A, wins: 1, losses: 1, top_faction: 'sal' }) })
  it('repetir la subida de una partida no la duplica', async () => { await as(A, `${game(A, 1)} on conflict (user_id, id) do nothing`); expect(await as(A, 'select id from public.matches')).toHaveLength(2) })
  it('borrar la cuenta elimina solo la propia', async () => { await as(A, 'select public.delete_my_account()'); await db.exec('reset role'); expect((await db.query('select id from auth.users')).rows).toEqual([{ id: B }]); expect((await db.query('select user_id from public.matches')).rows).toEqual([{ user_id: B }]) })
})
