import { createRoot } from 'react-dom/client'
import '@fontsource-variable/piazzolla/wght.css'
import '@fontsource-variable/piazzolla/wght-italic.css'
import '@fontsource-variable/sofia-sans-semi-condensed/wght.css'
import './styles/base.css'
import './styles/screens.css'
import './styles/battle.css'
import { App } from './ui/App'

createRoot(document.getElementById('root')!).render(<App />)
