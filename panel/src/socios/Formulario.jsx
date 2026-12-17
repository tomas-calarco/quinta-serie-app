import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Campo from '../Campo.jsx'

const VACIO = { nombre: '', email: '', planId: '' }

// Sirve para el alta y para editar. "guardar" recibe los datos y tira el error del servidor si algo está mal.
export default function Formulario({ inicial = VACIO, texto, textoGuardando, guardar, onCancelar }) {
  const [datos, setDatos] = useState(inicial)
  const [planes, setPlanes] = useState([])
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    api('/api/panel/planes').then((d) => setPlanes(d.planes)).catch(setError)
  }, [])

  async function enviar(e) {
    e.preventDefault()
    const form = e.currentTarget
    setError(null)
    setGuardando(true)
    try {
      await guardar({ ...datos, planId: Number(datos.planId) })
    } catch (err) {
      setError(err)
      setGuardando(false)
      form.elements[err.campo]?.focus()
    }
  }

  const campo = (name) => ({
    name,
    value: datos[name],
    onChange: (e) => setDatos({ ...datos, [name]: e.target.value }),
    error: error?.campo === name ? error.message : undefined,
  })

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo etiqueta="Nombre y apellido" autoComplete="off" maxLength={80} {...campo('nombre')} />
      <Campo etiqueta="Email" type="email" autoComplete="off" maxLength={120} ayuda="Con este email entra a la app." {...campo('email')} />
      <Campo etiqueta="Plan" as="select" {...campo('planId')}>
        <option value="">Elegí un plan</option>
        {planes.map((p) => <option key={p.id} value={p.id}>{p.nombre}: ${p.precio.toLocaleString('es-AR')} por mes</option>)}
      </Campo>
      {error && !error.campo && <p className="error" role="alert">{error.message}</p>}
      <div className="acciones">
        <button className="boton" type="submit" disabled={guardando}>{guardando ? textoGuardando : texto}</button>
        <button className="boton boton--quieto" type="button" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  )
}
