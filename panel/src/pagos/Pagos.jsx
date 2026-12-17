import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { aMes, sumarMes } from '../fechas.js'
import { MEDIOS, pesos } from '../textos.js'
import FilaPago from './FilaPago.jsx'
import Precios from './Precios.jsx'

export default function Pagos() {
  // Vacío es el mes actual, que lo dice el servidor
  const [mes, setMes] = useState('')
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  const pedir = useCallback(() => api(`/api/panel/pagos${mes ? `?mes=${mes}` : ''}`), [mes])
  useEffect(() => {
    let activo = true
    pedir().then((d) => { if (activo) { setDatos(d); setError('') } }).catch((e) => activo && setError(e.message))
    return () => { activo = false }
  }, [pedir])
  const traer = () => pedir().then(setDatos).catch((e) => setError(e.message))

  const total = datos?.totales.reduce((suma, t) => suma + t.monto, 0) ?? 0
  return (
    <div className="pagos">
      <section aria-labelledby="titulo-mes">
        {error && <p className="error" role="alert">{error}</p>}
        {!datos && !error && <p>Cargando…</p>}
        {datos && (
          <>
            <div className="pagos__mes">
              <h2 id="titulo-mes" aria-live="polite">{aMes(datos.mes)}</h2>
              <div className="acciones">
                <button className="boton boton--quieto" onClick={() => setMes(sumarMes(datos.mes, -1))}>Mes anterior</button>
                {datos.mes < datos.actual && <button className="boton boton--quieto" onClick={() => setMes(sumarMes(datos.mes, 1))}>Mes siguiente</button>}
              </div>
            </div>
            <p className="pagos__total">{pesos(total)}</p>
            {datos.totales.length > 0 && (
              <dl className="datos datos--montos">
                {datos.totales.map((t) => <div key={t.medio}><dt>{MEDIOS[t.medio]}</dt><dd>{pesos(t.monto)} <span className="chico">{t.cantidad === 1 ? '1 pago' : `${t.cantidad} pagos`}</span></dd></div>)}
              </dl>
            )}
            {datos.pagos.length === 0
              ? <p>No hay pagos en este mes.</p>
              : <ul className="filas">{datos.pagos.map((p) => <FilaPago key={p.id} pago={p} socio={p.socio} alCambiar={traer} />)}</ul>}
            {datos.pagos.length === 200 && <p className="chico">Se muestran los últimos 200 pagos. El total cuenta todos.</p>}
          </>
        )}
      </section>
      <div className="pagos__lado">
        <section className="bloque" aria-labelledby="titulo-cargar">
          <h2 id="titulo-cargar">Cargar un pago</h2>
          <p>Buscá al socio y, en su ficha, tocá “Cobrar la cuota”.</p>
          <div><a className="boton" href="#socios">Buscar socio</a></div>
        </section>
        <Precios />
      </div>
    </div>
  )
}
