import { useState } from 'react'
import { api } from '../api.js'
import Campo from '../Campo.jsx'
import { Estado } from '../Estado.jsx'
import { buscarSocios, estadoDe, numeroSocio } from '../textos.js'

const MAXIMO = 5

// Para quien vino sin el celular
export default function BuscarSocio({ onElegir }) {
  const [socios, setSocios] = useState(null)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const encontrados = socios && texto.trim() ? buscarSocios(socios, texto) : []

  // Se pide al entrar al campo, así los datos son recientes
  const cargar = () => api('/api/panel/socios').then((d) => { setSocios(d.socios); setError('') }).catch((e) => setError(e.message))

  return (
    <section className="buscar">
      <Campo etiqueta="¿Vino sin el celular?" type="search" placeholder="Nombre o número de socio" autoComplete="off" value={texto} onFocus={cargar} onChange={(e) => { setTexto(e.target.value); if (!socios) cargar() }} error={error} />
      {socios && texto.trim() && encontrados.length === 0 && <p>No hay socios con ese nombre o número.</p>}
      <ul className="filas">
        {encontrados.slice(0, MAXIMO).map((s) => (
          <li key={s.id} className="fila-buscar">
            <span>{s.nombre} <span className="chico">{numeroSocio(s.numero)}</span></span>
            <Estado estado={estadoDe(s)} />
            <button className="boton boton--secundario boton--chico" onClick={() => { onElegir(s); setTexto('') }}>Registrar ingreso<span className="solo-lector"> de {s.nombre}</span></button>
          </li>
        ))}
      </ul>
      {encontrados.length > MAXIMO && <p className="chico">Hay {encontrados.length - MAXIMO} más. Escribí un poco más del nombre.</p>}
    </section>
  )
}
