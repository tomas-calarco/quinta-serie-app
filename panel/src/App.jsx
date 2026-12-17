import { useEffect, useState } from 'react'
import { api, sesion } from './api.js'
import Login from './Login.jsx'
import Palotes from './Palotes.jsx'

// Cada sección se completa en su etapa del plan
const SECCIONES = [
  { id: 'ingreso', texto: 'Ingreso', falta: 'Acá va el escáner del QR, en la etapa 3.' },
  { id: 'socios', texto: 'Socios', falta: 'Acá va la lista de socios, en la etapa 3.' },
  { id: 'pagos', texto: 'Pagos', falta: 'Acá se cargan los pagos, en la etapa 4.' },
  { id: 'clases', texto: 'Clases', falta: 'Acá se manejan los horarios y los cupos, en la etapa 5.' },
  { id: 'novedades', texto: 'Novedades', falta: 'Acá se escriben los avisos para los socios, en la etapa 6.' },
  { id: 'resumen', texto: 'Resumen', falta: 'Acá va el resumen del día, en la etapa 7.' },
]

const seccionDelHash = () => SECCIONES.find((s) => `#${s.id}` === window.location.hash) ?? SECCIONES[0]

export default function App() {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(Boolean(sesion.token()))
  const [errorConexion, setErrorConexion] = useState('')
  const [intento, setIntento] = useState(0)
  const [seccion, setSeccion] = useState(seccionDelHash)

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
    const alCambiar = () => setSeccion(seccionDelHash())
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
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
        <p className="pendiente">{seccion.falta}</p>
      </main>
    </div>
  )
}
