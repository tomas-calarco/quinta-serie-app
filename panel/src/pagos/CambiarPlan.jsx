import { useState } from 'react'
import { api } from '../api.js'
import { aDia } from '../fechas.js'
import { pesos } from '../textos.js'
import FormularioCobro from './FormularioCobro.jsx'

// Cambio de plan de un socio al día: elegir el plan, cómo cambiar y, si cambia hoy, cobrar la diferencia
export default function CambiarPlan({ socio, planes, alCambiar }) {
  const [abierto, setAbierto] = useState(false)
  const [planId, setPlanId] = useState(null)
  const [cobrar, setCobrar] = useState(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { alPagar, cuota, plan, planSiguiente } = socio
  const otros = planes.filter((p) => !p.actual)
  const nuevo = otros.find((p) => p.id === planId)
  const vence = aDia(cuota.venceEl)

  // Queda guardado para el próximo pago. Elegir el plan actual cancela el cambio.
  async function elegir(id) {
    setError('')
    setGuardando(true)
    try {
      await api(`/api/panel/socios/${socio.id}/plan`, { method: 'POST', body: { planId: id } })
      await alCambiar()
    } catch (e) {
      setError(e.message)
      setGuardando(false)
    }
  }

  if (cuota.diasRestantes <= 0 || otros.length === 0) return null
  if (planSiguiente) {
    return (
      <div className="confirmar">
        <p>Hasta el {vence} sigue con {plan.nombre}. A partir del próximo mes cambia a {planSiguiente.nombre} y paga {pesos(alPagar.plan.precio)}.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div><button className="boton boton--quieto" disabled={guardando} onClick={() => elegir(plan.id)}>Cancelar el cambio</button></div>
      </div>
    )
  }
  if (!abierto) return <div><button className="boton boton--secundario" onClick={() => setAbierto(true)}>Cambiar plan</button></div>
  if (nuevo && cobrar) {
    return (
      <FormularioCobro socio={socio} planId={nuevo.id} monto={nuevo.diferencia} alCobrar={alCambiar} onCancelar={() => setCobrar(false)}>
        Pasa a {nuevo.nombre} hoy. Es la diferencia hasta el {vence}. Después paga {pesos(nuevo.precio)} por mes.
      </FormularioCobro>
    )
  }
  return (
    <div className="confirmar">
      <fieldset className="opciones" disabled={guardando}>
        <legend>Cambiar plan</legend>
        {otros.map((p) => (
          <label key={p.id}>
            <input type="radio" name="plan-nuevo" value={p.id} checked={p.id === planId} onChange={() => setPlanId(p.id)} />
            {p.nombre}, {pesos(p.precio)}
          </label>
        ))}
      </fieldset>
      {nuevo && (nuevo.diferencia !== null
        ? <p>Puede cambiar hoy y pagar solo la diferencia hasta el {vence}, o esperar y pagar {pesos(nuevo.precio)} a partir del próximo mes.</p>
        : <p>A partir del próximo mes cambia a {nuevo.nombre} y paga {pesos(nuevo.precio)}. Hasta el {vence} sigue con {plan.nombre}.</p>)}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones">
        {nuevo && nuevo.diferencia !== null && <button className="boton" disabled={guardando} onClick={() => setCobrar(true)}>Cambiar hoy por {pesos(nuevo.diferencia)}</button>}
        {nuevo && nuevo.diferencia !== null && <button className="boton boton--secundario" disabled={guardando} onClick={() => elegir(nuevo.id)}>Cambiar el próximo mes</button>}
        {nuevo && nuevo.diferencia === null && <button className="boton" disabled={guardando} onClick={() => elegir(nuevo.id)}>Confirmar cambio</button>}
        <button className="boton boton--quieto" disabled={guardando} onClick={() => { setAbierto(false); setPlanId(null); setError('') }}>Cancelar</button>
      </div>
    </div>
  )
}
