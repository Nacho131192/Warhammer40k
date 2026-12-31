import { createClient, type AuthError, type Provider } from '@supabase/supabase-js'
import type { ArmyList } from '../engine/types'
import type { Backend } from './backend'
import type { AccountData, MatchRecord } from './model'

const TEXT: Record<string, string> = {
  invalid_credentials: 'El correo o la contraseña no coinciden.', email_not_confirmed: 'Falta confirmar el correo. Busca el mensaje que te enviamos.', user_already_exists: 'Ya hay una cuenta con ese correo. Prueba a entrar.', email_exists: 'Ya hay una cuenta con ese correo. Prueba a entrar.',
  weak_password: 'La contraseña es demasiado débil. Usa 8 caracteres o más.', over_request_rate_limit: 'Demasiados intentos. Espera un momento.', over_email_send_rate_limit: 'Se han enviado demasiados correos. Espera unos minutos.', same_password: 'Elige una contraseña distinta de la anterior.', signup_disabled: 'El registro está cerrado.', email_address_invalid: 'Ese correo no es válido.',
}
const fail = (e: AuthError | { message: string; code?: string } | null) => { if (e) throw new Error(TEXT[e.code ?? ''] ?? (/fetch|network/i.test(e.message) ? 'No hay conexión con el servidor.' : `No se pudo completar: ${e.message}`)) }

export function supabaseBackend(url: string, key: string, oauth: string[]): Backend {
  const db = createClient(url, key, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true, storageKey: 'bajamar.sesion' } })
  // Las rutas del juego van en el hash, así que la vuelta es siempre a la página base.
  const back = () => location.origin + location.pathname
  const row = (m: MatchRecord, user_id: string) => ({ user_id, id: m.id, played_at: m.at, result: m.result, vp: m.vp, rival_vp: m.rivalVp, faction: m.faction, army: m.army, details: m.details })
  return {
    oauth,
    onAuth(f) {
      const { data } = db.auth.onAuthStateChange((ev, s) => { setTimeout(() => f({ user: s?.user ? { id: s.user.id, email: s.user.email ?? null } : null, recovery: ev === 'PASSWORD_RECOVERY' })) })
      return () => data.subscription.unsubscribe()
    },
    async signIn(email, password) { fail((await db.auth.signInWithPassword({ email, password })).error) },
    async signUp(email, password, username) { const r = await db.auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: back() } }); fail(r.error); return !r.data.session },
    async signInWith(p) { fail((await db.auth.signInWithOAuth({ provider: p as Provider, options: { redirectTo: back() } })).error) },
    async sendReset(email) { fail((await db.auth.resetPasswordForEmail(email, { redirectTo: back() })).error) },
    async setPassword(password) { fail((await db.auth.updateUser({ password })).error) },
    async signOut() { fail((await db.auth.signOut({ scope: 'local' })).error) },
    async deleteAccount() { fail((await db.rpc('delete_my_account')).error); await db.auth.signOut({ scope: 'local' }) },
    async pull(id) {
      const matches: MatchRecord[] = []
      // La API devuelve como mucho 1000 filas por petición.
      for (let from = 0; ; from += 1000) {
        const r = await db.from('matches').select('*').eq('user_id', id).order('played_at').order('id').range(from, from + 999); fail(r.error)
        for (const m of r.data ?? []) matches.push({ id: m.id, at: new Date(m.played_at).toISOString(), result: m.result, vp: m.vp, rivalVp: m.rival_vp, faction: m.faction, army: m.army, details: m.details })
        if ((r.data ?? []).length < 1000) break
      }
      const [p, a] = await Promise.all([db.from('profiles').select('*').eq('id', id).maybeSingle(), db.from('armies').select('*').eq('user_id', id)]); fail(p.error); fail(a.error)
      return {
        profile: { username: p.data?.username ?? 'Marea', avatar: p.data?.avatar ?? 'rosa-laton', favorite: p.data?.favorite_faction ?? null, settings: p.data?.settings ?? {}, updatedAt: new Date(p.data?.updated_at ?? 0).toISOString() },
        matches, armies: (a.data ?? []).map(x => ({ id: x.id, data: x.data as ArmyList | null, deleted: x.deleted, updatedAt: new Date(x.updated_at).toISOString() })),
      }
    },
    async push(id, d: AccountData, known) {
      const seen = new Set(known.matches.map(m => m.id)), fresh = d.matches.filter(m => !seen.has(m.id)), old = new Map(known.armies.map(a => [a.id, a.updatedAt])), changed = d.armies.filter(a => old.get(a.id) !== a.updatedAt)
      if (d.profile.updatedAt !== known.profile.updatedAt) fail((await db.from('profiles').upsert({ id, username: d.profile.username, avatar: d.profile.avatar, favorite_faction: d.profile.favorite, settings: d.profile.settings, updated_at: d.profile.updatedAt })).error)
      for (let i = 0; i < fresh.length; i += 200) fail((await db.from('matches').upsert(fresh.slice(i, i + 200).map(m => row(m, id)), { onConflict: 'user_id,id', ignoreDuplicates: true })).error)
      if (changed.length) fail((await db.from('armies').upsert(changed.map(a => ({ user_id: id, id: a.id, data: a.data, deleted: a.deleted, updated_at: a.updatedAt })), { onConflict: 'user_id,id' })).error)
    },
  }
}
