import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { CHAPTERS, STEPS, Tutorial } from '../app/tutorial'
import { Battle } from './Battle'
import { go, useStore } from './hooks'
import { Icon } from './icons'

export const useTutorial = (t: Tutorial) => { useSyncExternalStore(t.subscribe, t.snapshot); return t }
/** Aro que señala un elemento de la interfaz. Lo sigue aunque se mueva y no intercepta toques. */
function Spot({ sel }: { sel: string }) {
  const [r, set] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  useEffect(() => {
    const f = () => {
      // En pantallas estrechas las órdenes están dentro de la ficha: se señala el botón que la abre.
      const e = document.querySelector(sel) ?? (sel === '.orders' ? document.querySelector('.unit-chip') : null), b = e?.getBoundingClientRect()
      set(b && b.width ? { x: b.x, y: b.y, w: b.width, h: b.height } : null)
    }
    f(); const t = setInterval(f, 160); return () => clearInterval(t)
  }, [sel])
  return r && <i className="spot" aria-hidden="true" style={{ left: r.x - 5, top: r.y - 5, width: r.w + 10, height: r.h + 10 }} />
}
/** Tarjeta de la instructora: qué hacer, pista, saltar, repetir y elegir lección. */
export function Coach({ t, onHeight }: { t: Tutorial; onHeight: (h: number) => void }) {
  useTutorial(t)
  const box = useRef<HTMLElement>(null), [small, setSmall] = useState(false), [list, setList] = useState(false), s = t.step, inside = STEPS.filter(x => x.chapter === s.chapter && !(x.only3d && t.flat)), n = inside.indexOf(s) + 1
  useEffect(() => { setList(false); setSmall(false) }, [t.i])
  // El tablero se encuadra en lo que deja libre la tarjeta.
  useEffect(() => { const ro = new ResizeObserver(() => onHeight(box.current?.offsetHeight ?? 0)); ro.observe(box.current!); return () => { ro.disconnect(); onHeight(0) } }, [])
  return (
    <>
      {s.focus && !t.passed && <Spot sel={s.focus} />}
      <aside className="coach" ref={box} aria-label="Tutorial" data-passed={t.passed}>
        <header><button className="coach-chapter" aria-expanded={list} onClick={() => setList(!list)}>{s.chapter}<small>{n} de {inside.length}</small><Icon n={list ? 'plegar' : 'desplegar'} s={16} /></button><span><button className="icon-btn" aria-label={small ? 'Desplegar la guía' : 'Plegar la guía'} title={small ? 'Desplegar la guía' : 'Plegar la guía'} aria-expanded={!small} onClick={() => { setSmall(!small); setList(false) }}><Icon n={small ? 'mas' : 'menos'} s={18} /></button><button className="icon-btn" aria-label="Salir del tutorial" title="Salir del tutorial" onClick={() => go('')}><Icon n="cerrar" s={18} /></button></span></header>
        <div className="coach-bar" role="progressbar" aria-label="Avance del tutorial" aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={t.i + 1}><i style={{ transform: `scaleX(${(t.i + (t.passed ? 1 : 0.4)) / STEPS.length})` }} /></div>
        {list ? <ol className="coach-list">{CHAPTERS.map(c => <li key={c}><button aria-current={c === s.chapter ? 'step' : undefined} onClick={() => t.chapter(c)}>{c}</button></li>)}</ol> : small ? <p className="coach-mini">{t.passed ? 'Hecho' : s.title}</p> : <div className="coach-body" key={s.id}>
          <h2>{s.title}</h2>
          <p aria-live="polite">{s.text}</p>
          {t.passed ? <p className="coach-ok" role="status"><Icon n="ok" s={18} />Hecho</p> : t.hinting && s.hint && <p className="coach-hint" role="status">{s.hint}</p>}
          <div className="coach-acts">
            {t.last ? <><button className="btn primary" onClick={() => go('jugar')}>Jugar una partida</button><button className="btn" onClick={() => t.begin(0)}>Repetir</button></>
              : t.reading ? <button className="btn primary" onClick={() => t.next()}>Continuar</button>
                : <>{s.hint && !t.hinting && !t.passed && <button className="btn" onClick={() => t.hint()}>Pista</button>}<button className="btn" disabled={t.passed} onClick={() => t.skip()}>Saltar paso</button></>}
            {t.i > 0 && !t.last && <button className="icon-btn" aria-label="Paso anterior" title="Paso anterior" onClick={() => t.back()}><Icon n="atras" /></button>}
            {!t.last && !t.reading && <button className="icon-btn" aria-label="Reiniciar este paso" title="Reiniciar este paso" onClick={() => t.restart()}><Icon n="deshacer" /></button>}
          </div>
        </div>}
      </aside>
    </>
  )
}
/** Pantalla del tutorial. Retoma donde se dejó, salvo que se pida una lección concreta. */
export function Lesson({ chapter }: { chapter?: string }) {
  const st = useStore()
  const [t] = useState(() => { const k = chapter ? STEPS.findIndex(s => s.chapter === CHAPTERS[Number(chapter)]) : st.settings.leccion; return new Tutorial(k > 0 ? k : 0) })
  useEffect(() => {
    const save = (i: number) => st.setSettings(i >= STEPS.length - 1 ? { leccion: 0, aprendido: true } : { leccion: i })
    t.onStep = save; save(t.i); return () => t.stop()
  }, [t])
  return <Battle session={t.session} tutorial={t} />
}
