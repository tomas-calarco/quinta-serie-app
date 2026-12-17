import { useState } from 'react'
import { api } from '../api.js'
import { aDia } from '../fechas.js'
import { DIAS_PARA_PAGAR, pesos } from '../textos.js'
import FormularioCobro from './FormularioCobro.jsx'

export default function Cobrar({ socio, planes, alCobrar }) {
  const [abierto, setAbierto] = useState(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { alPagar, cuota, plan } = socio

  // Con la cuota vencida se elige el plan acá. Al día, desde "Cambiar plan".
  async function elegir(planId) {
    setError('')
    setGuardando(true)
    try {
      await api(`/api/panel/socios/${socio.id}/plan`, { method: 'POST', body: { planId } })
      await alCobrar()
    } catch (e) {
      setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  if (!alPagar.puede || cuota.diasRestantes > DIAS_PARA_PAGAR) return null
  if (!abierto) return <div><button className="boton" onClick={() => setAbierto(true)}>Cobrar la cuota</button></div>
  return (
    <FormularioCobro
      socio={socio}
      monto={alPagar.plan.precio}
      alCobrar={alCobrar}
      onCancelar={() => setAbierto(false)}
      elegirPlan={cuota.diasRestantes <= 0 && planes.length > 1 && (
        <fieldset className="opciones" disabled={guardando}>
          <legend>¿Qué plan paga?</legend>
          {planes.map((p) => (
            <label key={p.id}>
              <input type="radio" name="plan" value={p.id} checked={p.elegido} onChange={() => elegir(p.id)} />
              {p.nombre}, {pesos(p.precio)}
            </label>
          ))}
          {error && <p className="error" role="alert">{error}</p>}
        </fieldset>
      )}
      bloqueado={guardando}
    >
      Plan {alPagar.plan.nombre}. Queda al día hasta el {aDia(alPagar.hasta)}.
      {alPagar.plan.id !== plan.id && cuota.diasRestantes > 0 && ` Hasta el ${aDia(cuota.venceEl)} sigue con ${plan.nombre}.`}
    </FormularioCobro>
  )
}
