import { useState } from 'react'
import { api } from '../api.js'
import { aDia, aDiaYHora } from '../fechas.js'
import { MEDIOS, numeroSocio, pesos } from '../textos.js'

// Un pago. Con "socio" muestra de quién es (lista del mes); sin él, es la ficha de ese socio.
export default function FilaPago({ pago, socio, alCambiar }) {
  const [confirmar, setConfirmar] = useState(false)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const anulado = pago.estado === 'ANULADO'

  async function anular() {
    setError('')
    setOcupado(true)
    try {
      await api(`/api/panel/pagos/${pago.id}/anular`, { method: 'POST' })
      setConfirmar(false)
      await alCambiar()
    } catch (e) {
      setError(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <li className="fila-pago">
      <div>
        {socio && <a className="enlace" href={`#socios/${socio.id}`}>{socio.nombre} <span className="chico">{numeroSocio(socio.numero)}</span></a>}
        <p>{pago.automatico ? 'Renovación automática' : MEDIOS[pago.medio]}, {aDiaYHora(pago.fecha)}</p>
        <p className="chico">
          {anulado ? 'Anulado' : pago.tipo === 'DIFERENCIA' ? `Cambio a ${pago.plan}` : `${pago.plan}, hasta el ${aDia(pago.hasta)}`}
          {pago.cargadoPor && `. Cargado por ${pago.cargadoPor}`}
        </p>
      </div>
      <strong className={anulado ? 'anulado' : undefined}>{pesos(pago.monto)}</strong>
      {pago.anulable && !confirmar && <button className="boton boton--quieto" onClick={() => setConfirmar(true)}>Anular<span className="solo-lector"> este pago de {pesos(pago.monto)}</span></button>}
      {confirmar && (
        <div className="confirmar fila-pago__confirmar">
          <p>{pago.tipo === 'DIFERENCIA' ? 'Vuelve al plan que tenía antes de este pago.' : 'El vencimiento y el plan vuelven a como estaban antes de este pago.'} Usalo si lo cargaste por error.</p>
          <p>Esto corrige el registro, no devuelve la plata. Si el socio ya pagó, devolvésela aparte.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="acciones">
            <button className="boton boton--chico" disabled={ocupado} onClick={anular}>Anular pago</button>
            <button className="boton boton--quieto" onClick={() => setConfirmar(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </li>
  )
}
