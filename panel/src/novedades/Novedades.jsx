import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import Campo from '../Campo.jsx'
import { aDiaYHora } from '../fechas.js'

export default function Novedades() {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [escribiendo, setEscribiendo] = useState(false)
  const [aviso, setAviso] = useState('')

  const traer = useCallback(() => api('/api/panel/novedades').then((d) => { setDatos(d); setError('') }).catch((e) => setError(e.message)), [])
  useEffect(() => {
    traer()
  }, [traer])

  if (!datos) return error ? <p className="error" role="alert">{error}</p> : <p>Cargando…</p>
  const alMandar = async () => {
    await traer()
    setEscribiendo(false)
    setAviso('Novedad enviada.')
  }

  return (
    <div className="bloque">
      {error && <p className="error" role="alert">{error}</p>}
      <p role="status" className="novedades__estado">{aviso}</p>
      {escribiendo
        ? <Escribir socios={datos.socios} alMandar={alMandar} onCerrar={() => setEscribiendo(false)} />
        : <div><button className="boton" onClick={() => { setAviso(''); setEscribiendo(true) }}>Escribir novedad</button></div>}
      <section aria-labelledby="enviadas" className="novedades__lista">
        <h2 id="enviadas">Enviadas</h2>
        {datos.novedades.length === 0 && <p>Todavía no mandaste ninguna.</p>}
        <ul className="filas">
          {datos.novedades.map((n) => <Novedad key={n.id} novedad={n} alBorrar={async () => { await traer(); setAviso('Novedad borrada.') }} />)}
        </ul>
      </section>
    </div>
  )
}

function Escribir({ socios, alMandar, onCerrar }) {
  const [titulo, setTitulo] = useState('')
  const [texto, setTexto] = useState('')
  const [error, setError] = useState({})
  const [mandando, setMandando] = useState(false)

  async function mandar(e) {
    e.preventDefault()
    setError({})
    setMandando(true)
    try {
      await api('/api/panel/novedades', { method: 'POST', body: { titulo, texto } })
      await alMandar()
    } catch (err) {
      setError({ campo: err.campo, mensaje: err.message })
      setMandando(false)
    }
  }

  return (
    <form className="formulario" onSubmit={mandar} noValidate>
      <h2>Nueva novedad</h2>
      <Campo etiqueta="Título" name="titulo" autoComplete="off" maxLength={60} value={titulo} onChange={(e) => setTitulo(e.target.value)} error={error.campo === 'titulo' ? error.mensaje : ''} />
      <Campo etiqueta="Texto" name="texto" as="textarea" rows={5} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} error={error.campo === 'texto' ? error.mensaje : ''} />
      {error.mensaje && !error.campo && <p className="error" role="alert">{error.mensaje}</p>}
      <div className="acciones">
        <button className="boton" type="submit" disabled={mandando}>{mandando ? 'Enviando…' : `Enviar a ${socios} socios`}</button>
        <button className="boton boton--quieto" type="button" onClick={onCerrar}>Cancelar</button>
      </div>
    </form>
  )
}

function Novedad({ novedad: n, alBorrar }) {
  const [confirmando, setConfirmando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState('')

  async function borrar() {
    setError('')
    setBorrando(true)
    try {
      await api(`/api/panel/novedades/${n.id}`, { method: 'DELETE' })
      await alBorrar()
    } catch (err) {
      setError(err.message)
      setBorrando(false)
    }
  }

  return (
    <li className="novedad">
      <h3>{n.titulo}</h3>
      <p className="novedad__texto">{n.texto}</p>
      <p className="chico">{aDiaYHora(n.creadoEn)} · La leyeron {n.leida} de {n.enviada}</p>
      {confirmando ? (
        <div className="confirmar">
          <p>También se borra de la app de cada socio.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="acciones">
            <button className="boton" disabled={borrando} onClick={borrar}>{borrando ? 'Borrando…' : 'Borrar novedad'}</button>
            <button className="boton boton--quieto" onClick={() => setConfirmando(false)}>Volver</button>
          </div>
        </div>
      ) : <div><button className="boton boton--quieto" aria-label={`Borrar "${n.titulo}"`} onClick={() => setConfirmando(true)}>Borrar</button></div>}
    </li>
  )
}
