/** Contrato con el servidor. El juego no sabe que detrás hay Supabase. */
import type { AccountData } from './model'

export interface User { id: string; email: string | null }
export type AuthEvent = { user: User | null; recovery: boolean }
export interface Backend {
  oauth: string[]
  onAuth(f: (e: AuthEvent) => void): () => void
  signIn(email: string, password: string): Promise<void>
  /** Devuelve true si hay que confirmar el correo antes de entrar. */
  signUp(email: string, password: string, username: string): Promise<boolean>
  signInWith(provider: string): Promise<void>
  sendReset(email: string): Promise<void>
  setPassword(password: string): Promise<void>
  signOut(): Promise<void>
  deleteAccount(): Promise<void>
  pull(userId: string): Promise<AccountData>
  push(userId: string, d: AccountData, known: AccountData): Promise<void>
}
