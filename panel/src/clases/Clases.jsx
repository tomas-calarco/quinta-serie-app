import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { aDiaDeSemana, aHora } from '../fechas.js'
import FichaClase from './FichaClase.jsx'
import NuevoHorario from './NuevoHorario.jsx'

export default function Clases({ detalle }) {
  if (detalle === 'nuevo') return <NuevoHorario />
  if (detalle) return <FichaClase key={detalle} id={detalle} />
  return <Agenda />
}

function Agenda() {
  const [semana, setSemana] = useState(0)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  const pedir = useCallback(() => api(`/api/panel/clases?semana=${semana}`), [semana])
  useEffect(() => {
    let activo = true
    pedir().then((d) => { if (activo) { setDatos(d); setError('') } }).catch((e) => activo && setError(e.message))
    return () => { activo = false }
  }, [pedir])

  if (!datos) return error ? <p className="error" role="alert">{error}</p> : <p>Cargando…</p>
  return (
    <div className="agenda">
      <div className="agenda__barra">
        <div className="acciones" role="group" aria-label="Semana">
          <button className="boton boton--chico boton--secundario" aria-pressed={semana === 0} onClick={() => setSemana(0)}>Próximos 7 días</button>
          <button className="boton boton--chico boton--secundario" aria-pressed={semana === 1} onClick={() => setSemana(1)}>Semana siguiente</button>
        </div>
        <a className="boton" href="#clases/nuevo">Nuevo horario</a>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="agenda__dias">
        {datos.dias.map((dia) => {
          const clases = datos.clases.filter((c) => c.dia === dia)
          return (
            <section key={dia} aria-labelledby={`dia-${dia}`}>
              <h2 id={`dia-${dia}`}>{aDiaDeSemana(dia)}</h2>
              {clases.length === 0 && <p className="chico">Sin clases.</p>}
              <ul className="filas">
                {clases.map((c) => (
                  <li key={c.id}>
                    <a className={`fila-clase${c.cancelada || c.empezo ? ' fila-clase--apagada' : ''}`} href={`#clases/${c.id}`}>
                      <time dateTime={c.inicio}>{aHora(c.inicio)}</time>
                      <span><strong>{c.actividad}</strong> <span className="chico">{c.profe}</span></span>
                      <span className="fila-clase__cupo">{resumen(c)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function resumen({ cancelada, confirmados, ofrecidos, enEspera, cupo }) {
  if (cancelada) return 'Cancelada'
  const espera = enEspera ? `, ${enEspera} en espera` : ''
  return confirmados + ofrecidos >= cupo ? `Completa${espera}` : `${confirmados} de ${cupo}${espera}`
}
