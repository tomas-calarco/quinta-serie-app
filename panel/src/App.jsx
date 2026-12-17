import { useEffect, useState } from 'react'
import { api, sesion } from './api.js'
import Login from './Login.jsx'
import Ingreso from './ingreso/Ingreso.jsx'
import Pagos from './pagos/Pagos.jsx'
import Palotes from './Palotes.jsx'
import Socios from './socios/Socios.jsx'

// Las que tienen "falta" se completan en su etapa del plan
const SECCIONES = [
  { id: 'ingreso', texto: 'Ingreso', Vista: Ingreso },
  { id: 'socios', texto: 'Socios', Vista: Socios },
  { id: 'pagos', texto: 'Pagos', Vista: Pagos },
  { id: 'clases', texto: 'Clases', falta: 'Acá se manejan los horarios y los cupos, en la etapa 5.' },
  { id: 'novedades', texto: 'Novedades', falta: 'Acá se escriben los avisos para los socios, en la etapa 6.' },
  { id: 'resumen', texto: 'Resumen', falta: 'Acá va el resumen del día, en la etapa 7.' },
]

// "#socios/12" es la sección Socios con el detalle "12"
function leerHash() {
  const [id, detalle = ''] = window.location.hash.slice(1).split('/')
  const seccion = SECCIONES.find((s) => s.id === id)
  return seccion ? { seccion, detalle } : { seccion: SECCIONES[0], detalle: '' }
}

export default function App() {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(Boolean(sesion.token()))
  const [errorConexion, setErrorConexion] = useState('')
  const [intento, setIntento] = useState(0)
  const [{ seccion, detalle }, setLugar] = useState(leerHash)

  // Si hay un token guardado, el servidor confirma quién es (y su rol).
  // Solo se borra si el servidor lo rechaza: un corte de internet no cierra la sesión.
  useEffect(() => {
    if (!sesion.token()) return
    api('/api/auth/yo')
      .then(({ usuario }) => {
        if (usuario.rol === 'RECEPCION') setUsuario(usuario)
        else sesion.borrar()
      })
      .catch((error) => {
        if (error.status === 401) sesion.borrar()
        else setErrorConexion(error.message)
      })
      .finally(() => setCargando(false))
  }, [intento])

  useEffect(() => {
    const alCambiar = () => setLugar(leerHash())
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  // Si el servidor dice que la sesión venció, desde cualquier sección se vuelve al login
  useEffect(() => {
    const alVencer = () => setUsuario(null)
    window.addEventListener('sesion-vencida', alVencer)
    return () => window.removeEventListener('sesion-vencida', alVencer)
  }, [])

  useEffect(() => {
    document.title = usuario ? `${seccion.texto} · Quinta Serie` : 'Recepción · Quinta Serie'
  }, [usuario, seccion])

  function reintentar() {
    setErrorConexion('')
    setCargando(true)
    setIntento((n) => n + 1)
  }

  function salir() {
    sesion.borrar()
    setUsuario(null)
  }

  if (cargando) return <p className="cargando">Cargando…</p>
  if (errorConexion) {
    return (
      <main className="cargando">
        <p role="alert">{errorConexion}</p>
        <button className="boton" onClick={reintentar}>Reintentar</button>
      </main>
    )
  }
  if (!usuario) return <Login onEntrar={setUsuario} />

  return (
    <div className="panel">
      <aside className="lateral">
        <p className="marca"><Palotes alto={30} /> Quinta Serie</p>
        <nav aria-label="Secciones del panel">
          <ul>
            {SECCIONES.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} aria-current={seccion.id === s.id ? 'page' : undefined}>{s.texto}</a>
              </li>
            ))}
          </ul>
        </nav>
        <button className="boton boton--quieto lateral__salir" onClick={salir}>Salir</button>
      </aside>
      <main className="contenido">
        <h1>{seccion.texto}</h1>
        {seccion.Vista ? <seccion.Vista detalle={detalle} /> : <p className="pendiente">{seccion.falta}</p>}
      </main>
    </div>
  )
}
