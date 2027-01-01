import { useEffect, useState } from 'react'
import { Session } from '../app/session'
import type { GameState } from '../engine/types'
import { Battle } from './Battle'
import { Lesson } from './Coach'
import { Builder } from './Builder'
import { go, useRoute, useStore } from './hooks'
import { Menu } from './Menu'
import { account } from '../account'
import { Options } from './Options'
import { ProfilePage } from './ProfilePage'
import { Rules } from './Rules'
import { Setup } from './Setup'

Session.onFinish = (s, id) => { account.addMatch(s, id) }

export function App() {
  const route = useRoute(), st = useStore()
  const [session, setSession] = useState<Session | null>(null)
  useEffect(() => { document.documentElement.style.fontSize = `${st.settings.textScale * 100}%` }, [st.settings.textScale])
  // El enlace de recuperación vuelve a la portada: se lleva a la pantalla donde cambiar la contraseña.
  useEffect(() => account.subscribe(() => { if (account.recovery && !location.hash.includes('perfil')) go('perfil') }), [])
  const start = (s: GameState) => { session?.stop(); setSession(new Session(s)); st.saveGame(s); go('partida') }
  const [page, arg] = route.split('/')
  if (page === 'partida') {
    if (session) return <Battle session={session} key={session.state.scenario.id + session.state.map.id} />
    return <Resume onLoad={s => setSession(new Session(s))} />
  }
  if (page === 'tutorial') return <Lesson key={arg ?? 'seguir'} chapter={arg} />
  if (page === 'jugar') return <Setup onStart={start} />
  if (page === 'ejercitos') return <Builder id={arg} />
  if (page === 'reglas') return <Rules section={arg} />
  if (page === 'perfil') return <ProfilePage />
  if (page === 'opciones') return <Options />
  return <Menu canResume={!!session && session.state.phase !== 'fin' || !!st.loadGame()} />
}
/** Al recargar en mitad de una partida se recupera la guardada. */
function Resume({ onLoad }: { onLoad: (s: GameState) => void }) {
  const st = useStore()
  useEffect(() => { const g = st.loadGame(); if (g) onLoad(g); else go('') }, [])
  return null
}
