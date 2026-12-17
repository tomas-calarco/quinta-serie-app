import { useState } from 'react'
import { api } from '../api.js'
import { MEDIOS, pesos } from '../textos.js'

// Cobro en recepción. El monto lo calcula el servidor: acá solo se elige cómo pagó.
// Con planId se cobra la diferencia para pasar a ese plan; sin él, la cuota del mes.
export default function FormularioCobro({ socio, planId, monto, elegirPlan, bloqueado, children, alCobrar, onCancelar }) {
  const [medio, setMedio] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function cobrar(e) {
    e.preventDefault()
    if (!medio) return setError('Elegí cómo pagó.')
    setError('')
    setGuardando(true)
    try {
      await api('/api/panel/pagos', { method: 'POST', body: { socioId: socio.id, planId, medio, monto, venceEl: socio.cuota.venceEl } })
    } catch (err) {
      setError(err.message)
      setGuardando(false)
      if (err.status !== 409) return
    }
    await alCobrar()
  }

  return (
    <form className="confirmar" onSubmit={cobrar}>
      <p><strong className="monto">{pesos(monto)}</strong> {children}</p>
      {elegirPlan}
      <fieldset className="opciones">
        <legend>¿Cómo pagó?</legend>
        {['EFECTIVO', 'TRANSFERENCIA'].map((m) => (
          <label key={m}>
            <input type="radio" name="medio" value={m} checked={medio === m} onChange={() => { setMedio(m); setError('') }} />
            {MEDIOS[m]}
          </label>
        ))}
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones">
        <button className="boton" type="submit" disabled={guardando || bloqueado}>{guardando ? 'Cobrando…' : `Cobrar ${pesos(monto)}`}</button>
        <button className="boton boton--quieto" type="button" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  )
}
