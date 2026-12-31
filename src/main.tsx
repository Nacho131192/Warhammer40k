import { createRoot } from 'react-dom/client'
import '@fontsource-variable/piazzolla/wght.css'
import '@fontsource-variable/piazzolla/wght-italic.css'
import '@fontsource-variable/sofia-sans-semi-condensed/wght.css'
import './styles/base.css'
import './styles/screens.css'
import './styles/battle.css'
import { installAudio } from './app/audio'
import { store } from './app/storage'
import { App } from './ui/App'

installAudio()
createRoot(document.getElementById('root')!).render(<App />)

// Precarga el módulo 3D cuando el navegador está libre y guarda los recursos para la próxima visita.
if (import.meta.env.PROD) {
  addEventListener('load', () => { setTimeout(() => { if (store.settings.graphics !== 'carta') void import('./render3d/board3d') }, 1500) })
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* sin caché; el juego funciona igual */ })
}
