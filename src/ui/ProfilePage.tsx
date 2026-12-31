import { useState, useSyncExternalStore, type FormEvent } from 'react'
import { account, cloudReady } from '../account'
import { byDate, medals, stats, validName, type MatchRecord } from '../account/model'
import { MAP_DEFS } from '../data/maps'
import { Avatar, EMBLEMS, TONES } from './avatars'
import { useStore } from './hooks'
import { Icon } from './icons'
import { Choice, Page } from './parts'

export const useAccount = () => { useSyncExternalStore(account.subscribe, account.snapshot); return account }
const PROVIDER: Record<string, string> = { google: 'Google', github: 'GitHub', discord: 'Discord', apple: 'Apple' }
const SYNC = { invitado: 'Se guarda en este navegador', guardado: 'Guardado en la nube', sincronizando: 'Sincronizando…', 'sin-conexion': 'Sin conexión. Se subirá después' } as const

export function ProfilePage() {
  const a = useAccount(), st = useStore(), p = a.data.profile
  const s = stats(a.data.matches), ms = medals(a.data.matches), fname = (id: string | null) => (id ? st.faction(id)?.name ?? (id === 'privada' ? 'Facción privada' : id) : 'Ninguna')
  const army = s.topArmy ?? '—'
  return (
    <Page title="Perfil">
      <div className="profile">
        <section className="id-card">
          <Avatar id={p.avatar} s={92} />
          <div><h2>{p.username}</h2><p className="hint">{a.user?.email ?? 'Invitado'}</p><p className="sync" data-s={a.sync}>{SYNC[a.sync]}</p>{a.error && <p className="error" role="alert">{a.error}</p>}
            {a.sync === 'sin-conexion' && <button className="btn" onClick={() => void a.syncNow()}>Reintentar</button>}</div>
          <EditProfile key={`${a.user?.id}|${p.updatedAt}`} />
        </section>
        <section className="account">{a.user ? <SignedIn /> : <SignIn />}</section>
        <section className="wide"><h2>Estadísticas</h2>
          {a.data.matches.length === 0 ? <p>Todavía no has terminado ninguna partida. La primera aparecerá aquí con su resultado.</p> : <>
            <dl className="figures">{([['Victorias', s.wins], ['Derrotas', s.losses], ['Empates', s.draws], ['Porcentaje', `${Math.round(s.rate * 100)} %`], ['Racha', s.streak], ['Mejor racha', s.best], ['PV sumados', s.vp]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            <p>{s.played} {s.played === 1 ? 'partida' : 'partidas'} contra la máquina{s.local > 0 && ` y ${s.local} entre dos personas`}. Facción más jugada: <b>{fname(s.topFaction)}</b>. Lista más usada: <b>{army}</b>.</p>
          </>}
        </section>
        <section><h2>Medallas</h2><ul className="medals">{ms.map(m => <li key={m.id} data-won={!!m.at}><span className="medal"><Icon n={m.at ? 'ok' : 'reloj'} s={18} /></span><div><b>{m.name}</b><p>{m.desc}</p>{m.at ? <small>{date(m.at)}</small> : m.goal > 1 && <><div className="meter"><i style={{ width: `${(m.have / m.goal) * 100}%` }} /></div><small>{m.have} de {m.goal}</small></>}</div></li>)}</ul></section>
        <section><h2>Últimas partidas</h2><History list={byDate(a.data.matches).reverse().slice(0, 30)} name={fname} /></section>
      </div>
    </Page>
  )
}
const date = (s: string) => new Date(s).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
const RESULT = { victoria: 'Victoria', derrota: 'Derrota', empate: 'Empate', local: 'Dos personas' }
function History({ list, name }: { list: MatchRecord[]; name: (id: string) => string }) {
  if (!list.length) return <p className="hint">Sin partidas todavía.</p>
  return <ol className="history">{list.map(m => <li key={m.id} data-r={m.result}><b>{RESULT[m.result]}</b><span className="score-line">{m.vp} a {m.rivalVp}</span><span>{name(m.faction)} contra {name(m.details.rival)}</span><small>{date(m.at)}, {MAP_DEFS.find(x => x.id === m.details.map)?.name ?? m.details.map}{m.details.points > 0 && `, ${m.details.points} pts`}</small></li>)}</ol>
}
function EditProfile() {
  const a = useAccount(), st = useStore(), p = a.data.profile, [name, setName] = useState(p.username), [open, setOpen] = useState(false), [g, t] = p.avatar.split('-')
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>Editar perfil</button>
  return (
    <form className="edit" onSubmit={e => { e.preventDefault(); if (validName(name)) { a.setProfile({ username: name.trim() }) } }}>
      <label className="field">Nombre<input value={name} minLength={3} maxLength={24} required onChange={e => setName(e.target.value)} /></label>
      {name.trim() !== p.username && <button className="btn primary" disabled={!validName(name)}>Guardar nombre</button>}
      <div className="pick" role="radiogroup" aria-label="Emblema">{EMBLEMS.map(x => <button type="button" key={x} role="radio" aria-checked={x === g} aria-label={`Emblema ${x}`} onClick={() => a.setProfile({ avatar: `${x}-${t}` })}><Avatar id={`${x}-${t}`} /></button>)}</div>
      <div className="pick" role="radiogroup" aria-label="Color">{Object.keys(TONES).map(x => <button type="button" key={x} role="radio" aria-checked={x === t} aria-label={`Color ${x}`} onClick={() => a.setProfile({ avatar: `${g}-${x}` })}><span className="swatch" style={{ background: TONES[x][0] }} /></button>)}</div>
      <label className="field">Facción favorita<select value={p.favorite ?? ''} onChange={e => a.setProfile({ favorite: e.target.value || null })}><option value="">Ninguna</option>{st.factions.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
    </form>
  )
}

/** Ejecuta una acción de cuenta mostrando espera y error. */
function useTask() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState('')
  const run = async (f: () => Promise<string | void>) => { setBusy(true); setError(''); setDone(''); try { setDone((await f()) ?? '') } catch (e) { setError(e instanceof Error ? e.message : 'Algo ha fallado. Inténtalo de nuevo.') } finally { setBusy(false) } }
  const note = <>{error && <p className="error" role="alert">{error}</p>}{done && <p className="legal" role="status">{done}</p>}</>
  return { busy, run, note }
}
function SignIn() {
  const b = account.backend, [mode, setMode] = useState<'entrar' | 'crear' | 'olvido'>('entrar'), [email, setEmail] = useState(''), [pass, setPass] = useState(''), [name, setName] = useState(''), t = useTask()
  if (!cloudReady || !b) return <><h2>Cuenta en la nube</h2><p>Aún no está activada en esta web. Mientras tanto tu perfil, tus listas y tus medallas se guardan en este navegador, y podrás pasarlos a una cuenta cuando exista.</p></>
  const submit = (e: FormEvent) => { e.preventDefault(); void t.run(async () => {
    if (mode === 'entrar') return b.signIn(email.trim(), pass)
    if (mode === 'olvido') { await b.sendReset(email.trim()); return 'Si hay una cuenta con ese correo, recibirás un enlace para cambiar la contraseña.' }
    if (await b.signUp(email.trim(), pass, name.trim())) return 'Te hemos enviado un correo. Ábrelo para confirmar la cuenta.'
  }) }
  return (
    <><h2>{mode === 'crear' ? 'Crear cuenta' : mode === 'olvido' ? 'Recuperar contraseña' : 'Entrar'}</h2><p className="hint">Guarda tus listas y tu historial en la nube. No hace falta para jugar.</p>
      {mode !== 'olvido' && <Choice label="Acceso" value={mode} onChange={setMode} options={[{ v: 'entrar', name: 'Entrar' }, { v: 'crear', name: 'Crear cuenta' }]} />}
      <form onSubmit={submit}>
        {mode === 'crear' && <label className="field">Nombre<input value={name} minLength={3} maxLength={24} required autoComplete="nickname" onChange={e => setName(e.target.value)} /></label>}
        <label className="field">Correo<input type="email" value={email} required autoComplete="email" onChange={e => setEmail(e.target.value)} /></label>
        {mode !== 'olvido' && <label className="field">Contraseña<input type="password" value={pass} minLength={mode === 'crear' ? 8 : 1} required autoComplete={mode === 'crear' ? 'new-password' : 'current-password'} onChange={e => setPass(e.target.value)} /></label>}
        {t.note}
        <button className="btn primary" disabled={t.busy}>{t.busy ? 'Un momento…' : mode === 'crear' ? 'Crear cuenta' : mode === 'olvido' ? 'Enviar enlace' : 'Entrar'}</button>
      </form>
      {b.oauth.length > 0 && mode !== 'olvido' && <div className="row-actions">{b.oauth.map(o => <button key={o} className="btn" disabled={t.busy} onClick={() => void t.run(() => b.signInWith(o))}>Seguir con {PROVIDER[o] ?? o}</button>)}</div>}
      <button className="link" onClick={() => setMode(mode === 'olvido' ? 'entrar' : 'olvido')}>{mode === 'olvido' ? 'Volver a entrar' : 'He olvidado la contraseña'}</button></>
  )
}
function SignedIn() {
  const a = useAccount(), t = useTask(), [del, setDel] = useState(''), [pass, setPass] = useState(''), g = a.guest, lists = g.armies.filter(x => !x.deleted).length, some = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '')
  if (a.recovery) return <><h2>Nueva contraseña</h2><form onSubmit={e => { e.preventDefault(); void t.run(async () => { await a.backend!.setPassword(pass); a.endRecovery() }) }}><label className="field">Contraseña nueva<input type="password" value={pass} minLength={8} required autoComplete="new-password" onChange={e => setPass(e.target.value)} /></label>{t.note}<button className="btn primary" disabled={t.busy}>Cambiar contraseña</button></form></>
  return (
    <><h2>Tu cuenta</h2>
      {a.guestHasData && <div className="adopt"><p>En este navegador hay datos de invitado: {[some(g.matches.length, 'partida', 'partidas'), some(lists, 'lista', 'listas')].filter(Boolean).join(' y ')}.</p><button className="btn primary" onClick={() => a.adoptGuest()}>Pasarlas a esta cuenta</button></div>}
      <p className="hint">Las facciones, los escenarios y las notas de tus paquetes privados no se suben. En el historial aparecen como «Facción privada».</p>
      <div className="row-actions"><button className="btn" disabled={t.busy} onClick={() => void t.run(() => a.syncNow())}>Sincronizar ahora</button><button className="btn" disabled={t.busy} onClick={() => void t.run(() => a.signOut())}>Cerrar sesión</button></div>
      <details><summary>Borrar la cuenta</summary><p>Elimina tu perfil, tus listas y tu historial de la nube y de este navegador. No se puede deshacer. Escribe BORRAR para confirmarlo.</p><label className="field">Confirmación<input value={del} onChange={e => setDel(e.target.value)} /></label><button className="btn danger" disabled={del !== 'BORRAR' || t.busy} onClick={() => void t.run(() => a.deleteAccount())}>Borrar la cuenta</button></details>
      {t.note}</>
  )
}
