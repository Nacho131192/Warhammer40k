import { Chart } from './Chart'
import { go } from './hooks'

export function Menu({ canResume }: { canResume: boolean }) {
  const items: [string, string, string][] = [
    ...(canResume ? [['partida', 'Continuar', 'Vuelve a la última activación'] as [string, string, string]] : []),
    ['jugar', 'Jugar', 'Contra la máquina o a dos en la misma pantalla'],
    ['ejercitos', 'Ejércitos', 'Crea y guarda tus listas'],
    ['reglas', 'Reglas y facciones', 'Consulta cualquier fase, unidad o arma'],
    ['opciones', 'Opciones', 'Ritmo, sonido y facciones propias'],
  ]
  return (
    <main className="menu">
      <Chart />
      <div className="cartouche">
        <h1>Bajamar</h1>
        <p>El océano se fue en una noche. Cuatro potencias se disputan lo que dejó al descubierto.</p>
        <nav>
          {items.map(([to, name, desc], i) => (
            <button key={to} className={i === 0 ? 'menu-item first' : 'menu-item'} onClick={() => go(to)}><b>{name}</b><span>{desc}</span></button>
          ))}
        </nav>
      </div>
    </main>
  )
}
