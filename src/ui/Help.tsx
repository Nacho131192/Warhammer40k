import { CHAPTERS } from '../app/tutorial'
import { go, useMedia } from './hooks'

const KEYS: [string, string][] = [['Clic', 'Elegir unidad, destino u objetivo'], ['Intro', 'Confirmar'], ['Z', 'Deshacer'], ['Esc', 'Cancelar o volver'], ['Tab, N', 'Siguiente unidad'], ['1 a 9', 'Elegir objetivo de la lista'], ['T', 'Objetivo siguiente'], ['H', 'Mantener o pasar'], ['E', 'Fin de fase'], ['Espacio', 'Acelerar el turno rival'], ['Flechas', 'Mover la cámara'], ['Rueda, + −', 'Acercar y alejar'], ['Botón derecho, Q y R', 'Girar la cámara'], ['F', 'Ver todo el tablero'], ['V', 'Vista cenital'], ['L', 'Campo de visión'], ['O', 'Ojos de la unidad'], ['M', 'Medir'], ['C', 'Plegar la ficha'], ['G', 'Gráficos'], ['S', 'Silenciar']]
const TOUCH: [string, string][] = [['Toque', 'Elegir unidad, destino u objetivo'], ['Segundo toque', 'Confirmar en el mismo sitio'], ['Arrastrar la unidad', 'Llevarla a su destino'], ['Arrastrar el suelo', 'Mover la cámara'], ['Pellizcar', 'Acercar y alejar'], ['Girar dos dedos', 'Dar la vuelta a la mesa'], ['Botón del visor', 'Mirar con los ojos de la unidad']]
/** Controles y acceso al tutorial desde la partida. */
export function HelpPanel({ inTutorial }: { inTutorial: boolean }) {
  const touch = useMedia('(pointer: coarse)')
  return (
    <div className="help">
      <dl>{(touch ? TOUCH : KEYS).map(([k, t]) => <div key={k}><dt>{touch ? k : k.split(/(, | a | y )/).map((x, i) => (/^(, | a | y )$/.test(x) ? x : <kbd key={i}>{x}</kbd>))}</dt><dd>{t}</dd></div>)}</dl>
      {!inTutorial && <><h3>Repasar una lección</h3><p className="hint">Tu partida queda guardada. Vuelve a ella con «Continuar».</p><div className="help-lessons">{CHAPTERS.map((c, i) => <button key={c} className="btn" onClick={() => go(`tutorial/${i}`)}>{c}</button>)}</div></>}
      <button className="btn" onClick={() => go('reglas')}>Reglas completas</button>
    </div>
  )
}
