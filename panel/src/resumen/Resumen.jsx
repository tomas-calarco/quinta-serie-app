import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Estado } from '../Estado.jsx'
import { aDiaDeSemana, aHora } from '../fechas.js'
import { cuandoVence } from '../textos.js'

const MS_ACTUALIZAR = 60_000
const A_LA_VISTA = 6

const socios = (n) => (n === 1 ? '1 socio' : `${n} socios`)

const comparar = ({ dia, esAyer, vinieron }) => `${esAyer ? 'Ayer' : `El ${aDiaDeSemana(dia).toLowerCase()}`} ${vinieron === 1 ? 'vino 1' : `vinieron ${vinieron}`}.`

export default function Resumen() {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  // Se actualiza solo mientras la pestaña está a la vista
  useEffect(() => {
    let activo = true
    const traer = () => api('/api/panel/resumen').then((d) => { if (activo) { setDatos(d); setError('') } }).catch((e) => activo && setError(e.message))
    traer()
    const reloj = setInterval(() => { if (!document.hidden) traer() }, MS_ACTUALIZAR)
    return () => { activo = false; clearInterval(reloj) }
  }, [])

  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      {!datos && !error && <p>Cargando…</p>}
      {datos && (
        <div className="resumen">
          <section aria-labelledby="titulo-hoy">
            <h2 id="titulo-hoy">{aDiaDeSemana(datos.hoy)}</h2>
            <p><span className="cifra">{datos.vinieron.length}</span> {datos.vinieron.length === 1 ? 'socio vino hoy' : 'socios vinieron hoy'}</p>
            {datos.anterior && <p className="chico">{comparar(datos.anterior)}</p>}
            <Lista titulo="de los que vinieron" socios={datos.vinieron} fila={(s) => <time dateTime={s.fecha}>{aHora(s.fecha)}</time>} />
          </section>
          <section aria-labelledby="titulo-vencidas">
            <h2 id="titulo-vencidas">Cuota vencida</h2>
            <p className="chico">{datos.vencidas.length ? socios(datos.vencidas.length) : 'Nadie debe la cuota.'}</p>
            <Lista titulo="con la cuota vencida" socios={datos.vencidas} fila={(s) => <Estado estado={s.cuota.estado} />} nota={(s) => cuandoVence(s.cuota)} />
          </section>
          <section aria-labelledby="titulo-por-vencer">
            <h2 id="titulo-por-vencer">Por vencer</h2>
            <p className="chico">{datos.porVencer.length ? `${socios(datos.porVencer.length)} en los próximos ${datos.diasPorVencer} días` : `Ninguna cuota vence en los próximos ${datos.diasPorVencer} días.`}</p>
            <Lista titulo="con la cuota por vencer" socios={datos.porVencer} nota={(s) => cuandoVence(s.cuota) + (s.renovacion === 'ACTIVA' ? ' · Se renueva sola' : '')} />
          </section>
        </div>
      )}
    </>
  )
}

// Muestra los primeros y el resto a pedido. Cada nombre lleva a la ficha, donde se cobra.
function Lista({ titulo, socios, nota, fila }) {
  const [todos, setTodos] = useState(false)
  if (!socios.length) return null
  const visibles = todos ? socios : socios.slice(0, A_LA_VISTA)
  return (
    <>
      <ul className="filas">
        {visibles.map((s) => (
          <li key={s.id} className="fila-resumen">
            <span>
              <a className="enlace" href={`#socios/${s.id}`}>{s.nombre}</a>
              {nota && <span className="chico">{nota(s)}</span>}
            </span>
            {fila?.(s)}
          </li>
        ))}
      </ul>
      {socios.length > A_LA_VISTA && (
        <div>
          <button className="boton boton--quieto" aria-expanded={todos} onClick={() => setTodos(!todos)}>
            {todos ? 'Ver menos' : `Ver los ${socios.length}`}<span className="solo-lector"> {titulo}</span>
          </button>
        </div>
      )}
    </>
  )
}
