import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Campo from '../Campo.jsx'

// La semana empieza el lunes. El número es el que usa el servidor (0 domingo … 6 sábado).
const DIAS = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo']]

export default function NuevoHorario() {
  const [actividades, setActividades] = useState([])
  const [datos, setDatos] = useState({ actividad: '', hora: '', profe: '', cupo: '12' })
  const [dias, setDias] = useState([])
  const [error, setError] = useState({})
  const [guardando, setGuardando] = useState(false)
  useEffect(() => {
    // Solo son sugerencias: si fallan, se puede escribir igual
    api('/api/panel/clases').then((d) => setActividades(d.actividades)).catch(() => {})
  }, [])

  const campo = (name) => ({ name, value: datos[name], onChange: (e) => setDatos((d) => ({ ...d, [name]: e.target.value })), error: error.campo === name ? error.mensaje : '' })
  const marcar = (dia) => setDias((d) => (d.includes(dia) ? d.filter((x) => x !== dia) : [...d, dia]))

  async function guardar(e) {
    e.preventDefault()
    setError({})
    setGuardando(true)
    try {
      await api('/api/panel/horarios', { method: 'POST', body: { ...datos, dias, cupo: Number(datos.cupo) } })
      window.location.hash = '#clases'
    } catch (err) {
      setError({ campo: err.campo, mensaje: err.message })
      setGuardando(false)
    }
  }

  return (
    <div className="bloque">
      <a href="#clases">Volver a la agenda</a>
      <h2>Nuevo horario</h2>
      <p>La clase se repite todas las semanas en los días que elijas.</p>
      <form className="formulario" onSubmit={guardar} noValidate>
        <Campo etiqueta="Clase" list="actividades" autoComplete="off" maxLength={30} {...campo('actividad')} />
        <datalist id="actividades">{actividades.map((a) => <option key={a} value={a} />)}</datalist>
        <fieldset className="opciones" aria-describedby={error.campo === 'dias' ? 'error-dias' : undefined}>
          <legend>Días</legend>
          {DIAS.map(([n, nombre]) => <label key={n}><input type="checkbox" checked={dias.includes(n)} onChange={() => marcar(n)} />{nombre}</label>)}
          {error.campo === 'dias' && <p id="error-dias" className="error" role="alert">{error.mensaje}</p>}
        </fieldset>
        <Campo etiqueta="Hora" type="time" {...campo('hora')} />
        <Campo etiqueta="Quién la da" autoComplete="off" maxLength={40} {...campo('profe')} />
        <Campo etiqueta="Cupo" inputMode="numeric" autoComplete="off" maxLength={3} {...campo('cupo')} />
        {error.mensaje && !error.campo && <p className="error" role="alert">{error.mensaje}</p>}
        <div className="acciones">
          <button className="boton" type="submit" disabled={guardando}>{guardando ? 'Creando…' : 'Crear horario'}</button>
          <a href="#clases">Cancelar</a>
        </div>
      </form>
    </div>
  )
}
