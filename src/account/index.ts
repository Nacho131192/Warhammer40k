/** Une la cuenta con los ajustes y las listas del juego. El cliente de Supabase solo se descarga si está configurado. */
import { store } from '../app/storage'
import { Account, type KV } from './account'
import type { AuthEvent, Backend } from './backend'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
const oauth = ((import.meta.env.VITE_SUPABASE_OAUTH as string | undefined) ?? '').split(',').map(s => s.trim()).filter(Boolean)
const kv: KV = {
  get: k => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v); return true } catch { return false } },
  del: k => { try { localStorage.removeItem(k) } catch { /* sin almacenamiento */ } },
}
/** Carga diferida: el resto del juego no espera a la red. */
function lazy(url: string, key: string): Backend {
  let real: Promise<Backend> | null = null
  const get = () => (real ??= import('./supabase').then(m => m.supabaseBackend(url, key, oauth)))
  const call = <K extends 'signIn' | 'signUp' | 'signInWith' | 'sendReset' | 'setPassword' | 'signOut' | 'deleteAccount' | 'pull' | 'push'>(k: K) => (async (...a: unknown[]) => ((await get())[k] as (...x: unknown[]) => unknown)(...a)) as Backend[K]
  return {
    oauth,
    onAuth(f: (e: AuthEvent) => void) { let off = () => {}, live = true; void get().then(b => { if (live) off = b.onAuth(f) }).catch(() => {}); return () => { live = false; off() } },
    signIn: call('signIn'), signUp: call('signUp'), signInWith: call('signInWith'), sendReset: call('sendReset'), setPassword: call('setPassword'), signOut: call('signOut'), deleteAccount: call('deleteAccount'), pull: call('pull'), push: call('push'),
  }
}
export const cloudReady = !!url && !!key && !/^sb_secret_|service_role/.test(key)
export const account = new Account(kv, cloudReady ? lazy(url!, key!) : null)

// Las listas de versiones anteriores pasan una sola vez al perfil de invitado.
if (!account.data.armies.length) for (const a of store.legacyArmies()) account.setArmy(a)
let applying = false
const apply = () => { applying = true; store.replaceFromAccount(account.armies, account.data.profile.settings); applying = false }
account.onReplace = apply
store.replaceFromAccount(account.armies, {})
store.onArmy = (a, id) => { if (a) account.setArmy(a); else account.dropArmy(id) }
store.onSettings = s => { if (!applying) account.setProfile({ settings: { ...s } }) }
addEventListener('online', () => { if (account.user) void account.syncNow() })
