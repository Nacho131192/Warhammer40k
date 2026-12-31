import { useEffect, useState, useSyncExternalStore } from 'react'
import { store } from '../app/storage'
import type { Session } from '../app/session'
export const useStore = () => { useSyncExternalStore(store.subscribe, store.snapshot); return store }
export const useSession = (s: Session) => { useSyncExternalStore(s.subscribe, s.snapshot); return s }
export function useMedia(q: string) {
  const [m, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const x = matchMedia(q), f = () => set(x.matches); f(); x.addEventListener('change', f); return () => x.removeEventListener('change', f) }, [q])
  return m
}
export const go = (path: string) => { location.hash = `#/${path}` }
export function useRoute() {
  const get = () => location.hash.replace(/^#\/?/, '')
  const [r, set] = useState(get)
  useEffect(() => { const f = () => { set(get()); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}
