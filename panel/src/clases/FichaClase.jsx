import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import Campo from '../Campo.jsx'
import { Estado } from '../Estado.jsx'
import { aDiaDeSemana, aDiaYHora, aHora } from '../fechas.js'
import { numeroSocio } from '../textos.js'

export default function FichaClase({ id }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  // Qué formulario está abierto: '', 'editar' o 'cancelar'
  const [abierto, setAbierto] = useState('')
  const ruta = `/api/panel/clases/${encodeURIComponent(id)}`
  const traer = useCallback(() => api(ruta).then((d) => { setDatos(d); setError('') }).catch((e) => setError(e.message)), [ruta])
  useEffect(() => {
    traer()
  }, [traer])

  const volver = <a href="#clases">Volver a la agenda</a>
  if (!datos) return <div className="bloque">{volver}{error ? <p className="error" role="alert">{error}</p> : <p>Cargando…</p>}</div>

  const { clase, anotados } = datos
  const de = (estado) => anotados.filter((a) => a.estado === estado)
  const espera = [...de('OFRECIDA'), ...de('EN_ESPERA')]
  const alGuardar = async () => { await traer(); setAbierto('') }

  return (
    <div className="bloque">
      {volver}
      <h2>{clase.actividad}, {aDiaDeSemana(clase.dia).toLowerCase()} a las {aHora(clase.inicio)}</h2>
      {clase.cancelada && <div><span className="estado estado--neutro">Cancelada</span></div>}
      <dl className="datos">
        <div><dt>Profe</dt><dd>{clase.profe}</dd></div>
        <div><dt>Cupo</dt><dd>{clase.cupo} lugares</dd></div>
      </dl>
      {error && <p className="error" role="alert">{error}</p>}

      {!clase.cancelada && !clase.empezo && !abierto && (
        <div className="acciones">
          <button className="boton boton--secundario" onClick={() => setAbierto('editar')}>Cambiar profe o cupo</button>
          <button className="boton boton--quieto" onClick={() => setAbierto('cancelar')}>Cancelar la clase</button>
        </div>
      )}
      {abierto === 'editar' && <Editar clase={clase} ruta={ruta} alGuardar={alGuardar} onCerrar={() => setAbierto('')} />}
      {abierto === 'cancelar' && <Cancelar clase={clase} ruta={ruta} alGuardar={alGuardar} onCerrar={() => setAbierto('')} />}

      <Lista id="anotados" titulo={`Anotados (${de('CONFIRMADA').length})`} vacio="Todavía no se anotó nadie." personas={de('CONFIRMADA')} />
      {espera.length > 0 && <Lista id="espera" titulo={`Lista de espera (${espera.length})`} personas={espera} />}
    </div>
  )
}

function Lista({ id, titulo, vacio, personas }) {
  return (
    <section aria-labelledby={`titulo-${id}`}>
      <h3 id={`titulo-${id}`}>{titulo}</h3>
      {personas.length === 0 && <p>{vacio}</p>}
      <ul className="filas">
        {personas.map((a) => (
          <li key={a.id} className="fila-buscar">
            <span>
              <a className="enlace" href={`#socios/${a.socioId}`}>{a.nombre}</a> <span className="chico">{numeroSocio(a.numero)}</span>
              {a.estado === 'OFRECIDA' && <span className="chico"> · Tiene un lugar para confirmar hasta el {aDiaYHora(a.ofertaVenceEl)}</span>}
              {a.sinClases && <span className="chico"> · Cambió a un plan sin clases</span>}
            </span>
            {a.cuota !== 'AL_DIA' && <Estado estado={a.cuota} />}
          </li>
        ))}
      </ul>
    </section>
  )
}

// Solo esta clase o todas las que vienen del mismo horario
function Alcance({ valor, onCambiar, deshabilitado }) {
  return (
    <fieldset className="opciones" disabled={deshabilitado}>
      <legend>¿Cuáles?</legend>
      <label><input type="radio" name="alcance" checked={!valor} onChange={() => onCambiar(false)} />Solo esta</label>
      <label><input type="radio" name="alcance" checked={valor} onChange={() => onCambiar(true)} />Esta y las de las próximas semanas</label>
    </fieldset>
  )
}

function Editar({ clase, ruta, alGuardar, onCerrar }) {
  const [profe, setProfe] = useState(clase.profe)
  const [cupo, setCupo] = useState(String(clase.cupo))
  const [siguientes, setSiguientes] = useState(false)
  const [error, setError] = useState({})
  const [guardando, setGuardando] = useState(false)

  async function guardar(e) {
    e.preventDefault()
    setError({})
    setGuardando(true)
    try {
      await api(ruta, { method: 'PATCH', body: { profe, cupo: Number(cupo), siguientes } })
      await alGuardar()
    } catch (err) {
      setError({ campo: err.campo, mensaje: err.message })
      setGuardando(false)
    }
  }

  return (
    <form className="confirmar" onSubmit={guardar} noValidate>
      <Campo etiqueta="Quién la da" name="profe" autoComplete="off" maxLength={40} value={profe} onChange={(e) => setProfe(e.target.value)} error={error.campo === 'profe' ? error.mensaje : ''} />
      <Campo etiqueta="Cupo" name="cupo" inputMode="numeric" autoComplete="off" maxLength={3} value={cupo} onChange={(e) => setCupo(e.target.value)} error={error.campo === 'cupo' ? error.mensaje : ''} ayuda="Si sumás lugares y hay lista de espera, se ofrecen en orden." />
      {clase.semanal && <Alcance valor={siguientes} onCambiar={setSiguientes} deshabilitado={guardando} />}
      {error.mensaje && !error.campo && <p className="error" role="alert">{error.mensaje}</p>}
      <div className="acciones">
        <button className="boton" type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
        <button className="boton boton--quieto" type="button" onClick={onCerrar}>Cerrar</button>
      </div>
    </form>
  )
}

function Cancelar({ clase, ruta, alGuardar, onCerrar }) {
  const [siguientes, setSiguientes] = useState(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function cancelar() {
    setError('')
    setGuardando(true)
    try {
      await api(`${ruta}/cancelar`, { method: 'POST', body: { siguientes } })
      await alGuardar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  const { confirmados } = clase
  const conAviso = confirmados + clase.ofrecidos + clase.enEspera > 0
  return (
    <div className="confirmar">
      <p>{confirmados ? `Hay ${confirmados === 1 ? '1 persona anotada' : `${confirmados} personas anotadas`}. ` : ''}{conAviso ? 'Les llega un aviso y en la app la ven como cancelada.' : 'En la app se ve como cancelada.'} No se puede deshacer.</p>
      {clase.semanal && <Alcance valor={siguientes} onCambiar={setSiguientes} deshabilitado={guardando} />}
      {siguientes && <p>El horario se deja de dar: no se crean más clases.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones">
        <button className="boton" disabled={guardando} onClick={cancelar}>{guardando ? 'Cancelando…' : siguientes ? 'Cancelar todas' : 'Cancelar la clase'}</button>
        <button className="boton boton--quieto" onClick={onCerrar}>Volver</button>
      </div>
    </div>
  )
}
