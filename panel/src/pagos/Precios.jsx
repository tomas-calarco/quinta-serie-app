import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import Campo from '../Campo.jsx'
import { pesos } from '../textos.js'

export default function Precios() {
  const [planes, setPlanes] = useState([])
  const [error, setError] = useState('')
  const traer = useCallback(() => api('/api/panel/planes').then((d) => setPlanes(d.planes)).catch((e) => setError(e.message)), [])
  useEffect(() => {
    traer()
  }, [traer])

  return (
    <section className="bloque" aria-labelledby="titulo-precios">
      <h2 id="titulo-precios">Precios por mes</h2>
      <p className="chico">El precio nuevo vale para los próximos pagos. Los que ya están cargados no cambian.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="filas">{planes.map((p) => <Precio key={p.id} plan={p} alGuardar={traer} />)}</ul>
    </section>
  )
}

function Precio({ plan, alGuardar }) {
  const [valor, setValor] = useState(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setGuardando(true)
    try {
      // "35.000" y "35000" son lo mismo
      const limpio = valor.replace(/[\s.$]/g, '')
      await api(`/api/panel/planes/${plan.id}`, { method: 'PATCH', body: { precio: /^\d+$/.test(limpio) ? Number(limpio) : null } })
      await alGuardar()
      setValor(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  if (valor === null) {
    return (
      <li className="fila-buscar">
        <span>{plan.nombre}</span>
        <strong>{pesos(plan.precio)}</strong>
        <button className="boton boton--quieto" onClick={() => setValor(String(plan.precio))}>Cambiar<span className="solo-lector"> el precio de {plan.nombre}</span></button>
      </li>
    )
  }
  return (
    <li>
      <form className="formulario precio" onSubmit={guardar} noValidate>
        <Campo etiqueta={`Precio de ${plan.nombre}`} name="precio" inputMode="numeric" autoComplete="off" autoFocus maxLength={12} value={valor} onChange={(e) => setValor(e.target.value)} error={error} />
        <div className="acciones">
          <button className="boton boton--chico" type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar precio'}</button>
          <button className="boton boton--quieto" type="button" onClick={() => { setValor(null); setError('') }}>Cancelar</button>
        </div>
      </form>
    </li>
  )
}
