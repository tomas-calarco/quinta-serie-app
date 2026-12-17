import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Campo from '../Campo.jsx'
import { Estado } from '../Estado.jsx'
import { buscarSocios, estadoDe, numeroSocio } from '../textos.js'
import Codigo from './Codigo.jsx'
import Ficha from './Ficha.jsx'
import Formulario from './Formulario.jsx'

const FILTROS = [['', 'Todos'], ['AL_DIA', 'Al día'], ['GRACIA', 'En gracia'], ['DEBE', 'Deben'], ['BAJA', 'De baja']]

// #socios es la lista, #socios/nuevo el alta y #socios/12 la ficha
export default function Socios({ detalle }) {
  if (detalle === 'nuevo') return <Alta />
  if (detalle) return <Ficha key={detalle} id={detalle} />
  return <Lista />
}

function Lista() {
  const [socios, setSocios] = useState(null)
  const [error, setError] = useState('')
  const [texto, setTexto] = useState('')
  const [filtro, setFiltro] = useState('')

  useEffect(() => {
    api('/api/panel/socios').then((d) => setSocios(d.socios)).catch((e) => setError(e.message))
  }, [])

  const visibles = socios && buscarSocios(socios, texto).filter((s) => !filtro || estadoDe(s) === filtro)

  return (
    <>
      <div className="herramientas">
        <Campo etiqueta="Buscar" type="search" placeholder="Nombre, email o número" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Campo etiqueta="Estado" as="select" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          {FILTROS.map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
        </Campo>
        <a className="boton" href="#socios/nuevo">Nuevo socio</a>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!socios && !error && <p>Cargando…</p>}
      {visibles && <p className="chico" role="status">{visibles.length === 1 ? '1 socio' : `${visibles.length} socios`}</p>}
      {visibles?.length === 0 && <p>Ningún socio coincide con la búsqueda.</p>}
      <ul className="filas">
        {visibles?.map((s) => (
          <li key={s.id}>
            <a className="fila-socio" href={`#socios/${s.id}`}>
              <span className="fila-socio__numero">{numeroSocio(s.numero)}</span>
              <strong>{s.nombre}</strong>
              <span className="fila-socio__plan">{s.plan.nombre}</span>
              <Estado estado={estadoDe(s)} />
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

function Alta() {
  const [listo, setListo] = useState(null)

  async function guardar(datos) {
    setListo(await api('/api/panel/socios', { method: 'POST', body: datos }))
  }

  if (listo) {
    return (
      <div className="bloque">
        <h2>{listo.socio.nombre} es el socio {numeroSocio(listo.socio.numero)}</h2>
        <Codigo codigo={listo.codigo} nombre={listo.socio.nombre} />
        <p>La cuota vence hoy. Puede entrar tres días más mientras se carga el primer pago.</p>
        <div className="acciones">
          <a className="boton" href={`#socios/${listo.socio.id}`}>Ver ficha</a>
          <button className="boton boton--quieto" onClick={() => setListo(null)}>Cargar otro socio</button>
        </div>
      </div>
    )
  }
  return (
    <div className="bloque">
      <a href="#socios">Volver a la lista</a>
      <h2>Nuevo socio</h2>
      <Formulario texto="Crear socio" textoGuardando="Creando…" guardar={guardar} onCancelar={() => { window.location.hash = '#socios' }} />
    </div>
  )
}
